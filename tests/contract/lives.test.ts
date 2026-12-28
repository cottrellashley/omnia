import { describe, expect, test } from 'vitest';
import {
  asColumns,
  type LivesEntry,
  levelOfStay,
  livesEntry,
  middleOf,
  NEVER,
  NO_MODEL,
  OWN_BYTES,
  STAY_BYTES,
  STEPS_ACROSS,
  STEPS_ROUND,
  type Stay,
  type Stays,
  SURENESS,
  secondsBetween,
  staysIn,
} from '../../contract/lives.ts';
import { contentIn, layOut } from '../../contract/page-file.ts';
import { hashOf, type StaysHeader } from '../../contract/pages.ts';
import { read } from '../../contract/reading.ts';
import { pixelAt, TILE_PIXELS } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { type Notches, notchAt } from '../../contract/time/notches.ts';
import { randomWholes } from '../random.ts';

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
  models: [HASH],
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
      ...(whole(0, 1) > 0 && { model: whole(0, NO_MODEL - 1) }),
      sure: SURENESS[whole(0, SURENESS.length - 1)] as Stay['sure'],
      own: Uint8Array.from({ length: OWN_BYTES }, () => whole(0, 255)),
    };
  }).toSorted((a, b) => a.start - b.start);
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
    from: view.getFloat32(12, true),
    to: view.getFloat32(16, true),
    turn: word(5) & 0xffff,
    chance: word(5) >>> 16,
    own: new Uint8Array(table.slice(row * STAY_BYTES + 24, (row + 1) * STAY_BYTES)),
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
      const header = headerOf(dates, stays, shapes.length);
      const page = layOut(header, [], [asColumns(dates, stays), shapes]);
      const { value } = await contentIn(await hashOf(page), page);
      if (!value || !('stays' in value)) throw new Error('This is no page of stays.');
      expect(value.header).toEqual(header);
      expect(value.stays.dates).toEqual(dates);
      expect(value.stays.shapes).toEqual(shapes);
      for (const [row, stay] of stays.entries()) {
        const { start, end = NEVER, across, up, turn, model = NO_MODEL, sure, own } = stay;
        const { from, to, chance, ...read } = rowOf(value.stays, row);
        expect(read).toEqual({ start, end, across, up, turn, model, sure: SURENESS.indexOf(sure), own });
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

  test('tells the chip how long ago a stay began, to one part in some millions', () => {
    const dates = randomDates(500, { day: 700_000, nanoseconds: 5 });
    const stays = randomStays(300, dates.length);
    const read = through(dates, stays);
    const middle = middleOf(dates);
    for (const [row, { start, end }] of stays.entries()) {
      const { from, to } = rowOf(read, row);
      const began = secondsBetween(middle, dates[start] as ExactDate);
      expect(Math.abs(from - began)).toBeLessThanOrEqual(Math.abs(began) * 2 ** -24);
      if (end === undefined) expect(to).toBeGreaterThan(1e30);
      else expect(to).toBeGreaterThanOrEqual(from);
    }
  });

  test('gives a stay the same number by chance in every page that holds it, and two stays seldom the same', () => {
    const [early, late] = [randomDates(300, { day: 1, nanoseconds: 0 }), { day: 900_000, nanoseconds: 0 }];
    const stays = randomStays(300, early.length);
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
    // Of 300 numbers out of 65,536, about 0.7 pairs fall together by chance.
    expect(new Set(numbers).size).toBeGreaterThan(290);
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

test('what the directory says of a page of stays comes back as it was written', () => {
  const entry: LivesEntry = {
    page: HASH,
    bytes: 9_000,
    tile: TILE,
    dates: { from: { day: 5, nanoseconds: 0 }, to: { day: 500, nanoseconds: 7 } },
    largest: 41.5,
    longest: { days: 400, nanoseconds: 0 },
    models: [{ page: HASH, bytes: 3_000 }],
  };
  expect(read(livesEntry, JSON.parse(JSON.stringify(entry)))).toEqual({ value: entry });
  const { longest, ...endless } = entry;
  expect(read(livesEntry, JSON.parse(JSON.stringify(endless)))).toEqual({ value: endless });
});

test('a stay is kept under the finest third level whose tiles are 1,024 times as wide', () => {
  for (const radius of [1, 1_000, 6_000_000, 70_000_000]) {
    const side = (level: number) => pixelAt(radius, level) * TILE_PIXELS;
    for (let size = radius; size > radius / 1e8; size /= 1.7) {
      const level = levelOfStay(radius, size);
      expect(level % 3).toBe(0);
      if (level > 0) expect(side(level)).toBeGreaterThanOrEqual(1_024 * size);
      if (level < 30) expect(side(level + 3)).toBeLessThan(1_024 * size);
    }
  }
});
