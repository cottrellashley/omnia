import { expect, test } from 'vitest';
import type { MapKey, MapLayer } from '../../contract/parts.ts';
import { NO_PLATE, type Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import {
  compareDates,
  type ExactDate,
  STEPS_A_NANOSECOND,
  type Stretch,
  spanBetween,
} from '../../contract/time/dates.ts';
import { WHOLE_WAY } from '../../cook/globe/growth.ts';
import { cutsOf } from '../../cook/map/cuts.ts';
import { endOf, type Kept, keysOf, levelsInTime } from '../../cook/map/keys.ts';
import { dateIn, inFinest, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';

const day = (day: number, nanoseconds = 0): ExactDate => ({ day, nanoseconds });
const between = (from: number, to: number): Stretch => ({ from: day(from), to: day(to) });

/** An outline that can be told from another by one number. */
const outline = (at: number): Outline => [0, 1, 2].map((corner): Pair => [corner * 10, at]);

const key = (date: ExactDate, ...outlines: Outline[]): MapKey => ({
  date: { date, doubt: { days: 0, nanoseconds: 0 } },
  shapes: outlines.map((outline) => ({ outline })),
});

const layer = (change: MapLayer['change'], ...keys: MapKey[]): MapLayer => {
  return { name: 'a layer', look: 'land', shown: 'always', change, keys };
};

test('a layer that grows gets keys at even steps of the way, and goes over from each to the next', () => {
  const growing = layer(
    'grows',
    key(day(0), outline(1)),
    key(day(100), outline(2)),
    key(day(110), outline(3)),
  );
  const keys = keysOf(growing, NO_PLATE, between(0, 200), [4, 1]);
  expect(keys.map(({ from, blends }) => [from.day, blends])).toEqual([
    [0, true],
    [25, true],
    [50, true],
    [75, true],
    [100, true],
    [110, false],
  ]);
  expect(keys.map(({ given }) => given)).toEqual([0, 0, 0, 0, 1, 2]);
  expect(keys[1]?.shows).toEqual({ from: [outline(1)], to: [outline(2)], gone: WHOLE_WAY / 4 });
  expect(keys.at(-1)?.shows).toEqual({ from: [outline(3)], gone: 0 });
});

test('a layer that blends keeps the keys of its recipe, and goes over from each to the next', () => {
  const [one, other, more] = [outline(1), outline(2), outline(3)];
  const blending = layer('blends', key(day(0), one), key(day(10), other, more), key(day(20)));
  const keys = keysOf(blending, NO_PLATE, between(0, 30), []);
  expect(keys).toEqual([
    { from: day(0), given: 0, shows: { from: [one], gone: 0 }, blends: true },
    { from: day(10), given: 1, shows: { from: [other, more], gone: 0 }, blends: true },
    { from: day(20), given: 2, shows: { from: [], gone: 0 }, blends: false },
  ]);
});

test('before its first key nothing of a layer is there, and it does not grow out of nothing', () => {
  const [first] = keysOf(layer('grows', key(day(10), outline(1))), NO_PLATE, between(0, 20), []);
  expect(first).toEqual({ from: day(0), given: -1, shows: { from: [], gone: 0 }, blends: false });
});

test('of a layer that jumps, only the keys that serve the map are kept', () => {
  const keys = [0, 10, 20, 30].map((date) => key(day(date), outline(date)));
  const kept = keysOf(layer('jumps', ...keys), NO_PLATE, between(12, 30), []);
  expect(kept.map(({ from, blends }) => [from.day, blends])).toEqual([
    [10, false],
    [20, false],
  ]);
  expect(endOf(kept, between(12, 30))).toEqual(day(30));
});

test('a key at which nothing changes is left out, unless something goes over from it or into it', () => {
  const [one, other] = [outline(1), outline(2)];
  const keys = [
    key(day(0), one),
    key(day(10), one),
    key(day(20), other),
    key(day(30), other),
    key(day(40), one),
  ];
  const kept = (change: MapLayer['change'], ...steps: number[]) => {
    return keysOf(layer(change, ...keys), NO_PLATE, between(0, 50), steps).map(({ from }) => from.day);
  };
  expect(kept('jumps')).toEqual([0, 20, 40]);
  // Without the key at 10, the way from the one to the other would begin at 0.
  expect(kept('grows', 1, 1, 1, 1)).toEqual([0, 10, 20, 30, 40]);
  expect(kept('blends')).toEqual([0, 10, 20, 30, 40]);
});

test('of a layer that blends, a key in the middle of a time without change is left out', () => {
  const shown = [1, 1, 1, 1, 2, 2, 2];
  const keys = shown.map((at, place) => key(day(place * 10), outline(at)));
  const kept = keysOf(layer('blends', ...keys), NO_PLATE, between(0, 90), []);
  expect(kept.map(({ from, blends }) => [from.day, blends])).toEqual([
    [0, true],
    [30, true],
    [40, false],
  ]);
});

test('a layer that is still growing when its map ends keeps the one key that it is on its way to', () => {
  const growing = layer('grows', key(day(0), outline(1)), key(day(100), outline(2)));
  const kept = keysOf(growing, NO_PLATE, between(30, 60), [4]);
  expect(kept.map(({ from, blends }) => [from.day, blends])).toEqual([
    [25, true],
    [50, true],
    [75, false],
  ]);
  // A page says up to when it serves, and that is after the last of its cuts.
  expect(endOf(kept, between(30, 60))).toEqual(day(75, 1));
});

test('two keys that are three nanoseconds apart have their steps between the nanoseconds', () => {
  const growing = layer('grows', key(day(5, 7), outline(1)), key(day(5, 10), outline(2)));
  const [before, ...keys] = keysOf(growing, NO_PLATE, between(5, 9), [10]);
  expect(before?.from).toEqual(day(5));
  expect(keys).toHaveLength(11);
  for (const [step, { from, shows }] of keys.entries()) {
    const after = inFinest(spanBetween(day(5, 7), from));
    expect(Number(after) / Number(STEPS_A_NANOSECOND)).toBeCloseTo((3 * step) / 10, 4);
    if (step < 10) expect(shows.gone).toBe(Math.round((WHOLE_WAY * step) / 10));
  }
});

test('two keys with three of the finest steps of time between them have no two steps on one date', () => {
  const finest = (steps: number): ExactDate => ({ ...day(5, 7), finer: String(steps).padStart(45, '0') });
  const growing = layer('grows', key(finest(1), outline(1)), key(finest(4), outline(2)));
  const keys = keysOf(growing, NO_PLATE, between(5, 9), [10]);
  expect(keys.map(({ from }) => from)).toEqual([day(5), finest(1), finest(2), finest(3), finest(4)]);
});

test('a step that is rounded to the nanosecond shows how far the way is by then', () => {
  const growing = layer('grows', key(day(0), outline(1)), key(day(0, 4_000_006), outline(2)));
  const keys = keysOf(growing, NO_PLATE, between(0, 1), [4]);
  // From a thousandth of a second on nothing is told that is finer. The even steps lie at 1,000,001.5 and 3,000,004.5.
  expect(keys.map(({ from }) => from.nanoseconds)).toEqual([0, 1_000_001, 2_000_003, 3_000_004, 4_000_006]);
  for (const { from, shows } of keys.slice(0, -1)) {
    expect(shows.gone).toBe(Math.round((WHOLE_WAY * from.nanoseconds) / 4_000_006));
  }
});

test('in a layer that moves each plate has only what it carries', () => {
  const shapes = [
    { outline: outline(1), plate: 'north' },
    { outline: outline(2), plate: 'south' },
    { outline: outline(3), plate: 'north' },
  ];
  const keys = keysOf(layer('moves', { shapes }), 'north', between(0, 9), []);
  expect(keys.map(({ from, shows }) => [from.day, shows.from])).toEqual([[0, [outline(1), outline(3)]]]);
});

test('levels in time let go first of the keys that are close together, and of the last one like any other', () => {
  const daysOf = (days: readonly number[], end: number) => {
    const keys = days.map((date) => ({ from: day(date), blends: true }));
    return levelsInTime(keys, day(end)).map((kept) => kept.map(({ at }) => days[at]));
  };
  expect(daysOf([0, 1, 2, 100, 200], 300)).toEqual([[0, 1, 2, 100, 200], [0, 100, 200], [0, 200], [0]]);
  // After the last key comes the end, and here that is near.
  expect(daysOf([0, 100, 200, 210], 220)).toEqual([[0, 100, 200, 210], [0, 100], [0]]);
});

test('each level in time keeps half of the keys before it, and the first', () => {
  const random = randomWholes(17n);
  for (let round = 0; round < 200; round += 1) {
    let time = 0n;
    const keys = Array.from({ length: random(1, 40) }, () => {
      time += BigInt(random(1, 1000)) ** BigInt(random(1, 6));
      return { from: dateIn(time), blends: random(0, 4) > 0 };
    });
    const levels = levelsInTime(keys, dateIn(time + 1n));
    expect(levels[0]).toEqual(keys.map(({ blends }, at) => ({ at, blends })));
    expect(levels.at(-1)).toHaveLength(1);
    for (const [at, level] of levels.slice(1).entries()) {
      const before = levels[at] as Kept[];
      expect(level).toHaveLength(Math.ceil(before.length / 2));
      expect(level[0]?.at).toBe(0);
      const places = before.map((kept) => kept.at);
      expect(level.every((kept) => places.includes(kept.at))).toBe(true);
      for (const [place, { at, blends }] of level.entries()) {
        // It goes over into the next one kept only where nothing between the two stands still.
        const between = keys.slice(at, level[place + 1]?.at ?? keys.length);
        expect(blends).toBe(between.every((key) => key.blends));
      }
    }
    expect(keys.every(({ from }, at) => at === 0 || compareDates(keys[at - 1]?.from ?? from, from) < 0)).toBe(
      true,
    );
    expect(inOne(keys.at(-1)?.from ?? day(0))).toBe(time);
  }
});

test('two keys of which the one goes over into the other spot by spot stay at every level in time', () => {
  const bySpot = { since: day(0) };
  const keys = [0, 10, 11, 12, 50, 51, 90].map((date) => ({
    from: day(date),
    blends: date === 12 || date === 50,
    ...(date === 50 && { bySpot }),
  }));
  const levels = levelsInTime(keys, day(100)).map((kept) => kept.map(({ at }) => keys[at]?.from.day));
  expect(levels).toEqual([
    [0, 10, 11, 12, 50, 51, 90],
    [0, 12, 50, 51],
    [0, 50, 51],
  ]);
  const last = levelsInTime(keys, day(100)).at(-1) as Kept[];
  expect(last.map(({ blends }) => blends)).toEqual([false, true, false]);
  const shown = keys.map((_, at) => ({ page: `page ${at}`, bytes: at }));
  expect(cutsOf(keys, last, shown)).toEqual([
    { from: day(0), page: 'page 0', bytes: 0 },
    { from: day(50), blends: true, bySpot, page: 'page 4', bytes: 4 },
    { from: day(51), page: 'page 5', bytes: 5 },
  ]);
});

test('a cut is made only where a piece begins to look otherwise', () => {
  const keys = [0, 1, 2, 3, 4, 5].map((date) => ({ from: day(date) }));
  const [land, shore, sea] = [{ whole: true }, { page: 'a shore', bytes: 5 }, { nothing: true }] as const;
  const shown = [land, land, shore, shore, sea, sea];
  const holds = keys.map((_, at) => ({ at, blends: false }));
  expect(cutsOf(keys, holds, shown)).toEqual([
    { from: day(0), whole: true },
    { from: day(2), page: 'a shore', bytes: 5 },
    { from: day(4), nothing: true },
  ]);
  // Where it goes over into something else, it does so from the last key that still looks as before.
  const grows = holds.map(({ at }) => ({ at, blends: at < 5 }));
  expect(cutsOf(keys, grows, shown)).toEqual([
    { from: day(0), whole: true },
    { from: day(1), blends: true, whole: true },
    { from: day(2), page: 'a shore', bytes: 5 },
    { from: day(3), blends: true, page: 'a shore', bytes: 5 },
    { from: day(4), nothing: true },
  ]);
});
