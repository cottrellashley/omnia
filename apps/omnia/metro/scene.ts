/// <reference types="vite/client" />

import type { Theme } from '../../../contract/theme.ts';
import type { Calendar } from '../../../contract/time/calendar.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { earth } from '../atlas/paint.ts';
import { days, type Stop } from '../atlas/records.ts';
import { crossingMesh, crossings } from './crossings.ts';
import { fragment, vertex } from './light.ts';
import { type Packed, packed, stride } from './packing.ts';
import {
  epochWeights,
  holdLevel,
  local,
  plan,
  type Request,
  regionAt,
  regions,
  sourcesFor,
  tileOrigin,
} from './region.ts';
import { metroEnabled } from './source.ts';

const fields = import.meta.glob<string>('./fields/*.png', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});
const epochs = import.meta.glob<string>('./epochs/*.png', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});
const urban = import.meta.glob<string>('./urban/*.png', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});
type Batch = { buffer: WebGLBuffer; count: number; bounds: Packed['bounds'] };
type Resident = {
  row: Request;
  flat: Batch | undefined;
  houses: Batch | undefined;
  bytes: number;
  count: number;
};
const limit = 210 * 1024 * 1024;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const frame = (s: Shown) => s.surface ?? s.referenceSurface;
const clock = (s: Shown) => s.view.date.nanoseconds / 1e9;
function program(gl: WebGL2RenderingContext) {
  const pipeline = gl.createProgram();
  if (!pipeline) throw Error('No GPU program');
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw Error('No city shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? 'City shader');
    gl.attachShader(pipeline, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(pipeline);
  if (!gl.getProgramParameter(pipeline, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(pipeline) ?? 'City pipeline');
  gl.useProgram(pipeline);
  return (name: string) => gl.getUniformLocation(pipeline, name);
}
export function locate(s: Shown, cities: Stop[], naturalEvent: boolean) {
  const here = s.view.angles.ground;
  const span = s.view.width;
  const date = days(s.view.date);
  let nearest = 38000;
  let city: Stop | undefined;
  if (!naturalEvent && here && frame(s)?.thing === earth && span < 62000 && span > 5 && date > -3000000) {
    for (const r of cities) {
      if (r.kind !== 'district' || r.id === 'new-york') continue;
      const delta = local(here, r.ground);
      const dist = Math.max(Math.abs(delta[0]), Math.abs(delta[1]));
      if (dist >= nearest) continue;
      const first = regions[r.id]?.years[0]?.[0] ?? 0;
      if (date < (first - 2052) * 365.2425) continue;
      nearest = dist;
      city = r;
    }
  }
  return city;
}
export function metropolis(world: HTMLElement, calendar: Calendar, rows: Stop[], theme: () => Theme) {
  const canvas = document.createElement('canvas');
  canvas.id = 'metro-surface';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  world.insertBefore(canvas, document.getElementById('earth-ink'));
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return;
  const u = program(gl);
  const uniforms = {
    tile: u('tile'),
    bounds: u('bounds'),
    camera: u('camera'),
    region: u('region'),
    season: u('season'),
    theme: u('theme'),
    sun: u('sun'),
    history: u('history'),
  };
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.enableVertexAttribArray(2);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const maps = ['land', 'epochs', 'urban'].map((name, i) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.uniform1i(u(name), i);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  });
  function batch(input: Float32Array | Packed): Batch | undefined {
    const { data: a, bounds } = input instanceof Float32Array ? packed(input) : input;
    if (!a.length || !gl) return;
    const buffer = gl.createBuffer();
    if (!buffer) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    return { buffer, bounds, count: a.byteLength / stride };
  }
  const floor = batch(
    new Float32Array(
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ].flatMap(([x, y]) => [Number(x) * 80000, Number(y) * 80000, 0, 0, 0, 0, 0, 0]),
    ),
  );
  let spanKey = '',
    structures: Batch | undefined;
  const cached = new Map<string, Resident>();
  let wanted: Request[] = [];
  let visible: Request[] = [];
  const busy = new Map<string, Request>();
  const misses = new Map<string, number>();
  let worker: Worker | undefined,
    memory = 0;
  let texture = '',
    asking = '',
    last: Shown | undefined,
    home: Stop | undefined;
  let redraw = 0;
  function queue() {
    if (!redraw)
      redraw = requestAnimationFrame(() => {
        redraw = 0;
        paint();
      });
  }
  function pump() {
    if (!wanted.length) return;
    if (!worker) {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        const { key, flat, houses, error, count } = data;
        const row = busy.get(key);
        if (!row) return;
        busy.delete(key);
        if (error) {
          misses.set(key, Date.now() + 12000);
          canvas.dataset.failure = error;
          setTimeout(pump, 12500);
        } else {
          const bytes = flat.data.byteLength + houses.data.byteLength;
          cached.set(key, { row, bytes, count, flat: batch(flat), houses: batch(houses) });
          memory += bytes;
          const needed = new Set(wanted.map((r) => r.key));
          for (const [k, t] of cached) {
            if (memory <= limit && cached.size <= 90) break;
            if (needed.has(k)) continue;
            memory -= t.bytes;
            cached.delete(k);
            if (t.flat) gl?.deleteBuffer(t.flat.buffer);
            if (t.houses) gl?.deleteBuffer(t.houses.buffer);
          }
          queue();
        }
        pump();
      };
    }
    for (const r of wanted) {
      if (!metroEnabled && !r.era) continue;
      if (busy.size >= 5) break;
      if (cached.has(r.key) || busy.has(r.key) || (misses.get(r.key) ?? 0) > Date.now()) continue;
      busy.set(r.key, r);
      worker.postMessage(r);
    }
  }
  function request(rows: Request[]) {
    wanted = rows;
    for (const { key } of rows) {
      const hit = cached.get(key);
      if (hit) {
        cached.delete(key);
        cached.set(key, hit);
      }
    }
    for (const [key, expiry] of misses) if (expiry <= Date.now()) misses.delete(key);
    for (const [key, row] of busy) {
      if (!rows.some((r) => r.key === key)) {
        worker?.postMessage({ ...row, cancel: true });
        busy.delete(key);
      }
    }
    pump();
  }
  async function surface(id: string) {
    if (asking === id) return;
    asking = id;
    if (texture === id) {
      asking = '';
      return;
    }
    const paths = [fields[`./fields/${id}.png`], epochs[`./epochs/${id}.png`], urban[`./urban/${id}.png`]];
    // Alpha stores 2020 coverage. The browser must not premultiply earlier dates by it.
    const images = await Promise.allSettled(
      paths.map(async (path) => {
        if (!path) throw Error('Missing region');
        const response = await fetch(path);
        if (!response.ok) throw Error('Unavailable region');
        return createImageBitmap(await response.blob(), {
          premultiplyAlpha: 'none',
          colorSpaceConversion: 'none',
        });
      }),
    );
    try {
      if (!gl || asking !== id) return;
      asking = '';
      if (images.some((i) => i.status === 'rejected')) {
        setTimeout(() => {
          if (home?.id === id && !asking && texture !== id) void surface(id);
        }, 5000);
        return;
      }
      for (const [i, item] of images.entries()) {
        if (item.status !== 'fulfilled') continue;
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, maps[i] ?? null);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, item.value);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      texture = id;
      queue();
    } finally {
      for (const item of images) if (item.status === 'fulfilled') item.value.close();
    }
  }
  function draw(b: Batch | undefined) {
    if (!b || !gl) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buffer);
    gl.uniform4f(uniforms.bounds, ...b.bounds);
    gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, false, stride, 0);
    gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, false, stride, 8);
    gl.vertexAttribPointer(2, 2, gl.HALF_FLOAT, false, stride, 10);
    gl.drawArrays(gl.TRIANGLES, 0, b.count);
  }
  function paint() {
    if (!gl || !home || !last || texture !== home.id) return;
    const position = last.view.angles.ground;
    if (!position) return;
    const span = last.view.width,
      w = world.clientWidth,
      h = world.clientHeight;
    if (!w || !h) return;
    const min = Math.min(w, h),
      dpr = Math.min(1.75, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const year = Number.parseInt(calendar.inWords(last.view.date), 10);
    const jan = calendar.read(String(year)).value;
    const fiscal = year + (jan ? (days(last.view.date) - jan.from.day) / 365.2425 : 0);
    gl.uniform4f(uniforms.history, ...epochWeights(fiscal));
    const pop = regionAt(home.id, fiscal);
    const record = regions[home.id];
    if (!record || !pop) return;
    const [x, y] = local(position, home.ground),
      [dx, dy] = local(pop.centre, home.ground);
    const tilt = 0.68 * clamp((7200 - span) / 4700);
    const sy = Math.sqrt(1 - tilt * tilt);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(uniforms.camera, x, y, (2 * min) / w / span, ((-2 * min) / h / span) * sy);
    gl.uniform4f(uniforms.region, dx, dy, pop.radius, span);
    const current = theme();
    const noon = clock(last) / 86400 + position[0] / 360;
    const light = clamp(0.68 - 0.74 * Math.cos(noon * 2 * Math.PI));
    // During a centuries-long sweep a single frame can span hundreds of nights.
    const speed = Math.abs(last.pace.days + last.pace.nanoseconds / 86400e9);
    const blend = clamp((speed - 0.025) / 0.475);
    const day = current === 'nocturne' ? 0.17 : 0.48 + 0.52 * (light * (1 - blend) + blend);
    const early = home.id === 'london' && year < 465;
    gl.uniform4f(uniforms.sun, early ? 4 : 0, record.motor, 0, day);
    gl.uniform4f(
      uniforms.theme,
      ['clay', 'brick'].includes(record.palette) ? 0.32 : 0.77,
      record.palette === 'sand' ? 1 : 0,
      current === 'sunbeam' ? 1.12 : 1,
      current === 'survey' ? 0.4 : 0,
    );
    const bridges = crossings(home.id, fiscal);
    const stamp = home.id + bridges.map((b) => b.name + b.from + b.occupied).join('/');
    if (spanKey !== stamp) {
      if (structures) gl.deleteBuffer(structures.buffer);
      structures = bridges.length ? batch(crossingMesh(bridges, home.ground)) : undefined;
      spanKey = stamp;
    }
    const count = wanted.reduce((n, r) => n + Number(cached.has(r.key)), 0);
    if (count === wanted.length) visible = wanted;
    else visible = holdLevel(visible, wanted, (k) => cached.has(k));
    const ready = visible.flatMap((key) => {
      const c = cached.get(key.key);
      return c ? [c] : [];
    });
    gl.uniform4f(
      uniforms.season,
      fiscal,
      clock(last),
      tilt / sy,
      Math.min(1, Math.max(count, ready.length) / Math.max(1, wanted.length)),
    );
    gl.uniform4f(uniforms.tile, -40000 - x, -40000 - y, 1, 80000);
    draw(floor);
    for (const pass of ['flat', 'shadow', 'houses'] as const) {
      gl.depthFunc(pass === 'shadow' ? gl.LESS : gl.LEQUAL);
      const part = pass === 'flat' ? 'flat' : 'houses';
      gl.uniform4f(uniforms.sun, 0, record.motor, Number(pass === 'shadow'), day);
      for (const t of ready) {
        if (!t[part] || (pass === 'shadow' && (t.row.z < 14 || t.row.layer !== 'buildings'))) continue;
        const phase =
          t.row.era === 'roman'
            ? 2
            : t.row.era === 'london-1895'
              ? 1
              : home.id === 'london' &&
                  t.row.z >= 11 &&
                  t.row.layer === 'buildings' &&
                  fiscal >= 1896 &&
                  fiscal < 1990
                ? 3
                : 0;
        gl.uniform4f(
          uniforms.sun,
          early && !t.row.era ? 4 : home.id === 'london' && phase === 0 && year < 1100 ? 5 : phase,
          record.motor,
          Number(pass === 'shadow'),
          day,
        );
        const at = tileOrigin(t.row, position);
        gl.uniform4f(uniforms.tile, at.x, at.y, at.scale, at.size);
        draw(t[part]);
      }
    }
    if (structures) {
      gl.uniform4f(uniforms.sun, 6, record.motor, 0, day);
      gl.uniform4f(uniforms.tile, -x, -y, 1, 80000);
      draw(structures);
    }
    canvas.dataset.crossings = bridges.map((b) => b.name).join(', ');
    canvas.dataset.archive = String(ready.reduce((n, r) => n + (r.row.era ? r.count : 0), 0));
    canvas.dataset.place = home.id;
    canvas.dataset.tiles = `${count}/${wanted.length}`;
    canvas.dataset.features = String(ready.reduce((n, r) => n + r.count, 0));
    canvas.dataset.mb = (memory / 1e6).toFixed(1);
    canvas.dataset.year = String(year);
    canvas.dataset.era = ready.find((t) => t.row.era)?.row.era ?? 'model';
    canvas.style.opacity = String(
      Math.min(
        1,
        clamp((62000 - span) / 22000),
        clamp((span - 5) / 16),
        clamp((38000 - Math.max(Math.abs(x), Math.abs(y))) / 9000),
        clamp((fiscal - pop.first + 50) / 50),
      ),
    );
    // Feather all layers together at the edge of the 80 km observation.
    const feather = (origin: number, length: number, factor: number) => {
      const px = (offset: number) => `${Math.round(length / 2 + (offset - origin) * factor)}px`;
      return (
        'transparent ' +
        px(-40000) +
        ',black ' +
        px(-33100) +
        ',black ' +
        px(33100) +
        ',transparent ' +
        px(40000)
      );
    };
    canvas.style.maskImage =
      Math.abs(x) + (w * span) / min / 2 < 33100 && Math.abs(y) + (h * span) / min / sy / 2 < 33100
        ? 'none'
        : `linear-gradient(to right,${feather(x, w, min / span)}),linear-gradient(to bottom,${feather(y, h, (min * sy) / span)})`;
    canvas.style.maskComposite = 'intersect';
    canvas.hidden = false;
  }
  const size = new ResizeObserver(queue);
  size.observe(world);
  window.addEventListener('online', () => {
    misses.clear();
    pump();
  });
  let picked = '',
    stamp = '';
  return (s: Shown, naturalEvent = false) => {
    last = s;
    const here = s.view.angles.ground;
    const span = s.view.width;
    const city = locate(s, rows, naturalEvent);
    home = city;
    if (!home || !here) {
      canvas.hidden = true;
      if (wanted.length) request([]);
      picked = '';
      stamp = '';
      return;
    }
    if (home.id !== picked) {
      visible = [];
      delete canvas.dataset.failure;
      picked = home.id;
      canvas.hidden = true;
      void surface(picked);
    }
    const year = Number.parseInt(calendar.inWords(s.view.date), 10);
    const key = [picked, year, here[0], here[1], span, world.clientWidth, world.clientHeight].join('/');
    if (stamp !== key) {
      stamp = key;
      const list = plan(here, span, world.clientWidth / Math.max(1, world.clientHeight));

      request(sourcesFor(list, picked, year).filter((r) => metroEnabled || r.era));
    }
    queue();
  };
}
