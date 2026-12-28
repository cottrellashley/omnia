import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Chip } from '../../engine/gpu/chip.ts';
import { makeBrickPool, makeBufferPool, makeTexturePool } from '../../engine/gpu/pools.ts';

/* What a pool hands on to the chip, and what it refuses. The chip is made up, and only writes down what it is given. */

beforeEach(() => {
  vi.stubGlobal('GPUBufferUsage', { STORAGE: 1, COPY_DST: 2 });
  vi.stubGlobal('GPUTextureUsage', { TEXTURE_BINDING: 1, COPY_DST: 2 });
});
afterEach(() => vi.unstubAllGlobals());

function madeUp() {
  const send = vi.fn();
  const device = { createBuffer: () => ({}), createTexture: () => ({}), queue: { writeBuffer: send } };
  return { chip: { device, held: new Map(), sending: { send } } as unknown as Chip, send };
}

const PICTURE = { width: 4, height: 2, format: 'r8unorm' } as const;
const POOLS = [
  {
    kind: 'buffers',
    make: (chip: Chip) => makeBufferPool(chip, 'mine', { slots: 8, bytes: 8, usage: 1 }),
  },
  { kind: 'pictures', make: (chip: Chip) => makeTexturePool(chip, 'mine', { slots: 8, ...PICTURE }) },
  {
    // Its one layer has room for nine, and the ninth is no slot.
    kind: 'pictures side by side',
    make: (chip: Chip) => makeTexturePool(chip, 'mine', { slots: 8, across: 3, ...PICTURE }),
  },
  {
    kind: 'bricks',
    make: (chip: Chip) => makeBrickPool(chip, 'mine', { pile: [2, 2, 2], side: 2, format: 'r8unorm' }),
  },
];

test.for(POOLS)('a pool of $kind takes a write to each slot that it has, and to no other', ({ make }) => {
  const { chip, send } = madeUp();
  const pool = make(chip);
  for (let slot = 0; slot < 8; slot += 1) pool.write(pool.slots.take() as number, new Uint8Array(8));
  expect(send).toHaveBeenCalledTimes(8);
  // A user who does not look gets no slot at all once every one is taken.
  for (const slot of [pool.slots.take() as number, -1, 8, 1.5, Number.NaN]) {
    expect(() => pool.write(slot, new Uint8Array(8))).toThrow(
      `"mine" has no slot ${slot}. Its 8 slots are counted from 0.`,
    );
  }
  expect(send).toHaveBeenCalledTimes(8);
});

describe('a slot of a buffer whose bytes fill no whole word', () => {
  test('is written with zeros behind them, because the browser takes whole words only', () => {
    const { chip, send } = madeUp();
    const pool = makeBufferPool(chip, 'corners', { slots: 2, bytes: 7, usage: 1 });
    // They lie in the middle of a longer stretch of memory, as a piece of a file does.
    const file = Uint8Array.from({ length: 12 }, (_, at) => at);
    pool.write(1, file.subarray(3, 10));
    pool.write(0, file.subarray(4, 8));
    expect(send.mock.calls.map(([, at, bytes]) => [at, [...bytes]])).toEqual([
      [256, [3, 4, 5, 6, 7, 8, 9, 0]],
      [0, [4, 5, 6, 7]],
    ]);
  });

  test('is read by a shader in whole words as well', () => {
    const pool = makeBufferPool(madeUp().chip, 'corners', { slots: 2, bytes: 6, usage: 1 });
    expect(pool.at(1)).toMatchObject({ offset: 256, size: 8 });
  });
});
