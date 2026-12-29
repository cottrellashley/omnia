import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Chip } from '../../engine/gpu/chip.ts';
import { SkyMap } from '../../engine/shared/sky.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

/* How the map of the sky gets to the chip. The chip and the browser's own work with the file are made up. */

/** The file of `sky.webp`, in pixels. */
const FILE = { width: 4608, height: 2048 };
/** A browser hands over four bytes for each pixel. */
const BYTES_A_ROW = 4 * FILE.width;

let time = 0;
beforeEach(() => {
  time = 1000;
  vi.stubGlobal('GPUTextureUsage', { TEXTURE_BINDING: 1, COPY_DST: 2, COPY_SRC: 4, RENDER_ATTACHMENT: 8 });
  vi.stubGlobal('fetch', async () => new Response(new Blob(['a file'])));
  vi.stubGlobal('createImageBitmap', async () => ({ ...FILE, close: () => {} }));
  vi.stubGlobal('performance', { now: () => time });
});
afterEach(() => vi.unstubAllGlobals());

interface Rows {
  readonly from: number;
  readonly count: number;
}

function madeUp(isSoftware = false) {
  const rows: Rows[] = [];
  let laidOut = 0;
  const encoder = { copyTextureToTexture: () => {}, finish: () => ({}) };
  const device = {
    createTexture: () => ({ destroy: () => {} }),
    createCommandEncoder: () => encoder,
    queue: {
      copyExternalImageToTexture(
        { origin: [, from] }: { origin: [number, number] },
        to: { origin: [number, number] },
        [, count]: [number, number],
      ) {
        expect(to.origin).toEqual([0, from]);
        rows.push({ from, count });
      },
      submit: () => {
        laidOut += 1;
      },
    },
  };
  const sky = new SkyMap({ device, about: { isSoftware }, held: new Map() } as unknown as Chip);
  return { sky, rows, laidOut: () => laidOut };
}

/** Each row of the file, once and in order. */
function expectWholeFile(rows: readonly Rows[]): void {
  let next = 0;
  for (const { from, count } of rows) {
    expect(from).toBe(next);
    next += count;
  }
  expect(next).toBe(FILE.height);
}

test.for([
  { when: 'while the view moves', isMoving: true, most: 1, pictures: 60 },
  { when: 'while it rests', isMoving: false, most: 4, pictures: 12 },
])('$when it goes there row by row, and no picture hands over more than it may', async (given) => {
  const most = given.most * limits.trials.sending.sentMiB * 2 ** 20;
  const { sky, rows, laidOut } = madeUp();
  sky.want();
  expect(sky.hasMore).toBe(false);
  await vi.waitFor(() => expect(sky.hasMore).toBe(true));
  let pictures = 0;
  while (laidOut() === 0) {
    // As long as some of it is missing there are no clouds, and whoever draws is told to go on.
    expect(sky.hasMore).toBe(true);
    expect(sky.isWhole).toBe(false);
    expect(sky.next(given.isMoving)).toBe(0);
    pictures += 1;
    expect(rows).toHaveLength(pictures);
    expect((rows.at(-1)?.count ?? 0) * BYTES_A_ROW).toBeLessThanOrEqual(most);
    time += 8;
  }
  expectWholeFile(rows);
  expect(pictures).toBeLessThan(given.pictures);
  const shown = Array.from({ length: 100 }, () => {
    time += 8;
    return sky.next();
  });
  expect(shown.every((one, at) => one >= (shown[at - 1] ?? 0))).toBe(true);
  expect(shown.at(0)).toBeLessThan(0.02);
  expect(shown.at(-1)).toBe(1);
  expect([sky.hasMore, sky.isWhole, rows.length, laidOut()]).toEqual([false, true, pictures, 1]);
});

test('a software chip gets all of it with one picture', async () => {
  const { sky, rows, laidOut } = madeUp(true);
  sky.want();
  await vi.waitFor(() => expect(sky.hasMore).toBe(true));
  expect(sky.next(true)).toBe(0);
  expectWholeFile(rows);
  expect([rows.length, laidOut()]).toEqual([1, 1]);
});

test('whoever waits for all of it gets it at once', async () => {
  const { sky, rows, laidOut } = madeUp();
  await sky.whole();
  expectWholeFile(rows);
  expect([sky.hasMore, sky.isWhole, sky.next(), laidOut()]).toEqual([false, true, 1, 1]);
});
