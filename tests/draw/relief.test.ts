import { describe, expect, test } from 'vitest';
import {
  RELIEF_FLOATS,
  RELIEF_LAYERS,
  RELIEF_SIZE,
  type ReadRelief,
  Relief,
} from '../../engine/stages/surface/relief.ts';

const SIDE = 256;
const RADIUS = 6_400_000;
const TAU = 2 * Math.PI;
const WIDTH = 12_000;

function inspect(block: Float32Array, level: number, x: number, y: number) {
  const n = block[4 * level] as number;
  const left = block[4 * level + 1] as number;
  const top = block[4 * level + 2] as number;
  const col = x - left + Math.round((3 - x + left) / n) * n;
  const row = y - top;
  if (col < 0 || col >= 6 || row < 0 || row >= 6) return;
  const entry = block[12 + level * 48 + row * 8 + col] as number;
  if (entry < 0) return;
  return {
    layer: Math.floor(entry) % RELIEF_LAYERS,
    missing: Math.floor(entry / RELIEF_LAYERS),
    arrival: 2 * (entry - Math.floor(entry)),
  };
}

function fixture(read?: ReadRelief) {
  const calls: number[][] = [];
  const layers = new Map<number, Float32Array>();
  let wakes = 0;
  let writes = 0;
  const relief = new Relief(
    (z, x, y, signal) => {
      calls.push([z, x, y]);
      if (read) return read(z, x, y, signal);
      return Promise.resolve(new Float32Array(SIDE * SIDE).fill(x + 3 * y));
    },
    (layer, data) => {
      writes++;
      layers.set(layer, data);
    },
    () => {
      wakes++;
    },
  );
  function frame(now: number, lon = 0, lat = 0, width = WIDTH, aspect = 1.6) {
    return relief.update(lon, lat, width, aspect, RADIUS, now);
  }
  async function settle(now: number, lon = 0, lat = 0, width = WIDTH, aspect = 1.6) {
    for (let i = 0; i < 20; i++) {
      const count = calls.length;
      const answered = wakes;
      const block = frame(now, lon, lat, width, aspect);
      await Promise.resolve();
      if (calls.length === count && wakes === answered) return block;
    }
    throw new Error('The loader did not settle');
  }
  return { frame, settle, relief, calls, layers, writes: () => writes, wakes: () => wakes };
}

describe('streamed relief', () => {
  test('a frame uses only arrived data, favours the coarse grid and fades new tiles to a final idle picture', async () => {
    const { frame, relief, calls, layers, writes, wakes } = fixture();
    const block = frame(0);
    expect(block.length).toBe(RELIEF_FLOATS);
    expect(calls.length).toBe(6);
    expect(2 ** (calls[0]?.[0] as number)).toBe(block[0]);
    expect(layers.size).toBe(0);
    expect(block.slice(12).every((entry) => entry < 0)).toBe(true);
    expect(relief.dirty(0)).toBe(false);
    await Promise.resolve();
    expect(wakes()).toBe(6);
    expect(relief.dirty(0)).toBe(true);
    expect(layers.size).toBe(0);
    const middle = (block[0] as number) / 2;
    expect(inspect(frame(10), 0, middle, middle)?.arrival).toBe(0);
    expect(inspect(frame(170), 0, middle, middle)?.arrival).toBeCloseTo(0.5);
    expect(relief.dirty(900)).toBe(true);
    expect(inspect(frame(900), 0, middle, middle)?.arrival).toBe(1);
    expect(relief.dirty(900)).toBe(false);
    const before = writes();
    frame(920);
    expect(writes()).toBe(before);
    relief.destroy();
  });

  test('the date line is one edge with the actual opposite survey in the gutter, including the corner', async () => {
    const { settle, frame, calls, layers } = fixture();
    await settle(0, Math.PI);
    const block = frame(400, -Math.PI);
    const total = calls.length;
    frame(410, Math.PI);
    expect(calls).toHaveLength(total);
    expect((block[0] as number) - (block[1] as number)).toBe(3);
    expect(new Set(calls.map(String)).size).toBe(total);
    for (let i = 0; i < 3; i++) {
      const n = block[4 * i] as number;
      const y = n / 2;
      const first = inspect(block, i, 0, y);
      const last = inspect(block, i, n - 1, y);
      expect((first?.missing as number) & 5).toBe(0);
      expect((last?.missing as number) & 6).toBe(0);
      const a = layers.get(first?.layer as number);
      const b = layers.get(last?.layer as number);
      expect(a?.length).toBe(RELIEF_SIZE ** 2);
      expect(a?.[RELIEF_SIZE]).toBe(3 * y + n - 1);
      expect(b?.[2 * RELIEF_SIZE - 1]).toBe(3 * y);
      expect(a?.[0]).toBe(3 * (y - 1) + n - 1);
      expect(a?.[1]).toBe(3 * (y - 1));
      expect(a?.[RELIEF_SIZE + 1]).toBe(3 * y);
    }
  });

  test('a sloping surface has identical gradients through all four gutters, including diagonal samples', async () => {
    const { settle, layers } = fixture(async (_z, x, y) => {
      const data = new Float32Array(SIDE * SIDE);
      const base = SIDE * (x + 2 * y);
      for (let i = 0; i < data.length; i++) data[i] = base + (i % SIDE) + 2 * Math.floor(i / SIDE);
      return data;
    });
    const block = await settle(0, 0, 0, WIDTH, 1);
    const half = (block[8] as number) / 2;
    const cell = inspect(block, 2, half, half);
    expect(cell?.missing).toBe(0);
    const pixels = layers.get(cell?.layer as number);
    const base = SIDE * 3 * half;
    for (const x of [0, 1, 128, 256, 257]) {
      for (const y of [0, 1, 128, 256, 257]) {
        expect(pixels?.[x + RELIEF_SIZE * y]).toBe(base + (x - 1) + 2 * (y - 1));
      }
    }
  });

  test('zoom levels overlap with matching weights, with a spare parent requested when pulling away', async () => {
    const { settle, frame, calls } = fixture();
    const boundary = (TAU * RADIUS * 2.25) / 2 ** 10;
    await settle(0, 0, 0, boundary * 0.999);
    const near = frame(500, 0, 0, boundary * 0.999).slice();
    const far = frame(510, 0, 0, boundary * 1.001);
    expect(near[0]).toBe(far[4]);
    expect(near[4]).toBe(far[8]);
    expect(near[7]).toBeCloseTo(far[11] as number, 4);
    expect(near[11]).toBeCloseTo(0, 4);
    expect(calls.some(([z]) => z === 7)).toBe(true);
    // An instant dive to an uncached range still sees a loaded parent under the cursor.
    const jump = frame(520, 0, 0, 350);
    expect(jump[8]).toBe(2 ** 13);
    const middle = (jump[0] as number) / 2;
    expect(inspect(jump, 0, middle, middle)?.arrival).toBe(1);
    const warming = await settle(535, 0, 0, 350);
    expect(inspect(warming, 0, middle, middle)?.arrival).toBe(1);
    expect(inspect(warming, 1, 2 ** 11, 2 ** 11)?.arrival).toBe(0);
    const warm = frame(900, 0, 0, 350);
    expect(warm[8]).toBe(2 ** 14);
    expect(inspect(warm, 0, 2 ** 11, 2 ** 11)?.arrival).toBe(1);
    expect(inspect(warm, 2, 2 ** 13, 2 ** 13)?.arrival).toBe(0);
  });

  test('an interrupted flight cancels obsolete reads, and stale responses never upload or wake a dead surface', async () => {
    const signals: AbortSignal[] = [];
    const { promise, resolve } = Promise.withResolvers<Float32Array>();
    const { frame, wakes, relief, writes } = fixture((_z, _x, _y, signal) => {
      signals.push(signal);
      return promise;
    });
    frame(0);
    frame(1, Math.PI / 2);
    expect(signals.filter((s) => s.aborted)).toHaveLength(6);
    relief.destroy();
    expect(signals.every((s) => s.aborted)).toBe(true);
    resolve(new Float32Array(SIDE ** 2));
    await Promise.resolve();
    frame(2);
    expect(relief.dirty(3)).toBe(false);
    expect(wakes()).toBe(0);
    expect(writes()).toBe(0);
    expect(signals).toHaveLength(12);
  });

  test('a missing tile stays on the parent, masks the uphill seam, and retries after a delay', async () => {
    let online = false;
    const { settle, frame, calls, layers } = fixture(async (z, x, y) => {
      if (!online && y === 2 ** (z - 1) && x === 2 ** (z - 1)) throw new Error('offline');
      return new Float32Array(SIDE ** 2).fill(x);
    });
    const block = await settle(0);
    const x = (block[8] as number) / 2;
    const edge = inspect(block, 2, x - 1, x);
    expect((edge?.missing as number) & 2).toBe(2);
    expect(layers.get(edge?.layer as number)?.[2 * RELIEF_SIZE - 1]).toBe(x - 1);
    expect(inspect(block, 2, x, x)).toBeUndefined();
    const count = calls.length;
    online = true;
    frame(1000);
    expect(calls).toHaveLength(count);
    const back = await settle(16_000);
    expect(inspect(back, 2, x, x)?.arrival).toBe(0);
    expect((inspect(back, 2, x - 1, x)?.missing as number) & 2).toBe(0);
    expect(layers.get(edge?.layer as number)?.[2 * RELIEF_SIZE - 1]).toBe(x);
  });

  test('a ten-metre view loads the finest survey and keeps it through closer zooms', async () => {
    const { settle, frame, calls, writes } = fixture();
    const first = await settle(0, 0, 0, 10);
    const middle = 2 ** 13;
    expect(first[8]).toBe(2 ** 14);
    expect(first[11]).toBe(1);
    expect(inspect(first, 2, middle, middle)?.arrival).toBe(0);
    const warm = frame(500, 0, 0, 10).slice();
    expect(inspect(warm, 2, middle, middle)?.arrival).toBe(1);
    const reads = calls.length;
    const uploads = writes();
    for (const width of [5, 1, 0.1]) {
      expect(frame(525, 0, 0, width)).toEqual(warm);
    }
    expect(calls).toHaveLength(reads);
    expect(writes()).toBe(uploads);
  });

  test('polar and globe-wide views never request invalid pages, and long pans reuse layers', async () => {
    const { frame, settle, calls, layers } = fixture();
    frame(0, 0, Math.PI / 2);
    frame(0, 0, 0, RADIUS);
    frame(0, 0, 0, WIDTH, 0);
    expect(calls).toHaveLength(0);
    for (let i = 0; i < 8; i++) {
      const block = await settle(500 * i, i, i === 0 ? 1.484 : 0.6, WIDTH, 0.6);
      const used = new Set<number>();
      for (const entry of block.slice(12)) {
        if (entry < 0) continue;
        const layer = Math.floor(entry) % RELIEF_LAYERS;
        expect(used.has(layer)).toBe(false);
        used.add(layer);
      }
    }
    expect(calls.length).toBeGreaterThan(RELIEF_LAYERS);
    expect(layers.size).toBe(RELIEF_LAYERS);
    expect(Math.max(...layers.keys())).toBe(RELIEF_LAYERS - 1);
    expect(calls.every(([z = 0, x = -1, y = -1]) => x >= 0 && x < 2 ** z && y >= 0 && y < 2 ** z)).toBe(true);
  });
});
