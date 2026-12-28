import { afterEach, describe, expect, test, vi } from 'vitest';
import bitumen from '../../apps/omnia/matter/bitumen.json' with { type: 'json' };
import brick from '../../apps/omnia/matter/brick.json' with { type: 'json' };
import concrete from '../../apps/omnia/matter/concrete.json' with { type: 'json' };
import glass from '../../apps/omnia/matter/glass.json' with { type: 'json' };
import gravel from '../../apps/omnia/matter/gravel.json' with { type: 'json' };
import { layerAt, readMatter } from '../../apps/omnia/matter/matter.ts';
import { patch } from '../../apps/omnia/matter/relief.ts';
import steel from '../../apps/omnia/matter/steel.json' with { type: 'json' };
import stone from '../../apps/omnia/matter/stone.json' with { type: 'json' };

import { makeSurface } from '../../apps/omnia/matter/surface.ts';

const library = [bitumen, brick, concrete, glass, gravel, steel, stone].map(readMatter);

describe.each(library)('a sample of $name', (asset) => {
  test('each patch stays over the same point on the way in and out', () => {
    for (const [i] of asset.layers.entries()) {
      const view = (across: number) => layerAt(asset, i, across, 127);
      const first = view(5);
      const near = view(0.001);
      expect(near.centre).toEqual(first.centre);
      expect(near.centre).not.toEqual(layerAt(asset, i, 0.001, 128).centre);
      expect(near.span).toBeCloseTo(first.span * 5000);
      expect(view(0.008).alpha).toBeLessThanOrEqual(near.alpha);
      expect(view(5)).toEqual(first);
    }
  });
  test('a fresh patch gives the same colour and relief, with no transparent spots', () => {
    for (const [i] of asset.layers.entries()) {
      const a = patch(asset, i, 32);
      const b = patch(readMatter(structuredClone(asset)), i, 32);
      expect(a.every((value, at) => value === b[at])).toBe(true);
      const red = a.filter((_, at) => at % 4 === 0);
      expect(Math.max(...red) - Math.min(...red)).toBeGreaterThan(20);
      expect(a.every((value, at) => at % 4 !== 3 || value === 255)).toBe(true);
    }
  });
  test('there is detail to draw at every doubling', () => {
    for (let width = 5; width > 0.0009; width *= 0.5) {
      expect(
        asset.layers.some((_, i) => {
          const { span, alpha } = layerAt(asset, i, width, 0);
          return span >= 0.08 && span <= 5 && alpha > 0;
        }),
      ).toBe(true);
    }
  });
});

test('a new recipe can use any palette and combine the existing forms', () => {
  const asset = readMatter({
    ...stone,
    name: 'Another surface',
    body: '#aa00ff',
    layers: [...stone.layers.slice(0, 1), ...gravel.layers.slice(1)],
  });
  expect(asset.layers).toHaveLength(5);
  expect(asset.name).toEqual('Another surface');
});

test('a faulty asset identifies the palette, form or width to repair', () => {
  expect(() => readMatter({})).toThrow('name');
  expect(() => readMatter({ ...glass, body: 'green' })).toThrow('body');
  expect(() => readMatter({ ...brick, layers: [] })).toThrow('layers');
  expect(() => readMatter({ ...stone, layers: stone.layers.toReversed() })).toThrow('Layer 2');
  expect(() => readMatter({ ...steel, layers: [{ form: 'unknown' }] })).toThrow('forms');
  expect(() => readMatter({ ...steel, layers: [{ ...steel.layers[0], strength: Infinity }] })).toThrow(
    'strength',
  );
  expect(() => layerAt(readMatter(steel), 0, 0, 0)).toThrow('positive');
});

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const jobs: Job[] = [];
  class Job {
    constructor() {
      jobs.push(this);
    }
    onmessage?: (event: { data: { index: number; pixels: Uint8ClampedArray<ArrayBuffer> } }) => void;
    onerror?: () => void;
    postMessage = vi.fn();
    terminate = vi.fn();
    send(index: number) {
      this.onmessage?.({ data: { index, pixels: new Uint8ClampedArray(4) } });
    }
  }
  vi.stubGlobal('Worker', Job);
  const gl = {
    TEXTURE0: 33984,
    TEXTURE_2D_ARRAY: 35866,
    RGBA8: 32856,
    createTexture: vi.fn(() => ({})),
    deleteTexture: vi.fn(),
    activeTexture: vi.fn(),
    bindTexture: vi.fn(),
    texStorage3D: vi.fn(),
    texParameteri: vi.fn(),
    texSubImage3D: vi.fn(),
    generateMipmap: vi.fn(),
    getUniformLocation: vi.fn((_: unknown, name: string) => name),
    uniform1i: vi.fn(),
    uniform3f: vi.fn(),
    uniform4fv: vi.fn((_: unknown, mapping: Float32Array) => mapping.slice()),
  };
  const changed = vi.fn();
  const matter = makeSurface(gl as unknown as WebGL2RenderingContext, changed);
  const program = {} as WebGLProgram;
  return { jobs, gl, changed, matter, program };
}

test('a warm surface is reused and late replies from a different surface cannot paint over it', () => {
  const { jobs, gl, changed, matter, program } = setup();
  const first = readMatter(glass);
  expect(matter.bind(program, 1, 0)).toBe(false);
  expect(gl.uniform1i).toHaveBeenCalledWith('reliefTiles', 4);
  expect(gl.uniform1i).toHaveBeenCalledWith('reliefCount', 0);
  matter.warm(first);
  matter.warm(first);
  expect(jobs).toHaveLength(1);
  matter.warm(readMatter(stone));
  expect(jobs[0]?.terminate).toHaveBeenCalledOnce();
  expect(jobs).toHaveLength(2);
  jobs[0]?.send(0);
  expect(changed).not.toHaveBeenCalled();
  expect(gl.texSubImage3D).not.toHaveBeenCalled();
  matter.dispose();
  expect(jobs[1]?.terminate).toHaveBeenCalledOnce();
  jobs[1]?.send(0);
  expect(changed).not.toHaveBeenCalled();
  expect(gl.deleteTexture).toHaveBeenCalledTimes(3);
});

test('each patch arrives once with its mipmaps, stays on its face through zoom and follows a new pin', () => {
  const { jobs, gl, changed, matter, program } = setup();
  const asset = readMatter(brick);
  matter.warm(asset);
  expect(matter.bind(program, 1, 7)).toBe(false);
  jobs[0]?.send(0);
  expect(matter.bind(program, 1, 7)).toBe(true);
  expect(gl.uniform1i).toHaveBeenLastCalledWith('reliefCount', 1);
  for (const [index] of asset.layers.entries()) jobs[0]?.send(index);
  expect(gl.texSubImage3D).toHaveBeenCalledTimes(asset.layers.length);
  expect(gl.generateMipmap).toHaveBeenCalledTimes(asset.layers.length);
  expect(jobs[0]?.terminate).toHaveBeenCalledOnce();
  expect(changed).toHaveBeenCalledTimes(asset.layers.length);
  const mapping = (width: number, seed: number) => {
    expect(matter.bind(program, width, seed)).toBe(true);
    return gl.uniform4fv.mock.results.at(-1)?.value as Float32Array;
  };
  const near = mapping(0.001, 7);
  expect(gl.uniform1i).toHaveBeenLastCalledWith('reliefCount', asset.layers.length);
  expect(near[2]).toBeCloseTo(-1 / 0.88);
  expect(near[6]).toBeCloseTo(1 / 0.14);
  const far = mapping(5, 7);
  expect(far.slice(0, 3)).toEqual(near.slice(0, 3));
  expect(mapping(0.001, 8).slice(0, 2)).not.toEqual(near.slice(0, 2));
  expect(mapping(0.001, 7)).toEqual(near);
  expect(gl.getUniformLocation).toHaveBeenCalledTimes(4);
  expect(gl.activeTexture).toHaveBeenLastCalledWith(gl.TEXTURE0);
  expect(gl.createTexture).toHaveBeenCalledOnce();
  matter.dispose();
});

test('if a worker fails during descent, the fallback continues at the first missing layer', () => {
  const { jobs, gl, changed, matter, program } = setup();
  const pending = new Map<number, () => void>();
  let ticket = 0;
  vi.stubGlobal('window', {
    setTimeout(callback: () => void) {
      pending.set(++ticket, callback);
      return ticket;
    },
    clearTimeout(id: number) {
      pending.delete(id);
    },
  });
  matter.warm(readMatter(glass));
  jobs[0]?.send(0);
  jobs[0]?.onerror?.();
  jobs[0]?.send(1);
  expect(changed).toHaveBeenCalledOnce();
  expect(pending.size).toBe(1);
  const resume = pending.get(ticket);
  pending.delete(ticket);
  resume?.();
  expect(changed).toHaveBeenCalledTimes(2);
  expect(matter.bind(program, 0.001, 7)).toBe(true);
  expect(gl.uniform1i).toHaveBeenLastCalledWith('reliefCount', 2);
  expect(gl.texSubImage3D.mock.calls[1]?.[4]).toBe(1);
  expect(pending.size).toBe(1);
  matter.dispose();
  expect(pending.size).toBe(0);
});
