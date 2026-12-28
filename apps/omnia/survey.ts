import type { Pair } from '../../contract/places.ts';
import type { Journey, Survey } from './ground.ts';

export function levelsFor(levels: readonly Survey[], width: number): number[] {
  const list = [0];
  const close = levels.findLastIndex((l) => width < l.span * 1.18);
  if (close > 0) for (let i = Math.max(1, close - 2); i <= close; i++) list.push(i);
  return list;
}
interface Texture {
  texture: WebGLTexture;
  ready: number;
}
export function surveyFor(
  gl: WebGL2RenderingContext,
  route: Journey,
  base: string,
  changed: () => void,
  fail: (s: string) => void,
) {
  const first = route.levels[0];
  if (!first) throw new Error('The release needs at least one survey level.');
  const root = first;
  const request = new AbortController();
  function overlay(file: string, slot: number) {
    let texture: WebGLTexture | undefined,
      asked = false,
      since = 0;
    async function requestImage() {
      asked = true;
      try {
        const response = await fetch(`${base}images/${file}`, { signal: request.signal });
        if (!response.ok) throw new Error(`Could not read ${file}.`);
        const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
        if (disposed) {
          bitmap.close();
          return;
        }
        texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + slot);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        if (slot >= 9) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bitmap);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
        bitmap.close();
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE0);
        since = performance.now();
        changed();
      } catch (error) {
        if (!disposed) fail(String(error));
      }
    }
    return {
      show(program: WebGLProgram, uniform: string, wanted: boolean) {
        if (!asked && wanted) void requestImage();
        gl.activeTexture(gl.TEXTURE0 + slot);
        gl.bindTexture(gl.TEXTURE_2D, texture ?? blank);
        gl.uniform1i(gl.getUniformLocation(program, uniform), slot);
        const amount = texture ? Math.min(1, (performance.now() - since) / 450) : 0;
        if (texture && amount < 1) changed();
        return amount;
      },
      dispose() {
        if (texture) gl.deleteTexture(texture);
      },
    };
  }
  const streets = overlay('streets.png', 7),
    clouds = overlay('clouds.jpg', 8);
  const world = overlay('land.png', 9),
    port = overlay('harbour.png', 10),
    avenues = overlay('avenues.png', 11);
  const loaded = new Map<number, Texture>(),
    loading = new Map<number, AbortController>(),
    missed = new Set<number>();
  let target = [0],
    disposed = false;
  const blank = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([22, 49, 73, 255]),
  );
  async function fetchLevel(i: number) {
    const ctrl = new AbortController();
    loading.set(i, ctrl);
    const level = route.levels[i];
    if (!level) throw new Error('Missing survey level.');
    try {
      const response = await fetch(base + level.file, { signal: ctrl.signal });
      if (!response.ok) throw new Error(`Missing survey image ${level.file}`);
      const bitmap = await createImageBitmap(await response.blob());
      if (disposed || ctrl.signal.aborted) {
        bitmap.close();
        return;
      }
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      bitmap.close();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      loaded.set(i, { texture, ready: performance.now() });
    } catch (error) {
      if (!ctrl.signal.aborted) {
        missed.add(i);
        fail(String(error));
      }
    } finally {
      if (loading.get(i) === ctrl) loading.delete(i);
      if (!disposed) changed();
    }
  }
  function prepare(width: number, eye: Pair) {
    target = levelsFor(route.levels, width).filter((i) => {
      const l = route.levels[i];
      if (!l || !i) return true;
      const margin = (width / route.radius) * 80;
      return (
        eye[0] >= l.west - margin &&
        eye[0] <= l.east + margin &&
        eye[1] >= l.south - margin &&
        eye[1] <= l.north + margin
      );
    });
    for (const [index, ctrl] of loading)
      if (!target.includes(index)) {
        ctrl.abort();
        loading.delete(index);
      }
    for (const i of target) if (!loaded.has(i) && !loading.has(i) && !missed.has(i)) void fetchLevel(i);
    for (const [i, t] of loaded)
      if (!target.includes(i)) {
        gl.deleteTexture(t.texture);
        loaded.delete(i);
      }
  }
  function bind(program: WebGLProgram, width: number, eye: Pair) {
    prepare(width, eye);
    const roads = streets.show(program, 'streets', !!route.streets && target.length > 1 && width < 18000);
    const area = port.show(
      program,
      'portCoast',
      !!route.land && target.length > 1 && width < route.land.span * 3,
    );
    const lines = avenues.show(
      program,
      'avenues',
      !!route.avenues && target.length > 1 && width < route.avenues.span * 3,
    );
    gl.uniform1f(gl.getUniformLocation(program, 'lineWeight'), lines);
    gl.uniform1f(gl.getUniformLocation(program, 'lineSpan'), route.avenues?.span ?? 0);
    const map = world.show(program, 'globalCoast', !!route.land);
    gl.uniform1f(gl.getUniformLocation(program, 'coastWeight'), map);
    gl.uniform1f(gl.getUniformLocation(program, 'portWeight'), area);
    gl.uniform1f(gl.getUniformLocation(program, 'portSpan'), route.land?.span ?? 0);
    const cover = clouds.show(program, 'clouds', !!route.clouds && width > route.radius * 0.23);
    gl.uniform1f(gl.getUniformLocation(program, 'streetSize'), route.streets?.span ?? 0);
    gl.uniform1f(gl.getUniformLocation(program, 'streetWeight'), roads);
    gl.uniform1f(gl.getUniformLocation(program, 'cloudWeight'), cover);
    let changing = false,
      finest = 0;
    for (let slot = 0; slot < 4; slot++) {
      const i = target[slot] ?? -1,
        level = route.levels[i] ?? root,
        image = loaded.get(i);
      const fade = image ? Math.min(1, (performance.now() - image.ready) / 280) : 0;
      if (image) {
        finest = i;
        if (fade < 1) changing = true;
      }
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, image?.texture ?? blank);
      gl.uniform1i(gl.getUniformLocation(program, `picture${slot}`), slot);
      gl.uniform4f(
        gl.getUniformLocation(program, `bounds${slot}`),
        level.west - eye[0],
        level.north - eye[1],
        level.east - level.west,
        level.north - level.south,
      );
      gl.uniform1f(
        gl.getUniformLocation(program, `amount${slot}`),
        slot === 0 ? 1 : fade * Math.min(1, Math.max(0, (1.12 - width / level.span) * 1.75)),
      );
    }
    if (changing) changed();
    return { finest, ready: loaded.size, loading: loading.size };
  }
  function dispose() {
    disposed = true;
    request.abort();
    streets.dispose();
    world.dispose();
    port.dispose();
    avenues.dispose();
    clouds.dispose();
    for (const ctrl of loading.values()) ctrl.abort();
    for (const t of loaded.values()) gl.deleteTexture(t.texture);
    gl.deleteTexture(blank);
  }
  return { bind, dispose };
}
