import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';
import type { Chip } from '../../engine/gpu/chip.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { bracket, heightsWithWeights, makeAtlas, type Raster } from '../../engine/stages/surface/atlas.ts';
import { makeElevation } from '../../engine/stages/surface/elevation.ts';

test('landscape ages meet each observation in either direction and taper at the ends', () => {
  const ages = { firstDay: 27, stepDays: -120, count: 109 };
  const at = (n: number) => bracket(ages, 27 - 120 * n);
  for (let i = 0; i < 109; i++) {
    expect(at(i)).toEqual({ lower: i, upper: Math.min(i + 1, 108), blend: 0, confidence: 1 });
    if (i === 108) continue;
    const middle = at(i + 0.25);
    expect(middle).toEqual({ lower: i, upper: i + 1, blend: 0.25, confidence: 1 });
    expect(at(i + 1 - 1 / 120).blend).toBeCloseTo(119 / 120, 10);
    expect(at(i + 1 / 120).blend).toBeCloseTo(1 / 120, 10);
    expect(at(i + 0.25)).toEqual(middle);
  }
  expect(at(-0.5).confidence).toBe(0.5);
  expect(at(108.5).confidence).toBe(0.5);
  expect(at(109).confidence).toBe(0);
  expect(at(1e7).confidence).toBe(0);
  expect(bracket({ ...ages, stepDays: 120 }, 57)).toEqual(at(0.25));
});

test('unknown neighbours contribute neither height nor support, while a zero contributes support', () => {
  expect(Array.from(heightsWithWeights(new Uint8Array([255, 254, 0, 15, 255])))).toEqual([
    0, 0, 254, 255, 0, 255, 15, 255, 0, 0,
  ]);
});

test('the distributed grids match the checked results of the two offline builders', () => {
  const check = (file: string, size: number, hash: string) => {
    const bytes = readFileSync(new URL(`../../apps/omnia/${file}`, import.meta.url));
    expect(bytes.length).toBe(size);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(hash);
    return bytes;
  };
  const whole = check(
    'world-relief.bin',
    2160 * 1080 * 2,
    '27b46d62599847d58405311a3dcf71312bd90c49df5c81b5d08df5e4097586bf',
  );
  const height = (x: number, y: number) => (whole.readUInt16LE(2 * (2160 * y + x)) - 32768) / 2;
  expect(height(0, 0)).toBeLessThan(0);
  expect(height(2159, 1079)).toBeGreaterThan(1500);
  expect(height(1600, 372)).toBeGreaterThan(4000);
  check(
    'relief-ages.bin',
    360 * 180 * 109,
    'de7bfba1554d860511e95816f38b824fa1a1f75c45cb18b764cbf81cffa6152a',
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function deviceForTests() {
  vi.stubGlobal('GPUBufferUsage', { COPY_DST: 8, UNIFORM: 64 });
  vi.stubGlobal('GPUTextureUsage', { TEXTURE_BINDING: 4, COPY_DST: 2 });
  const lost = Promise.withResolvers<void>();
  const send = vi.fn();
  const device = {
    lost: lost.promise,
    createBuffer: () => ({}),
    queue: { writeBuffer: () => {} },
    createTexture: () => ({ createView: () => ({}) }),
    createSampler: () => ({}),
  };
  const chip = { device, held: new Map(), sending: { send } } as unknown as Chip;
  return { chip, send, lose: lost.resolve };
}

function fixture(read: Raster['read']) {
  const { chip, send, lose } = deviceForTests();
  const map = { columns: 1, rows: 1, read };
  const atlas = makeAtlas(chip, map, { ...map, firstDay: 0, stepDays: -1, count: 2 });
  return { atlas, send, lose };
}

test('failed and truncated surveys recover while stationary, and reconnect bypasses the backoff', async () => {
  let now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  let calls = 0;
  const { atlas, send } = fixture(async () => {
    if (++calls === 1) throw Error('offline');
    return new Uint8Array(calls <= 4 ? 1 : 2);
  });
  const draw = () => atlas.take(now, -0.5, true);
  draw();
  await Promise.resolve();
  expect(atlas.degraded).toBe(true);
  expect(atlas.dirty).toBe(false);
  now = 2000;
  expect(atlas.dirty).toBe(true);
  draw();
  await Promise.resolve();
  expect(atlas.dirty).toBe(false);
  expect(send).not.toHaveBeenCalled();
  atlas.reconnect();
  expect(atlas.dirty).toBe(true);
  draw();
  await Promise.resolve();
  expect(atlas.degraded).toBe(false);
  expect(draw().slice(0, 2)).toEqual([0, 0]);
  now += 400;
  expect(draw()).toEqual([1, 1, 0.5, 0.5]);
  expect(send).toHaveBeenCalledTimes(3);
  expect(atlas.dirty).toBe(false);
});

test('leaving the dated view and losing the device abort reads and discard late results', async () => {
  const { promise, resolve } = Promise.withResolvers<Uint8Array>();
  const signals: AbortSignal[] = [];
  const { atlas, send, lose } = fixture((signal) => {
    signals.push(signal);
    return promise;
  });
  atlas.take(0, 0, true);
  atlas.take(5, 0, false);
  expect(signals.map((s) => s.aborted)).toEqual([false, true]);
  lose();
  await Promise.resolve();
  expect(signals.every((s) => s.aborted)).toBe(true);
  resolve(new Uint8Array(2));
  await Promise.resolve();
  atlas.reconnect();
  atlas.take(5000, 0, true);
  expect(signals).toHaveLength(2);
  expect(atlas.waiting || atlas.dirty || atlas.degraded).toBe(false);
  expect(send).not.toHaveBeenCalled();
});

test('the stationary renderer wakes on the browser online event, then idles after the final fade', async () => {
  const { chip, send, lose } = deviceForTests();
  const target = new EventTarget();
  const off = vi.fn(target.removeEventListener.bind(target));
  vi.stubGlobal('addEventListener', target.addEventListener.bind(target));
  vi.stubGlobal('removeEventListener', off);
  let now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  let online = false;
  const check = () => {
    if (!online) throw Error('offline');
  };
  const elevation = makeElevation(chip, {
    thing: 'ball',
    survey: {
      columns: 1,
      rows: 1,
      read: async () => {
        check();
        return new Uint8Array(2);
      },
    },
    read: async () => {
      check();
      return new Float32Array(256 ** 2);
    },
  });
  const plan = {
    date: { day: 0 },
    things: [{ thing: 'ball' }],
    window: { across: 100, down: 100 },
    width: 10000,
    globes: [
      {
        of: 'ball',
        picture: {},
        radius: 640,
        at: [-640, 0, 0],
        axes: [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ],
      },
    ],
  } as unknown as Plan;
  const draw = async () => {
    elevation.take(plan, false);
    await Promise.resolve();
  };
  await draw();
  for (let i = 0; i < 20 && elevation.hasMore; i++) await draw();
  expect(elevation.degraded).toBe(true);
  expect(elevation.waiting || elevation.hasMore).toBe(false);
  expect(send).not.toHaveBeenCalled();
  online = true;
  target.dispatchEvent(new Event('online'));
  expect(elevation.hasMore).toBe(true);
  for (let i = 0; i < 20 && elevation.hasMore; i++) {
    now += 100;
    await draw();
  }
  expect(send).toHaveBeenCalled();
  expect(elevation.degraded || elevation.waiting || elevation.hasMore).toBe(false);
  lose();
  await Promise.resolve();
  expect(off).toHaveBeenCalledWith('online', expect.any(Function));
});
