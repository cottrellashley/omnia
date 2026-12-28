import type { Pair } from '../../contract/places.ts';

// One geographic quadtree. Each level doubles in both axes. The resident table is centred on the eye,
// not the tile origin, so crossing the date line is the same operation as crossing any other seam.
export interface Planet {
  credits?: { name: string; url: string }[];
  credit: string;
  tiles: string;
  local: number;
  finest: number;
}
const EDGE = 256,
  SIDE = 16,
  COUNT = 4,
  LIMIT = 160;
export const globeCode = `
uniform highp sampler2DArray atlas;
uniform highp sampler2D indexMap;
uniform vec4 grids[4];
vec3 globeDetail(vec3 base,vec2 ll){
 for(int i=0;i<4;++i){
  vec4 info=grids[i];if(info.w<=0.)continue;
  vec2 pos=info.xy+vec2(ll.x,-ll.y)*info.z;
  ivec2 cell=ivec2(floor(pos))+ivec2(8);
  if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(16))))continue;
  vec2 slot=texelFetch(indexMap,ivec2(cell.x,cell.y+16*i),0).rg;
  if(slot.r<.001)continue;
  vec3 pic=texture(atlas,vec3(fract(pos),round(slot.r*255.)-1.)).rgb;
  float valid=smoothstep(.008,.045,dot(pic,vec3(.3,.5,.2)));
  base=mix(base,pic,slot.g*info.w*valid);
 }
 return base;
}`;

export function tilesFor(eye: Pair, width: number, radius: number, aspect: number, source: Planet) {
  const zoom = Math.min(source.finest + 0.6, Math.log2((1.42 * 2 * Math.PI * radius) / width));
  const end = Math.min(source.finest, Math.ceil(zoom));
  const levels = [source.local];
  if (zoom > source.local - 0.9)
    for (let z = Math.max(source.local + 1, end - 2); z <= end; z++) levels.push(z);
  const grids = new Float32Array(16);
  const targets: { key: string; url: string; score: number; at: number; z: number }[] = [];
  const cosine = Math.max(0.03, Math.cos((eye[1] * Math.PI) / 180));
  for (const [i, z] of levels.entries()) {
    const n = 2 ** z,
      scale = n / 180;
    const x = (eye[0] + 180) * scale,
      y = (90 - eye[1]) * scale;
    const ix = Math.floor(x),
      iy = Math.min(n - 1, Math.floor(y));
    const strength = Math.min(1, Math.max(0, zoom - z + 1));
    if (strength <= 0) continue;
    grids.set(
      [
        Math.min(1 - 2 ** -24, x - ix),
        Math.min(1 - 2 ** -24, y - iy),
        scale,
        strength * strength * (3 - 2 * strength),
      ],
      4 * i,
    );
    const extent = (n * width) / (Math.PI * radius);
    const nx = Math.min(7, Math.ceil((extent * Math.max(aspect, 1) * 0.55) / cosine));
    const ny = Math.min(7, Math.ceil(extent * Math.max(1 / aspect, 1) * 0.57));
    for (let dy = -ny; dy <= ny; dy++)
      for (let dx = -nx; dx <= nx; dx++) {
        const row = iy + dy,
          col = (ix + dx + 2 * n) % (2 * n);
        if (row < 0 || row >= n) continue;
        const key = `${z}/${row}/${col}`;
        const url = z === source.local ? `images/globe/${row}/${col}.jpg` : `${source.tiles + key}.jpg`;
        const score =
          !dx && !dy
            ? -1
            : Math.hypot((ix + dx + 0.5 - x) * cosine, iy + dy + 0.5 - y) + 0.35 * Math.abs(z - zoom);
        targets.push({ key, url, score, at: 2 * (8 + dx + SIDE * (8 + dy + i * SIDE)), z });
      }
  }
  return { targets: targets.sort((a, b) => a.score - b.score).slice(0, LIMIT - 4), grids };
}

export function makeAtlas(
  gl: WebGL2RenderingContext,
  base: string,
  source: Planet | undefined,
  changed: () => void,
) {
  const atlas = gl.createTexture(),
    table = gl.createTexture();
  const lookup = new Uint8Array(SIDE * SIDE * COUNT * 2);
  const cached = new Map<string, { slot: number; since: number }>(),
    pending = new Map<string, AbortController>(),
    failed = new Map<string, number>();
  const free = Array.from({ length: LIMIT }, (_, i) => i);
  let closed = false,
    debounce = 0,
    current = '',
    delay = 0;
  const A = gl.TEXTURE_2D_ARRAY,
    T = gl.TEXTURE_2D;
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(A, atlas);
  gl.texStorage3D(A, 1, gl.RGBA8, EDGE, EDGE, source ? LIMIT : 1);
  gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(A, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(A, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(A, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(T, table);
  gl.texStorage2D(T, 1, gl.RG8, SIDE, SIDE * COUNT);
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.activeTexture(gl.TEXTURE0);
  let required = new Set<string>();
  // A picture at rest asks for nothing. So once the line is back, what it did not bring would stay coarse.
  const askAgain = () => {
    failed.clear();
    changed();
  };
  window.addEventListener('online', askAgain);
  function space() {
    const fresh = free.pop();
    if (fresh !== undefined) return fresh;
    for (const [key, entry] of cached)
      if (!required.has(key)) {
        cached.delete(key);
        return entry.slot;
      }
    return undefined;
  }
  async function load(key: string, url: string) {
    const controller = new AbortController();
    pending.set(key, controller);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) throw new Error('Survey tile unavailable');
      const blob = await response.blob();
      if (blob.size < 200 && blob.type === 'image/png') throw new Error('Blank sea or ice coverage.');
      const bitmap = await createImageBitmap(blob);
      try {
        if (controller.signal.aborted || closed || !required.has(key)) return;
        if (bitmap.width !== EDGE || bitmap.height !== EDGE)
          throw new Error('Unexpected survey tile dimensions');
        const slot = space();
        if (slot === undefined) return;
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(A, atlas);
        gl.texSubImage3D(A, 0, 0, 0, slot, EDGE, EDGE, 1, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
        gl.activeTexture(gl.TEXTURE0);
        cached.set(key, { slot, since: performance.now() });
      } finally {
        bitmap.close();
      }
    } catch {
      if (!controller.signal.aborted) failed.set(key, performance.now() + 45000);
    } finally {
      if (pending.get(key) === controller) pending.delete(key);
      if (!closed) changed();
    }
  }
  function bind(p: WebGLProgram, eye: Pair, width: number, radius: number, aspect: number, local: boolean) {
    const now = performance.now();
    const { targets, grids } = source
      ? tilesFor(eye, width, radius, aspect, source)
      : { targets: [], grids: new Float32Array(16) };
    if (local) targets.splice(0);
    const closest = targets.findLast((t) => t.score === -1)?.key ?? '';
    if (closest !== current) {
      current = closest;
      debounce = now + 140;
      clearTimeout(delay);
      delay = window.setTimeout(changed, 160);
    }
    required = new Set(targets.map((t) => t.key));
    for (const [k, c] of pending)
      if (!required.has(k)) {
        c.abort();
        pending.delete(k);
      }
    lookup.fill(0);
    let count = 0,
      web = 0,
      missing = 0;
    for (const { key, url, at, z } of targets) {
      const image = cached.get(key);
      const disk = z === source?.local;
      if (image) {
        cached.delete(key);
        cached.set(key, image);
        const fade = Math.min(1, (now - image.since) / 450);
        if (fade < 1) changed();
        lookup[at] = image.slot + 1;
        lookup[at + 1] = Math.round(255 * fade * fade * (3 - 2 * fade));
        count++;
        if (!disk) web++;
      } else if ((failed.get(key) ?? 0) > now) missing++;
      else if (pending.size < 6 && !pending.has(key) && (disk || now >= debounce))
        void load(key, disk ? base + url : url);
    }
    for (const [key, until] of failed) if (until < now) failed.delete(key);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(A, atlas);
    gl.uniform1i(gl.getUniformLocation(p, 'atlas'), 5);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(T, table);
    gl.texSubImage2D(T, 0, 0, 0, SIDE, SIDE * COUNT, gl.RG, gl.UNSIGNED_BYTE, lookup);
    gl.uniform1i(gl.getUniformLocation(p, 'indexMap'), 6);
    gl.uniform4fv(gl.getUniformLocation(p, 'grids[0]'), grids);
    gl.activeTexture(gl.TEXTURE0);
    return { count, web, missing };
  }
  function dispose() {
    closed = true;
    clearTimeout(delay);
    window.removeEventListener('online', askAgain);
    for (const c of pending.values()) c.abort();
    gl.deleteTexture(atlas);
    gl.deleteTexture(table);
  }
  return { bind, dispose };
}
