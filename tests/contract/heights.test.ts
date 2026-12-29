import { expect, test } from 'vitest';
import {
  ACROSS_HEIGHTS,
  apartAt,
  asGuesses,
  fromGuesses,
  type HeightsOfTile,
  heightIn,
  heightNear,
  MOST_STEPS,
  NUMBERS_IN_HEIGHTS,
  SQUARES,
  stepUp,
} from '../../contract/heights.ts';
import { contentIn, layOut, unpacked } from '../../contract/page-file.ts';
import { type HeightsHeader, hashOf } from '../../contract/pages.ts';
import { pixelAt } from '../../contract/tiles.ts';
import { contentPage } from '../../cook/page.ts';
import { randomWholes } from '../random.ts';

const HEADER: HeightsHeader = {
  contract: 0,
  holds: 'heights',
  of: 'block:up/town',
  part: 'ground',
  tile: { face: 0, level: 13, x: 5000, y: 6000 },
  step: 0.075,
  lowest: -40,
};

/** The numbers of a page, each by its column from the left and its row from the top. */
function numbersBy(read: (column: number, row: number) => number): Uint16Array<ArrayBuffer> {
  return Uint16Array.from({ length: NUMBERS_IN_HEIGHTS }, (_, at) => {
    return read(at % ACROSS_HEIGHTS, Math.floor(at / ACROSS_HEIGHTS));
  });
}

test('whatever numbers are written, the same are read', () => {
  const random = randomWholes(71n);
  const any = numbersBy(() => random(0, MOST_STEPS + 1));
  const ends = numbersBy(() => random(0, 2) * MOST_STEPS);
  const rough = numbersBy((column, row) => 3 * column + 5 * row + random(0, 40));
  for (const numbers of [any, ends, rough]) expect(fromGuesses(asGuesses(numbers))).toEqual(numbers);
});

test('an even slope is written as zeros, but for its first row and its first column', () => {
  const written = asGuesses(numbersBy((column, row) => 3 * column + 5 * row));
  const inside = [...written.keys()].filter((at) => {
    const place = at % NUMBERS_IN_HEIGHTS;
    return place >= ACROSS_HEIGHTS && place % ACROSS_HEIGHTS > 0;
  });
  expect(inside.every((at) => written[at] === 0)).toBe(true);
  // The low bytes stand before the high ones. One step to the right is 3 more, which is written as 6.
  expect([...written.subarray(0, 4)]).toEqual([0, 6, 6, 6]);
  expect(written[ACROSS_HEIGHTS]).toBe(10);
  expect(written.subarray(NUMBERS_IN_HEIGHTS).every((byte) => byte === 0)).toBe(true);
});

test('a page of heights comes back as it was written', async () => {
  const random = randomWholes(72n);
  const numbers = numbersBy((column, row) => 200 + column * 7 - row + random(0, 9));
  const { name, file } = await contentPage(HEADER, [], [asGuesses(numbers)]);
  const { value: page } = await unpacked(file);
  const { value: content } = await contentIn(name, page as Uint8Array<ArrayBuffer>);
  expect(content).toEqual({ header: HEADER, numbers });
});

test('a page that holds more or fewer heights than there are is refused', async () => {
  for (const length of [0, 2 * NUMBERS_IN_HEIGHTS - 1, 2 * NUMBERS_IN_HEIGHTS + 2]) {
    const page = layOut(HEADER, [], [new Uint8Array(length)]);
    const { value, fault } = await contentIn(await hashOf(page), page);
    expect(value).toBeUndefined();
    expect(fault).toContain('heights');
  }
});

test('a height is read at each corner of a square as it stands there, and evenly on a slope between them', () => {
  const [step, lowest] = [0.25, -100];
  const random = randomWholes(73n);
  const rough: HeightsOfTile = { step, lowest, numbers: numbersBy(() => random(0, 5000)) };
  // On this slope a square to the right is 4 steps up, and a square toward the top 6 down.
  const slope: HeightsOfTile = { step, lowest, numbers: numbersBy((column, row) => 4 * column + 6 * row) };
  for (let round = 0; round < 40; round += 1) {
    const [column, row] = [random(0, SQUARES + 1), random(0, SQUARES + 1)];
    const number = rough.numbers[(row + 1) * ACROSS_HEIGHTS + column + 1] as number;
    expect(heightIn(rough, column / SQUARES, 1 - row / SQUARES)).toBeCloseTo((lowest + number) * step, 9);
    const [across, up] = [random(0, 1001) / 1000, random(0, 1001) / 1000];
    const steps = 4 * (across * SQUARES + 1) + 6 * ((1 - up) * SQUARES + 1);
    expect(heightIn(slope, across, up)).toBeCloseTo((lowest + steps) * step, 9);
  }
});

test('a height read out of the 16 numbers round it alone is the same, and beside the tile it is that of its edge', () => {
  const random = randomWholes(74n);
  const rough: HeightsOfTile = { step: 0.25, lowest: -100, numbers: numbersBy(() => random(0, 5000)) };
  const share = () => random(0, 10_001) / 10_000;
  for (let round = 0; round < 200; round += 1) {
    const [across, up] = [share(), share()];
    expect(heightNear(rough, across, up)).toBeCloseTo(heightIn(rough, across, up), 6);
  }
  for (const [across, up] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
    [0.5, 1],
  ] as const) {
    expect(heightNear(rough, across, up)).toBeCloseTo(heightIn(rough, across, up), 6);
  }
  expect(heightNear(rough, -0.2, 0.3)).toBe(heightNear(rough, 0, 0.3));
  expect(heightNear(rough, 0.7, 1.5)).toBe(heightNear(rough, 0.7, 1));
});

test('the finer the level, the closer the heights lie and the smaller their steps are', () => {
  for (const level of [0, 7, 13]) {
    expect(apartAt(1000, level)).toBeCloseTo(2 * pixelAt(1000, level), 12);
    expect(stepUp(1000, level)).toBeCloseTo(pixelAt(1000, level) / 64, 12);
  }
});
