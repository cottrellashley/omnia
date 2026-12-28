import { globSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import limits from '../../limits/limits.json' with { type: 'json' };
import { randomWholes } from '../random.ts';
import { type Difference, differenceBetween, howItDiffers, sideBySide } from './compare.ts';
import { REPOSITORY, readPicture } from './last.ts';
import type { Picture } from './pixels.ts';

/** Every last picture of every stack. What the comparison must catch is tried on the very pictures that it guards. */
const KEPT = globSync('tests/photographs/last/*/*.png', { cwd: REPOSITORY });

describe.for(KEPT)('%s', (path) => {
  const last = readPicture(path) as Picture;

  test('is the same as itself', () => {
    const again = changedIn(last, new Map());
    expect(differenceBetween(last, again)).toBeUndefined();
    expect(howItDiffers(last, again)).toBeUndefined();
  });

  test.for([
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const)('is not the same when it is shifted by %i across and %i down', ([right, down]) => {
    const difference = differenceBetween(last, shifted(last, right, down));
    expect(
      difference,
      'A view guards little where nobody could see that its picture has moved.',
    ).toBeDefined();
  });

  test('is not the same with one step more in 8 bits, over 1% of it or in one colour of one pixel', () => {
    const steps = limits.pictures.photograph.bySteps;
    const every100th = Array.from({ length: (last.across * last.down) / 100 }, (_, at) => 100 * at);
    for (const pixels of [every100th, every100th.slice(-1)]) {
      const now = changedIn(last, new Map(pixels.map((pixel) => [pixel, { part: 1, steps }])));
      expect(differenceBetween(last, now)).toMatchObject({ pixels: pixels.length, most: { steps } });
    }
  });
});

test('what differs is told exactly, for a thousand random pictures', () => {
  const any = randomWholes(7n);
  for (let turn = 0; turn < 1_000; turn += 1) {
    const [across, down] = [any(1, 30), any(1, 30)];
    const last = { across, down, pixels: Uint8Array.from({ length: 4 * across * down }, () => any(0, 256)) };
    const changes: Changes = new Map(
      Array.from({ length: any(0, 12) }, () => [
        any(0, across * down),
        { part: any(0, 4), steps: any(1, 129) },
      ]),
    );
    expect(differenceBetween(last, changedIn(last, changes))).toEqual(foundSlowly(across, changes));
  }
});

test('the words say where, by how much and in how many pixels', () => {
  const last = { across: 1_200, down: 10, pixels: new Uint8Array(4 * 1_200 * 10) };
  const change = (pixel: number, steps: number) => [pixel, { part: 2, steps }] as const;
  const now = changedIn(last, new Map([change(1_205, 1), change(3_607, 9), change(4_801, 9)]));
  expect(howItDiffers(last, now)).toBe(
    'It differs in 3 of its 12,000 pixels, by up to 9 steps in 8 bits. These lie in columns 1 to 7 and rows 1 to 4, ' +
      'counted from 0 at the top left. The largest difference is at column 7, row 3.',
  );
  expect(howItDiffers(last, { across: 10, down: 1_200, pixels: last.pixels })).toBe(
    'It is 10 x 1200 pixels, and its last picture is 1200 x 10.',
  );
});

test('the last picture and the new one stand side by side, with a mark on each pixel that differs', () => {
  const last = {
    across: 2,
    down: 2,
    pixels: Uint8Array.from({ length: 16 }, (_, at) => (at % 4 === 3 ? 255 : 90)),
  };
  const now = changedIn(
    last,
    new Map([
      [1, { part: 0, steps: 1 }],
      [2, { part: 1, steps: 2 }],
    ]),
  );
  const both = sideBySide(last, now);
  const third = both.across - 2;
  expect(cutOut(both, 0, last)).toEqual(last.pixels);
  expect(cutOut(both, third / 2, last)).toEqual(now.pixels);
  const [dim, blue, yellow] = [
    [33, 33, 33, 255],
    [70, 130, 255, 255],
    [255, 215, 0, 255],
  ];
  expect([...cutOut(both, third, last)]).toEqual([dim, blue, yellow, dim].flat());
});

test('two pictures of unlike size stand side by side too', () => {
  const [last, now] = [plain(3, 2, 10), plain(5, 4, 200)];
  const both = sideBySide(last, now);
  expect(both.down).toBe(4);
  expect(cutOut(both, 0, last)).toEqual(last.pixels);
  expect(cutOut(both, both.across - 5, now)).toEqual(now.pixels);
});

/** For a pixel, the one colour of it that is changed, and by how many steps. */
type Changes = ReadonlyMap<number, { readonly part: number; readonly steps: number }>;

/** A copy of a picture in which these pixels are changed, each up where there is room for it and down where not. */
function changedIn({ across, down, pixels }: Picture, changes: Changes): Picture {
  const copy = Uint8Array.from(pixels);
  for (const [pixel, { part, steps }] of changes) {
    const at = 4 * pixel + part;
    const was = copy[at] ?? 0;
    copy[at] = was + steps < 256 ? was + steps : was - steps;
  }
  return { across, down, pixels: copy };
}

/** The same answer as the comparison gives, worked out from the changes and not from the pictures. */
function foundSlowly(across: number, changes: Changes): Difference | undefined {
  if (changes.size === 0) return undefined;
  const all = [...changes].map(([pixel, { steps }]) => ({
    column: pixel % across,
    row: Math.floor(pixel / across),
    steps,
  }));
  const columns = all.map(({ column }) => column);
  const rows = all.map(({ row }) => row);
  const [most] = all.sort((a, b) => b.steps - a.steps || a.row - b.row || a.column - b.column);
  return {
    pixels: changes.size,
    columns: [Math.min(...columns), Math.max(...columns)],
    rows: [Math.min(...rows), Math.max(...rows)],
    most: most as Difference['most'],
  };
}

/** A picture that is moved by so many pixels. What comes in at an edge repeats the pixels that stood there. */
function shifted({ across, down, pixels }: Picture, right: number, below: number): Picture {
  const moved = new Uint8Array(pixels.length);
  for (let row = 0; row < down; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const from = within(row - below, down) * across + within(column - right, across);
      moved.set(pixels.subarray(4 * from, 4 * from + 4), 4 * (row * across + column));
    }
  }
  return { across, down, pixels: moved };
}

function within(at: number, length: number): number {
  return Math.min(Math.max(at, 0), length - 1);
}

/** What stands in a picture from a column on, in the size of another. */
function cutOut(picture: Picture, left: number, { across, down }: Picture): Uint8Array {
  const rows = Array.from({ length: down }, (_, row) => {
    const from = 4 * (row * picture.across + left);
    return [...picture.pixels.subarray(from, from + 4 * across)];
  });
  return Uint8Array.from(rows.flat());
}

function plain(across: number, down: number, part: number): Picture {
  return { across, down, pixels: new Uint8Array(4 * across * down).fill(part) };
}
