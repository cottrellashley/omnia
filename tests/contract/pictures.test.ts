import { expect, test } from 'vitest';
import { contentIn, layOut, unpacked } from '../../contract/page-file.ts';
import { hashOf, type PictureHeader } from '../../contract/pages.ts';
import {
  ACROSS_COLOUR,
  ACROSS_GROUND,
  ALWAYS,
  asFolded,
  BYTES_IN_PICTURE,
  BYTES_IN_SMOOTH_TIMES,
  BYTES_IN_TIMES,
  changedBy,
  fromFolded,
  numberOfChange,
  numberOfSlope,
  type Picture,
  slopeOf,
  timesAsFolded,
} from '../../contract/pictures.ts';
import { contentPage } from '../../cook/page.ts';
import { randomWholes } from '../random.ts';

const HEADER: PictureHeader = {
  contract: 0,
  holds: 'picture',
  of: 'block:up/ball',
  part: 'from above',
  tile: { face: 0, level: 3, x: 5, y: 6 },
};

/** Four numbers for each pixel of a square, by its column from the left and its row from the top. */
function pixels(across: number, read: (column: number, row: number) => readonly number[]) {
  const all = Array.from({ length: across * across }, (_, at) => read(at % across, Math.floor(at / across)));
  return Uint8Array.from(all.flat());
}

/** Hills, a shore and a wood, as smooth as real ones are. */
function smooth(seed: bigint): Picture {
  const random = randomWholes(seed);
  const waves = Array.from({ length: 8 }, () => {
    return [random(-40, 41) / 400, random(-40, 41) / 400, random(0, 628) / 100] as const;
  });
  const wave = (which: number, column: number, row: number, high: number) => {
    const [right, down, start] = waves[which] as (typeof waves)[number];
    return 128 + high * Math.sin(right * column + down * row + start);
  };
  return {
    colour: pixels(ACROSS_COLOUR, (column, row) => [0, 1, 2, 3].map((at) => wave(at, column, row, 100))),
    ground: pixels(ACROSS_GROUND, (column, row) => [4, 5, 6, 7].map((at) => wave(at, column, row, 100))),
  };
}

/** The mean of how far each number of a picture lies from the same number of another, and the furthest that any does. */
function apart(one: Uint8Array, other: Uint8Array) {
  let [sum, most] = [0, 0];
  for (const [at, number] of one.entries()) {
    const far = Math.abs(number - (other[at] as number));
    [sum, most] = [sum + far, Math.max(most, far)];
  }
  return { mean: sum / one.length, most };
}

function readBack(picture: Picture): Picture {
  const { value, fault } = fromFolded(asFolded(picture));
  if (value) return value;
  throw new Error(fault);
}

test('a picture is read nearly as it was written', () => {
  for (const seed of [81n, 82n, 83n]) {
    const [picture, read] = [smooth(seed), readBack(smooth(seed))];
    for (const what of ['colour', 'ground'] as const) {
      const { mean, most } = apart(picture[what], read[what]);
      expect(mean).toBeLessThan(2);
      // The largest step that any plane is written in.
      expect(most).toBeLessThanOrEqual(16);
    }
  }
});

test('ground that is the same everywhere is read just as it was written, and packs to nearly nothing', async () => {
  const even: Picture = {
    colour: pixels(ACROSS_COLOUR, () => [90, 110, 70, 255]),
    ground: pixels(ACROSS_GROUND, () => [128, 128, 255, 255]),
  };
  const { mean, most } = apart(even.colour, readBack(even).colour);
  expect(most).toBeLessThanOrEqual(1);
  expect(mean).toBeLessThan(0.6);
  expect(apart(even.ground, readBack(even).ground).most).toBeLessThanOrEqual(1);
  const { file } = await contentPage(HEADER, [], [asFolded(even)]);
  expect(file.length).toBeLessThan(1500);
});

test('any numbers at all are read without running over at either end', () => {
  const random = randomWholes(84n);
  const wild: Picture = {
    colour: pixels(ACROSS_COLOUR, () => [0, 1, 2, 3].map(() => 255 * random(0, 2))),
    ground: pixels(ACROSS_GROUND, () => [0, 1, 2, 3].map(() => 255 * random(0, 2))),
  };
  const read = readBack(wild);
  // Were a number to run over, black would come out as white. Nothing here may lie further off than halfway.
  expect(apart(wild.colour, read.colour).most).toBeLessThan(128);
  expect(apart(wild.ground, read.ground).most).toBeLessThan(128);
});

test('a page with a picture comes back as it was written', async () => {
  const picture = smooth(85n);
  const { name, file } = await contentPage(HEADER, [], [asFolded(picture)]);
  const { value: page } = await unpacked(file);
  const { value: content } = await contentIn(name, page as Uint8Array<ArrayBuffer>);
  expect(content).toEqual({ header: HEADER, picture: readBack(picture) });
});

/** What of a ground changes with the date, as smooth as it really is. */
function dated(seed: bigint): Uint8Array<ArrayBuffer> {
  return smooth(seed).ground;
}

test('what changes with the date is read nearly as it was written, beside the picture', () => {
  for (const seed of [86n, 87n]) {
    const [picture, times] = [smooth(seed), dated(seed + 10n)];
    const { value: read } = fromFolded(together([asFolded(picture), timesAsFolded(times)]));
    expect({ ...read, times: undefined }).toEqual({ ...readBack(picture), times: undefined });
    const { mean, most } = apart(times, read?.times as Uint8Array);
    expect(mean).toBeLessThan(3);
    // The largest step that any plane is written in.
    expect(most).toBeLessThanOrEqual(24);
  }
});

test('what changes with the date and has no sharp edge takes far fewer bytes, and is read as well', async () => {
  const picture = smooth(89n);
  // Snow that thins out over a plain, and the light of a town that fades into the land.
  const plain = pixels(ACROSS_GROUND, (column, row) => {
    return [90 + column / 4, 128, 150 + 40 * Math.exp(-((column - 60) ** 2 + (row - 70) ** 2) / 3000), 0];
  });
  const [ground, short] = [asFolded(picture), timesAsFolded(plain)];
  expect(short.length).toBe(BYTES_IN_SMOOTH_TIMES);
  const { value: read } = fromFolded(together([ground, short]));
  const { mean, most } = apart(plain, read?.times as Uint8Array);
  expect(mean).toBeLessThan(1);
  expect(most).toBeLessThanOrEqual(6);
  const [without, beside] = [
    await contentPage(HEADER, [], [ground]),
    await contentPage(HEADER, [], [ground, short]),
  ];
  expect(beside.file.length).toBeLessThan(without.file.length + 250);
  // One sharp edge, and all of it is written.
  const edge = plain.slice();
  for (let at = 0; at < edge.length / 2; at += 4) edge[at] = 0;
  expect(timesAsFolded(edge).length).toBe(BYTES_IN_TIMES);
});

test('a page with what changes with the date comes back as it was written, and one without tells nothing of it', async () => {
  const [picture, times] = [smooth(88n), dated(98n)];
  const parts = [asFolded(picture), timesAsFolded(times)];
  const { name, file } = await contentPage(HEADER, [], parts);
  const { value: page } = await unpacked(file);
  const { value: content } = await contentIn(name, page as Uint8Array<ArrayBuffer>);
  expect(content).toEqual({ header: HEADER, picture: fromFolded(together(parts)).value });
  expect(readBack(picture).times).toBeUndefined();
});

/** Some bytes, one behind the other. */
function together(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(parts.flatMap((part) => [...part]));
}

test('a page that holds more or less than a picture is refused', async () => {
  const [short, both] = [BYTES_IN_PICTURE + BYTES_IN_SMOOTH_TIMES, BYTES_IN_PICTURE + BYTES_IN_TIMES];
  for (const length of [0, ...[BYTES_IN_PICTURE, short, both].flatMap((right) => [right - 1, right + 1])]) {
    const page = layOut(HEADER, [], [new Uint8Array(length)]);
    const { value, fault } = await contentIn(await hashOf(page), page);
    expect(value).toBeUndefined();
    expect(fault).toContain('picture');
  }
});

test('a slope is told finely where it is small, and level ground is told exactly', () => {
  expect(slopeOf(numberOfSlope(0))).toBe(0);
  for (const slope of [0.001, 0.01, 0.1, 0.5, 1]) {
    for (const way of [slope, -slope]) {
      // Half a step of the root is 1/254, and a slope is the square of that root.
      expect(Math.abs(slopeOf(numberOfSlope(way)) - way)).toBeLessThan(Math.sqrt(slope) / 100);
      expect(Math.sign(slopeOf(numberOfSlope(way)))).toBe(Math.sign(way));
    }
  }
  expect(numberOfSlope(5)).toBe(numberOfSlope(1));
  expect(numberOfSlope(-5)).toBe(1);
});

test('a spot is half changed at its own date, whatever share of the time that is', () => {
  for (let at = 1; at < 1000; at += 1) {
    const gone = at / 1000;
    const number = numberOfChange(gone);
    expect(number).toBeGreaterThan(ALWAYS);
    expect(Number.isInteger(number)).toBe(true);
    // The first spots begin once the time does, and so they are half changed a little later.
    if (gone > 0.07) expect(Math.abs(changedBy(gone, number) - 0.5)).toBeLessThanOrEqual(1 / 16 + 1e-9);
    for (const [share, changed] of [
      [0, 0],
      [1, 1],
    ] as const) {
      expect(changedBy(share, number)).toBe(changed);
    }
  }
});

test('of twelve thousand years the first are told to 60 years, and the last hundred to nine and finer', () => {
  const years = 12_020;
  const apart = (from: number, to: number) => {
    const dates = Array.from({ length: to - from + 1 }, (_, at) => from + at);
    const numbers = dates.map((date) => numberOfChange((date + 10_000) / years));
    expect(numbers).toEqual(numbers.toSorted((one, other) => one - other));
    return (to - from) / (new Set(numbers).size - 1);
  };
  expect(apart(-9_500, -8_500)).toBeLessThan(65);
  expect(apart(-3_500, -2_500)).toBeLessThan(120);
  expect(apart(1_900, 1_940)).toBeLessThan(10);
  expect(apart(1_960, 2_010)).toBeLessThan(4);
  // What folding a picture makes of the last number is over with the time as well.
  expect(changedBy(1, 255)).toBe(1);
});
