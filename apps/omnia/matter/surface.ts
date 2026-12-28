import { layerAt, type MatterAsset } from './matter.ts';
import { patch } from './relief.ts';

/** Across and up on the original face, in metres from the pin. The shader of that face supplies its light.
 * A layer with positive frequency lays down grain. A negative one keeps straight joints aligned.
 * The three corners of each triangle select patches of the same grain. Shared corners use the same
 * offsets, so the blend is continuous across their edges and does not repeat with each tile.
 */
export const materialCode = `
uniform highp sampler2DArray reliefTiles;
uniform highp vec4 reliefMapping[8];
uniform highp vec3 reliefBody;
uniform int reliefCount;
vec2 reliefShift(vec2 corner) {
  vec3 q = fract(corner.xyx * vec3(.1077, .11369, .13823));
  q += dot(q, q.yzx + 19.17);
  return fract((q.xx + q.yz)*q.zy);
}
vec3 reliefGrains(vec2 p, float layer, vec2 dx, vec2 dy) {
  // Barycentric coordinates on an oblique lattice in the plane of the material.
  vec2 lattice = vec2(p.x - .57735027*p.y, 1.15470054*p.y)*1.83;
  vec2 corner = floor(lattice);
  vec2 f = fract(lattice);
  float side = 1.;
  if(f.x+f.y > 1.) {
    corner += vec2(1.);
    f = vec2(1.)-f;
    side = -1.;
  }
  vec3 weights = vec3(1.-f.x-f.y, f);
  weights *= weights;
  weights *= weights;
  weights /= dot(weights,vec3(1.));
  vec2 a = p + reliefShift(corner);
  vec2 b = p + reliefShift(corner+vec2(side,0.));
  vec2 c = p + reliefShift(corner+vec2(0.,side));
  return weights.x*textureGrad(reliefTiles,vec3(a,layer),dx,dy).rgb
       + weights.y*textureGrad(reliefTiles,vec3(b,layer),dx,dy).rgb
       + weights.z*textureGrad(reliefTiles,vec3(c,layer),dx,dy).rgb;
}
vec3 matterAt(vec2 metres) {
  vec2 localPoint = vec2(metres.x,-metres.y);
  vec2 dx = dFdx(localPoint), dy = dFdy(localPoint);
  vec3 col = reliefBody;
  for(int i = 0; i < 8; ++i) {
    if(i >= reliefCount) break;
    vec4 m = reliefMapping[i];
    float scale = abs(m.z);
    vec2 p = localPoint*scale + m.xy;
    vec3 layer = m.z < 0.
      ? textureGrad(reliefTiles, vec3(p, float(i)),dx*scale,dy*scale).rgb
      : reliefGrains(p, float(i),dx*scale,dy*scale);
    col = mix(col,layer,m.w);
  }
  return col;
}
`;

const EDGE = 384;
const UNIT = 4;

interface Uniforms {
  readonly texture: WebGLUniformLocation | null;
  readonly mapping: WebGLUniformLocation | null;
  readonly body: WebGLUniformLocation | null;
  readonly count: WebGLUniformLocation | null;
}

/** Only one selected surface holds storage. Changing the material cancels the old worker and its transfers. */
export function makeSurface(gl: WebGL2RenderingContext, changed: () => void) {
  let current: MatterAsset | undefined;
  let worker: Worker | undefined;
  let pending: number | undefined;
  let texture: WebGLTexture | null = null;
  let ready = 0;
  const mapping = new Float32Array(8 * 4);
  const uniforms = new WeakMap<WebGLProgram, Uniforms>();

  function use(handle: WebGLTexture) {
    gl.activeTexture(gl.TEXTURE0 + UNIT);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, handle);
    gl.activeTexture(gl.TEXTURE0);
  }

  function allocate(edge: number, depth: number) {
    const handle = gl.createTexture();
    if (!handle) throw new Error('There is no room for the surface texture.');
    gl.activeTexture(gl.TEXTURE0 + UNIT);
    const target = gl.TEXTURE_2D_ARRAY;
    gl.bindTexture(target, handle);
    gl.texStorage3D(target, 1 + Math.floor(Math.log2(edge)), gl.RGBA8, edge, edge, depth);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.activeTexture(gl.TEXTURE0);
    return handle;
  }

  function accept(index: number, pixels: Uint8ClampedArray<ArrayBuffer>) {
    if (!texture || index !== ready) return;
    gl.activeTexture(gl.TEXTURE0 + UNIT);
    const target = gl.TEXTURE_2D_ARRAY;
    gl.bindTexture(target, texture);
    gl.texSubImage3D(
      target,
      0,
      0,
      0,
      index,
      EDGE,
      EDGE,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(pixels.buffer),
    );
    gl.generateMipmap(target);
    gl.activeTexture(gl.TEXTURE0);
    ready++;
    changed();
  }

  // Browsers with no worker can still prepare one patch at a time between pictures.
  function schedule(asset: MatterAsset) {
    const next = () => {
      pending = undefined;
      if (current !== asset || ready >= asset.layers.length) return;
      accept(ready, patch(asset, ready, EDGE));
      if (current === asset && ready < asset.layers.length) pending = window.setTimeout(next, 24);
    };
    pending = window.setTimeout(next, 0);
  }

  function dispose() {
    worker?.terminate();
    worker = undefined;
    if (pending !== undefined) window.clearTimeout(pending);
    pending = undefined;
    if (texture) gl.deleteTexture(texture);
    texture = null;
    ready = 0;
    current = undefined;
  }

  function warm(asset: MatterAsset) {
    if (asset === current) return;
    dispose();
    current = asset;
    texture = allocate(EDGE, asset.layers.length);
    if (typeof Worker !== 'undefined') {
      try {
        const job = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
        worker = job;
        job.onmessage = ({ data }: { data: { index: number; pixels: Uint8ClampedArray<ArrayBuffer> } }) => {
          if (worker !== job) return;
          accept(data.index, data.pixels);
          if (worker === job && ready === asset.layers.length) {
            job.terminate();
            worker = undefined;
          }
        };
        job.onerror = () => {
          if (worker !== job) return;
          job.terminate();
          worker = undefined;
          schedule(asset);
        };
        job.postMessage({ asset, size: EDGE });
        return;
      } catch {
        worker?.terminate();
        worker = undefined;
      }
    }
    schedule(asset);
  }

  /** Call with the building program active, including on a cold frame, to set its sampler unit. */
  function bind(program: WebGLProgram, widthMetres: number, seed: number) {
    let at = uniforms.get(program);
    if (!at) {
      at = {
        texture: gl.getUniformLocation(program, 'reliefTiles'),
        count: gl.getUniformLocation(program, 'reliefCount'),
        body: gl.getUniformLocation(program, 'reliefBody'),
        mapping: gl.getUniformLocation(program, 'reliefMapping[0]'),
      };
      uniforms.set(program, at);
    }
    if (!texture) texture = allocate(1, 1);
    use(texture);
    gl.uniform1i(at.texture, UNIT);
    if (!current || !ready) {
      gl.uniform1i(at.count, 0);
      return false;
    }
    const colour = Number.parseInt(current.body.slice(1), 16);
    gl.uniform3f(at.body, (colour >> 16) / 255, ((colour >> 8) & 255) / 255, (colour & 255) / 255);
    let count = 0;
    for (const [i, layer] of current.layers.entries()) {
      if (i === ready) break;
      const {
        centre: [x, y],
        alpha,
      } = layerAt(current, i, widthMetres, seed);
      if (alpha <= 0) break;
      const joints = layer.form === 'bond' || layer.form === 'seam' || layer.form === 'brushed';
      mapping[4 * i] = x;
      mapping[4 * i + 1] = y;
      mapping[4 * i + 2] = (joints ? -1 : 1) / layer.metres;
      mapping[4 * i + 3] = alpha;
      count++;
    }
    gl.uniform1i(at.count, count);
    gl.uniform4fv(at.mapping, mapping);
    return true;
  }
  return { warm, bind, dispose };
}
