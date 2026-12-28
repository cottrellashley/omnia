import { describe, expect, test } from 'vitest';
import {
  asColumns,
  firstStepFrom,
  GONE,
  type LivesEntry,
  levelOfStay,
  livesEntry,
  middleOf,
  NEVER,
  NO_MODEL,
  OWN_BYTES,
  STAY_BYTES,
  STEPS_ACROSS,
  STEPS_HIGH,
  STEPS_KEPT,
  STEPS_ROUND,
  type Stay,
  type Stays,
  SURENESS,
  secondsBetween,
  staysIn,
  stepOfSize,
  sunkAt,
} from '../../contract/lives.ts';
import { contentIn, layOut } from '../../contract/page-file.ts';
import { hashOf, type StaysHeader } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { read } from '../../contract/reading.ts';
import { FINEST, pixelAt, TILE_PIXELS } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { type Notches, notchAt } from '../../contract/time/notches.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tilesSeen } from '../oracles/tiles.ts';
import { randomWholes } from '../random.ts';
import { above } from '../sights.ts';

const HASH = '0123456789abcdef'.repeat(2);
const TILE = { face: 2, level: 12, x: 100, y: 200 };

const whole = randomWholes(130n);

const headerOf = (dates: Notches, stays: readonly Stay[], shapes: number): StaysHeader => ({
  contract: 0,
  holds: 'stays',
  of: 'block:up/ball',
  plate: 'none',
  tile: TILE,
  entries: stays.length,
  dates: dates.length,
  first: dates[0]?.day ?? 0,
  base: -430,
  models: [HASH],
  wholes: stays.filter(({ whole }) => whole).length,
  shapes,
});

/** So many dates in order, some of them a nanosecond apart and some many years. */
function randomDates(many: number, first: ExactDate): ExactDate[] {
  const dates = [first];
  while (dates.length < many) {
    const further = 1n + BigInt(whole(0, 1_000_000)) ** BigInt(whole(0, 3));
    dates.push(addSpan(dates.at(-1) as ExactDate, spanOf(further)));
  }
  return dates;
}

function randomStays(many: number, dates: number): Stay[] {
  return Array.from({ length: many }, (): Stay => {
    const start = whole(0, dates - 2);
    return {
      start,
      ...(whole(0, 3) > 0 && { end: whole(start + 1, dates - 1) }),
      across: whole(0, STEPS_ACROSS - 1),
      up: whole(0, STEPS_ACROSS - 1),
      turn: whole(0, STEPS_ROUND - 1),
      height: whole(0, STEPS_HIGH - 1),
      size: whole(0, 255),
      ...(whole(0, 2) > 0 && { model: whole(0, NO_MODEL - 1) }),
      sure: SURENESS[whole(0, SURENESS.length - 1)] as Stay['sure'],
      own: Uint8Array.from({ length: OWN_BYTES }, () => whole(0, 255)),
    };
  });
}

/** What the table says of a stay, read as the chip reads it: four bytes at a time. */
function rowOf({ table }: Stays, row: number) {
  const view = new DataView(table.buffer, row * STAY_BYTES, STAY_BYTES);
  const word = (at: number) => view.getUint32(at * 4, true);
  return {
    start: word(0) & 0xffff,
    end: word(0) >>> 16,
    across: word(1) & 0xffffff,
    model: word(1) >>> 24,
    up: word(2) & 0xffffff,
    sure: word(2) >>> 24,
    started: view.getFloat32(12, true),
    lasts: view.getFloat32(16, true),
    turn: word(5) & 0xffff,
    size: (word(5) >>> 16) & 0xff,
    chance: word(5) >>> 24,
    height: word(6) & 0xffffff,
    own: new Uint8Array(table.slice((row + 1) * STAY_BYTES - OWN_BYTES, (row + 1) * STAY_BYTES)),
  };
}

function through(dates: Notches, stays: readonly Stay[], shapes = new Uint8Array()): Stays {
  const columns = asColumns(dates, stays);
  const written = new Uint8Array([...columns, ...shapes]);
  const { value, fault } = staysIn(headerOf(dates, stays, shapes.length), written);
  if (!value) throw new Error(fault);
  return value;
}

describe('a page of stays', () => {
  test('comes back from its file with every date, every stay and every shape', async () => {
    for (const first of [
      { day: 0, nanoseconds: 0 },
      { day: -5_035_000_000_000, nanoseconds: 86_399_999_999_999 },
      { day: 738_000, nanoseconds: 1 },
    ]) {
      const dates = randomDates(700, first);
      const stays = randomStays(400, dates.length);
      const shapes = Uint8Array.from({ length: 1_000 }, () => whole(0, 255));
      const things = [
        { row: 0, id: 'block:up/temple' },
        { row: 399, id: 'block:up/well' },
      ];
      const header = { ...headerOf(dates, stays, shapes.length), things };
      const page = layOut(header, [], [asColumns(dates, stays), shapes]);
      const { value } = await contentIn(await hashOf(page), page);
      if (!value || !('stays' in value)) throw new Error('This is no page of stays.');
      expect(value.header).toEqual(header);
      expect(value.stays.dates).toEqual(dates);
      expect(value.stays.shapes).toEqual(shapes);
      for (const [row, stay] of stays.entries()) {
        const { start, end = NEVER, across, up, turn, height, size, model = NO_MODEL, sure, own } = stay;
        const { started, lasts, chance, ...read } = rowOf(value.stays, row);
        const said = { start, end, across, up, turn, height, size, model, sure: SURENESS.indexOf(sure), own };
        expect(read).toEqual(said);
      }
    }
  });

  test('says of every stay whether it is there, at each of its dates, one tick before and one after', () => {
    const dates = randomDates(60, { day: 730_000, nanoseconds: 0 });
    const stays = randomStays(200, dates.length);
    const read = through(dates, stays);
    for (const at of dates.flatMap((date) => [-1n, 0n, 1n].map((tick) => addSpan(date, spanOf(tick))))) {
      const reached = notchAt(read.dates, at);
      for (const [row, { start, end }] of stays.entries()) {
        const there =
          compareDates(dates[start] as ExactDate, at) <= 0 &&
          (end === undefined || compareDates(at, dates[end] as ExactDate) < 0);
        const inTable = rowOf(read, row);
        expect(inTable.start <= reached && reached < inTable.end).toBe(there);
      }
    }
  });

  test('tells the chip when a stay began and how long it lasts, to one part in some millions', () => {
    const dates = randomDates(500, { day: 700_000, nanoseconds: 5 });
    const stays = randomStays(300, dates.length);
    const read = through(dates, stays);
    const middle = middleOf(dates);
    for (const [row, { start, end }] of stays.entries()) {
      const { started, lasts } = rowOf(read, row);
      const [from, to] = [dates[start] as ExactDate, end === undefined ? undefined : dates[end]];
      expect(started).toBe(Math.fround(secondsBetween(middle, from)));
      if (to) expect(lasts).toBe(Math.fround(secondsBetween(from, to)));
      else expect(lasts).toBeGreaterThan(1e30);
    }
  });

  test('gives a stay the same number by chance in every page that holds it, and each number as often', () => {
    const [early, late] = [randomDates(300, { day: 1, nanoseconds: 0 }), { day: 900_000, nanoseconds: 0 }];
    const stays = randomStays(512, early.length);
    const more = [...early, late];
    // The other page also holds what came before them all, so each notch has another number there.
    const shifted = [{ day: -9, nanoseconds: 3 }, ...more];
    const other = stays.map(({ start, end, ...stay }) => ({
      ...stay,
      start: start + 1,
      ...(end !== undefined && { end: end + 1 }),
    }));
    const [one, two] = [through(more, stays), through(shifted, other)];
    const numbers = stays.map((_, row) => rowOf(one, row).chance);
    expect(stays.map((_, row) => rowOf(two, row).chance)).toEqual(numbers);
    // Of 512 numbers, 64 fall into each eighth of them, and by chance some 8 more or fewer.
    for (let eighth = 0; eighth < 8; eighth += 1) {
      const inIt = numbers.filter((number) => Math.floor(number / 32) === eighth).length;
      expect(Math.abs(inIt - 64)).toBeLessThan(32);
    }
  });

  test('says of one of several stays that tell of one thing what goes by the whole of it, and nothing else of it', () => {
    const dates = randomDates(300, { day: 5, nanoseconds: 0 });
    const alone = randomStays(200, dates.length);
    const lasts = () => (whole(0, 2) > 0 ? spanOf(BigInt(whole(1, 1e9)) ** BigInt(whole(1, 3))) : undefined);
    const stays = alone.map((stay): Stay => {
      if (whole(0, 2) === 0) return stay;
      const all = lasts();
      return { ...stay, whole: { chance: whole(0, 256), ...(all && { lasts: all }) } };
    });
    const [one, two] = [through(dates, alone), through(dates, stays, Uint8Array.of(1, 2, 3))];
    expect(two.shapes).toEqual(Uint8Array.of(1, 2, 3));
    expect(stays.filter(({ whole }) => whole).length).toBeGreaterThan(50);
    for (const [row, { whole }] of stays.entries()) {
      const before = rowOf(one, row);
      if (!whole) expect(rowOf(two, row)).toEqual(before);
      else {
        const { chance, lasts } = whole;
        const { lasts: read, ...rest } = rowOf(two, row);
        expect({ ...rest, lasts: 0 }).toEqual({ ...before, chance, lasts: 0 });
        if (lasts) expect(read).toBe(Math.fround(lasts.days * 86_400 + lasts.nanoseconds / 1e9));
        else expect(read).toBeGreaterThan(1e30);
      }
    }
  });

  test('is refused in plain words where it was cut short', () => {
    const dates = randomDates(10, { day: 0, nanoseconds: 0 });
    const stays = randomStays(5, dates.length);
    const columns = asColumns(dates, stays);
    expect(staysIn(headerOf(dates, stays, 0), columns.subarray(1)).fault).toBe(
      `This page should hold ${columns.length} bytes of stays, and it holds ${columns.length - 1}.`,
    );
  });
});

test('what the directory says of a tile comes back as it was written', () => {
  const page: LivesEntry['pages'][number] = {
    page: HASH,
    bytes: 9_000,
    tile: TILE,
    heights: [-3, 41],
    dates: { from: { day: 5, nanoseconds: 0 }, to: { day: 500, nanoseconds: 7 } },
    largest: 41.5,
    reach: 43.25,
    longest: { days: 400, nanoseconds: 0 },
    models: [{ page: HASH, bytes: 3_000 }],
  };
  const { longest: _, ...endless } = page;
  const entry: LivesEntry = {
    pages: [page, endless],
    heights: [-3, 60],
    below: [true, false, false, true],
  };
  expect(read(livesEntry, JSON.parse(JSON.stringify(entry)))).toEqual({ value: entry });
});

test('a stay is kept under the finest tiles that are 256 times as wide, or a little wider', () => {
  for (const radius of [1, 1_000, 6_000_000, 70_000_000]) {
    const side = (level: number) => pixelAt(radius, level) * TILE_PIXELS;
    for (let size = radius; size > radius / 1e9; size /= 1.7) {
      const level = levelOfStay(radius, size);
      if (level > 0) expect(side(level)).toBeGreaterThanOrEqual(256 * size);
      if (level < FINEST) expect(side(level)).toBeLessThan(512 * size);
    }
  }
});

test('what is large enough by its step is large enough by its metres, and nothing misses it by more than a step', () => {
  for (let round = 0; round < 2_000; round += 1) {
    const [size, least] = [2 ** (whole(-150, 150) / 10), 2 ** (whole(-150, 150) / 10)];
    const isShown = stepOfSize(size) >= firstStepFrom(least);
    if (isShown) expect(size).toBeGreaterThanOrEqual(least);
    else expect(size).toBeLessThan(least * 2 ** (1 / 8) * 1.000001);
  }
  expect([stepOfSize(1e-9), firstStepFrom(1e-9)]).toEqual([0, 0]);
  expect(stepOfSize(1e9)).toBe(255);
  // Nothing is so large, so nothing is shown.
  expect(firstStepFrom(1e9)).toBe(256);
});

test('the same place gives the same number by chance, whichever tile the page lies under', () => {
  const dates = randomDates(40, { day: 5, nanoseconds: 0 });
  for (let round = 0; round < 200; round += 1) {
    const level = whole(4, FINEST);
    const tile = { face: whole(0, 5), level, x: whole(0, 2 ** level - 1), y: whole(0, 2 ** level - 1) };
    // One of the steps that a place is kept to.
    const [across, up] = [16 * whole(0, STEPS_KEPT - 1), 16 * whole(0, STEPS_KEPT - 1)];
    const [stay] = randomStays(1, dates.length) as [Stay];
    const chanceIn = (levels: number) => {
      const wide = 2 ** levels;
      const over = {
        ...tile,
        level: level - levels,
        x: Math.floor(tile.x / wide),
        y: Math.floor(tile.y / wide),
      };
      const moved = {
        ...stay,
        across: ((tile.x % wide) * STEPS_ACROSS + across) / wide,
        up: ((tile.y % wide) * STEPS_ACROSS + up) / wide,
      };
      const header = { ...headerOf(dates, [moved], 0), tile: over };
      return rowOf(staysIn(header, asColumns(dates, [moved])).value as Stays, 0).chance;
    };
    expect([1, 2, 3, 4].map(chanceIn)).toEqual(Array(4).fill(chanceIn(0)));
  }
});

test('a picture needs few pages of the directory for what stands on the ground, at every width', () => {
  const { widthPixels, heightPixels } = limits.line.directory;
  const share = () => whole(0, 1_000_001) / 1_000_000;
  const counts = Array.from({ length: 600 }, (_, at) => {
    // How wide the short side of the picture is, as a share of the radius: from a tenth down to a ten millionth.
    const width = 10 ** (-1 - 6 * share());
    const place: Pair = [360 * share() - 180, (180 / Math.PI) * Math.asin(2 * share() - 1)];
    const across = ((width / 2) * widthPixels) / heightPixels;
    // Six pixels of a picture that is 1,600 pixels high are the least that anything is drawn with.
    const level = levelOfStay(1, (width * 6) / 1_600);
    return tilesSeen(above(place, across, width / 2, at % 2 === 0 ? 45 : 0), level).length;
  });
  expect(Math.max(...counts)).toBeLessThanOrEqual(limits.line.directoryOfLives.atMostPages);
});

test('what stands in for others stays until they are out in full, and is gone soon after', () => {
  const size = 9;
  // Something comes out from the size that a picture begins with, and is out in full at twice that size.
  expect(sunkAt(size, 10 * size)).toBe(0);
  expect(sunkAt(size, size)).toBe(0);
  expect(sunkAt(size, size / 2)).toBe(0);
  expect(sunkAt(size, size / GONE)).toBe(1);
  expect(sunkAt(size, size / 1_000)).toBe(1);
  // On the way in it only ever sinks.
  const way = Array.from({ length: 100 }, (_, step) => sunkAt(size, size / (1 + step / 25)));
  expect(way).toEqual([...way].sort((a, b) => a - b));
});
