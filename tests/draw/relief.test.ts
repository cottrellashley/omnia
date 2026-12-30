import { assert, describe, expect, test } from 'vitest';
import {
  RELIEF_FLOATS,
  RELIEF_GUTTER,
  RELIEF_LAYERS,
  RELIEF_SIZE,
  type ReadRelief,
  Relief,
} from '../../engine/stages/surface/relief.ts';

const SIDE = 256;
const RADIUS = 6_400_000;
const TAU = 2 * Math.PI;
const WIDTH = 12_000;

function plane(x: number, y: number) {
  const data = new Float32Array(SIDE * SIDE);
  const base = SIDE * (x + 2 * y);
  for (let i = 0; i < data.length; i++) data[i] = base + (i % SIDE) + 2 * Math.floor(i / SIDE);
  return data;
}

function texel(x: number, y: number) {
  return x + RELIEF_GUTTER + (y + RELIEF_GUTTER) * RELIEF_SIZE;
}

// Read the uploaded layer as a bilinear sampler with clamped edges does.
// Tile coordinates measure from the edge. The first sample is half a texel in.
function heightAt(pixels: Float32Array, x: number, y: number) {
  const clamp = (n: number) => Math.max(0, Math.min(n + RELIEF_GUTTER - 0.5, RELIEF_SIZE - 1));
  const u = clamp(x);
  const v = clamp(y);
  const mix = (a: number, b: number, t: number) => a + (b - a) * (t - Math.floor(t));
  const row = (j: number) => {
    const at = j * RELIEF_SIZE;
    return mix(pixels[at + Math.floor(u)] as number, pixels[at + Math.ceil(u)] as number, u);
  };
  return mix(row(Math.floor(v)), row(Math.ceil(v)), v);
}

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
      expect(a?.[texel(0, 0)]).toBe(3 * y);
      for (const d of [1, 2]) {
        expect(a?.[texel(-d, 0)]).toBe(3 * y + n - 1);
        expect(b?.[texel(SIDE - 1 + d, 0)]).toBe(3 * y);
        expect(a?.[texel(-d, -d)]).toBe(3 * (y - 1) + n - 1);
        expect(a?.[texel(0, -d)]).toBe(3 * (y - 1));
      }
    }
  });

  test('each gutter and corner contains both rows of the neighbouring survey in order', async () => {
    const { settle, layers } = fixture(async (_z, x, y) => plane(x, y));
    const block = await settle(0, 0, 0, WIDTH, 1);
    const half = (block[8] as number) / 2;
    const cell = inspect(block, 2, half, half);
    expect(cell?.missing).toBe(0);
    const pixels = layers.get(cell?.layer as number);
    const base = SIDE * 3 * half;
    const positions = [-2, -1, 0, 127, SIDE - 1, SIDE, SIDE + 1];
    for (const x of positions) {
      for (const y of positions) expect(pixels?.[texel(x, y)]).toBe(base + x + 2 * y);
    }
  });

  test('a sloping surface keeps its gradient and zero curvature on both sides of a four-way join', async () => {
    const { settle, layers } = fixture(async (_z, x, y) => plane(x, y));
    const block = await settle(0, 0, 0, WIDTH, 1);
    const half = (block[8] as number) / 2;
    // local_relief samples both sides of the same pixel. A clamped outer tap
    // would change the slope and draw a false ridge on this plane.
    const step = 0.85;
    const positions = [-0.125, 0, 0.125, 127.25];
    for (const x of positions) {
      for (const y of positions) {
        const tx = Math.floor(x / SIDE);
        const ty = Math.floor(y / SIDE);
        const tile = inspect(block, 2, half + tx, half + ty);
        const pixels = layers.get(tile?.layer as number);
        assert.isDefined(pixels);
        const h = (dx: number, dy: number) => heightAt(pixels, x - tx * SIDE + dx, y - ty * SIDE + dy);
        expect(h(0, 0)).toBeCloseTo(3 * SIDE * half + x + 2 * y - 1.5, 7);
        expect((h(step, 0) - h(-step, 0)) / (2 * step)).toBeCloseTo(1, 7);
        expect((h(0, step) - h(0, -step)) / (2 * step)).toBeCloseTo(2, 7);
        expect(4 * h(0, 0) - h(step, 0) - h(-step, 0) - h(0, step) - h(0, -step)).toBeCloseTo(0, 7);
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
      return plane(x, y);
    });
    const block = await settle(0);
    const x = (block[8] as number) / 2;
    const edge = inspect(block, 2, x - 1, x);
    expect((edge?.missing as number) & 2).toBe(2);
    const above = inspect(block, 2, x, x - 1);
    const diagonal = inspect(block, 2, x - 1, x - 1);
    const base = 3 * SIDE * x;
    for (const d of [0, 1]) {
      expect(layers.get(edge?.layer as number)?.[texel(SIDE + d, 0)]).toBe(base - 1);
      expect(layers.get(above?.layer as number)?.[texel(0, SIDE + d)]).toBe(base - 2);
      // The tile to the south can still supply the last value on each missing row.
      const corner = layers.get(diagonal?.layer as number);
      for (const i of [0, 1]) expect(corner?.[texel(SIDE + i, SIDE + d)]).toBe(base - 1 + 2 * d);
    }
    expect(inspect(block, 2, x, x)).toBeUndefined();
    const count = calls.length;
    online = true;
    frame(1000);
    expect(calls).toHaveLength(count);
    const back = await settle(16_000);
    expect(inspect(back, 2, x, x)?.arrival).toBe(0);
    expect((inspect(back, 2, x - 1, x)?.missing as number) & 2).toBe(0);
    for (const d of [0, 1]) {
      expect(layers.get(edge?.layer as number)?.[texel(SIDE + d, 0)]).toBe(base + d);
      expect(layers.get(above?.layer as number)?.[texel(0, SIDE + d)]).toBe(base + 2 * d);
      const corner = layers.get(diagonal?.layer as number);
      for (const i of [0, 1]) expect(corner?.[texel(SIDE + i, SIDE + d)]).toBe(base + i + 2 * d);
    }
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

// Mirror the eye sample in local_relief. A tile alone cannot cover the pin at a join.
function coverage(block: Float32Array, lon: number, lat: number) {
  const u = 0.5 + lon / TAU;
  const v = 0.5 - Math.asinh(Math.tan(lat)) / TAU;
  let weight = 0,
    level = 0;
  for (let i = 0; i < 3; i++) {
    const n = block[4 * i] as number;
    const x = Math.fround(u * n - (block[4 * i + 1] as number));
    const y = Math.fround(v * n - (block[4 * i + 2] as number));
    const arrival = (a: number, b: number) => {
      const cell = block[12 + 48 * i + 8 * Math.floor(b) + Math.floor(a)] as number;
      return 2 * (cell - Math.floor(cell));
    };
    const at = (p: number, neighbour: number) => {
      const t = Math.min(1, (Math.abs(p - Math.round(p)) * SIDE) / (i === 0 ? 64 : 18));
      return neighbour + (1 - neighbour) * t * t * (3 - 2 * t);
    };
    const share = Math.min(
      arrival(x, y),
      at(x, arrival(x + (x % 1 > 0.5 ? 1 : -1), y)),
      at(y, arrival(x, y + (y % 1 > 0.5 ? 1 : -1))),
    );
    const contribution = share * (block[4 * i + 3] as number);
    weight += (1 - weight) * contribution;
    // As if each synthetic tile stored its own zoom level instead of a height.
    if (weight > 0) level += ((Math.log2(n) - level) * contribution) / weight;
  }
  return { weight, level };
}

test('a slow link keeps the same survey footprint through an outbound flight, reversal and a four-way join', async () => {
  for (const [lon, lat, delay] of [
    [(11.6604423523 * TAU) / 360, (47.0529319537 * TAU) / 360, 600],
    [(11.6604423523 * TAU) / 360, (47.0529319537 * TAU) / 360, 350],
    [Math.PI, 0, 600],
  ] as const) {
    const tile = new Float32Array(SIDE ** 2);
    let now = 0;
    const pending = new Set<{ at: number; resolve: () => void }>();
    const { settle, frame, relief, layers } = fixture((_z, _x, _y, signal) => {
      if (!now) return Promise.resolve(tile);
      return new Promise((resolve) => {
        const entry = { at: now + delay, resolve: () => resolve(tile) };
        pending.add(entry);
        signal.addEventListener('abort', () => pending.delete(entry));
      });
    });
    const near = 6000 * 1.6;
    await settle(0, lon, lat, near);
    now = 500;
    let last = coverage(frame(now, lon, lat, near), lon, lat).level;
    const flight = async (t: number) => {
      now += 1000 / 60;
      for (const read of pending)
        if (read.at <= now) {
          pending.delete(read);
          read.resolve();
        }
      await Promise.resolve();
      const block = frame(now, lon, lat, near * 25 ** t);
      const { weight, level } = coverage(block, lon, lat);
      expect(weight).toBeCloseTo(1, 5);
      const step = Math.abs(level - last);
      last = level;
      expect(pending.size).toBeLessThanOrEqual(6);
      return step;
    };
    let biggest = 0;
    for (let i = 1; i <= 60; i++) biggest = Math.max(biggest, await flight(i / 60));
    expect(biggest).toBeLessThan(0.3);
    for (let i = 1; i <= 30; i++) await flight(1 - i / 30);
    await flight(1);
    for (let i = 0; i < 360; i++) await flight(1);
    expect(relief.dirty(now)).toBe(false);
    expect(relief.waiting).toBe(false);
    expect(Math.max(...layers.keys())).toBeLessThan(RELIEF_LAYERS);
    relief.destroy();
  }
});

test('a stationary camera retries invalid reads on deadline and immediately on reconnect without spinning', async () => {
  let broken = true;
  const { relief, settle, frame, writes } = fixture(async (_z, x) => {
    if (!broken) return new Float32Array(SIDE ** 2);
    return x % 2 ? new Float32Array(7) : new Float32Array(SIDE ** 2).fill(NaN);
  });
  await settle(0);
  expect(writes()).toBe(0);
  expect(relief.degraded).toBe(true);
  expect(relief.dirty(1000)).toBe(false);
  expect(relief.dirty(2000)).toBe(true);
  await settle(2000);
  expect(relief.dirty(5000)).toBe(false);
  broken = false;
  relief.reconnect();
  expect(relief.dirty(5000)).toBe(true);
  await settle(5000);
  expect(coverage(frame(5400), 0, 0).weight).toBe(1);
  expect(relief.degraded).toBe(false);
  expect(relief.dirty(30000)).toBe(false);
});
