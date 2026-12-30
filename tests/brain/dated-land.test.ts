import { describe, expect, test } from 'vitest';
import { HEIGHTS, NUMBERS_IN_HEIGHTS } from '../../contract/heights.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { View } from '../../contract/view.ts';
import type { BallSeen } from '../../engine/brain/globe.ts';
import {
  heightsDrawn,
  heightsUnder,
  landsRead,
  pagesOfLand,
  pieceOf,
  surveyLasts,
} from '../../engine/brain/land.ts';
import { besideAt } from '../../engine/brain/land-dates.ts';
import { atRest } from '../../engine/brain/rounds.ts';
import type { Known } from '../../engine/plan/known.ts';
import { heightPages, LandNumbers } from '../../engine/plan/land.ts';
import type { ThingSeen } from '../../engine/plan/plan.ts';
import { WINDOW } from './views.ts';

// Two independent measurements of one site. Their page bases, heights and quantisation all differ.
const date = (day: number) => ({ day, nanoseconds: 0 });
const body = {
  id: 'world',
  inside: 'surveys',
  life: { start: { date: date(-50000) } },
  body: { phases: [{ radius: 6000000 }] },
} as unknown as Outside;
const ball = {
  outside: body,
  axes: [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  at: [0, 0, -6000],
  radius: 6000,
  metre: 1 / 1000,
  perspective: 0,
  wide: 1,
  gone: 1,
  pictured: 1,
} as BallSeen;
const direction = [1, 0, 0] as const;
const before = {
  header: { lowest: 20, step: 2 },
  most: 130,
  numbers: new Uint16Array(NUMBERS_IN_HEIGHTS).fill(130),
};
const after = {
  header: { lowest: -10, step: 0.5 },
  most: 30,
  numbers: new Uint16Array(NUMBERS_IN_HEIGHTS).fill(30),
};

function survey(id: string, from: number, to: number, across = 40000): Outside {
  return {
    id,
    parent: body.id,
    place: { ground: [0, 0] },
    maps: [],
    life: { start: { date: date(from) }, end: { date: date(to) } },
    ground: {
      name: 'ground',
      heading: 0,
      across,
      highest: 300,
      heights: { coarsest: 0, finest: 0, lowest: -5, highest: 300 },
    },
  } as unknown as Outside;
}

const ice = survey('ice', -40000, 0);
const lake = survey('lake', 0, 20000);
function held(available = [ice, lake], missing?: string) {
  return {
    release: { name: 'world' },
    outside: () => body,
    children: () => available.map((outside) => ({ outside })),
    tiles: (of: string, _name: string, tile: Tile) => [
      {
        layer: HEIGHTS,
        tile,
        halved: 0,
        end: date(of === 'ice' ? 0 : 20000),
        cuts: [{ from: date(of === 'ice' ? -40000 : 0), page: of, bytes: 20 }],
      },
    ],
    heights: (page: string) => (page === missing ? undefined : page === 'ice' ? before : after),
  } as unknown as Known;
}

function picture(day: number, days = 0, known = held()) {
  const instant = date(day);
  const rounds = { ...atRest(instant), by: [{ pace: { days, nanoseconds: 0 }, lasts: 0, counts: 1 }] };
  const piece = pieceOf(known, day < 0 ? ice : lake, rounds);
  if (!piece) throw new Error('No survey owns the terrain.');
  const on = { ...piece, ball };
  const view = { date: instant, width: 1000 } as View;
  const read = landsRead(known, view, WINDOW, [on]);
  const drawn = heightsDrawn(known, view, WINDOW, on);
  const under = heightsUnder(known, on, instant);
  const high = drawn?.over(direction);
  expect(under.over(direction)).toBeCloseTo(high as number, 9);
  expect(drawn?.read().pages.toSorted()).toEqual([...read.restsOn.pages].sort());
  expect(under.read().needs).toEqual(read.needs);
  return { on, high, read, ahead: pagesOfLand(known, view, WINDOW, [on]) };
}

describe('consecutive measurements of one terrain', () => {
  test('the full survey survives pause, fast playback and reverse at the exact boundary', () => {
    for (const pace of [0, -500000, 500000]) {
      const { high, on, read } = picture(0, pace);
      expect(high).toBeCloseTo(155, 9);
      expect(read.lands).toMatchObject([{ risen: 1, covered: 1 }]);
      expect(on.there).toBe(1);
      expect(surveyLasts(on, { ...ball, halves: [1, 1] })).toBe(Math.fround(20000 * 86400));
      expect(read.restsOn.pages).toHaveLength(2);
      expect(read.needs).toEqual([]);
    }
  });
  test('a series stays whole between blends and on approach to a smaller inset', () => {
    expect(picture(-20000, 500000).on).toMatchObject({ there: 1, continuous: true });
    expect(picture(-1, -500000, held([ice, survey('lake', 0, 20000, 13000)])).on.there).toBe(1);
    expect(picture(-1, -500000, held([ice])).on.there).toBeLessThan(0.01);
  });
  test('a daily step follows the same slope through the handoff and reaches both observations', () => {
    const at = (day: number) => picture(day).high as number;
    expect(at(-20000)).toBeCloseTo(300, 9);
    expect(at(-10000)).toBeCloseTo(300, 9);
    expect(at(10000)).toBeCloseTo(10, 9);
    expect(at(-1) - at(0)).toBeCloseTo(0.02175, 7);
    expect(at(0) - at(1)).toBeCloseTo(0.02175, 7);
  });
  test('a late page leaves the other measurement intact and is requested in the plan and ahead', () => {
    for (const missing of ['ice', 'lake']) {
      const { read, high, ahead } = picture(0, 0, held(undefined, missing));
      expect(high).toBeCloseTo(missing === 'ice' ? 10 : 300, 9);
      expect(read.needs).toEqual([{ heights: missing, bytes: 20 }]);
      expect(ahead).toContainEqual({ heights: missing, bytes: 20 });
    }
  });
  test('an empty drawing cache requests both surveys on either side of midnight', () => {
    for (const day of [-1, 0, 1]) {
      const { read } = picture(day);
      expect(new Set(heightPages(read.lands))).toEqual(new Set(['ice', 'lake']));
    }
  });
  test('the shader receives two slots, independent steps and the weighted base', () => {
    const { read } = picture(0);
    const numbers = new LandNumbers();
    const things = [{ thing: body.id, at: ball.at } as ThingSeen];
    numbers.take({ lands: read.lands, things }, { heights: (page) => (page === 'ice' ? 2 : 3) });
    const words = numbers.rows.written;
    const values = new Float32Array(words.buffer, words.byteOffset, words.length);
    expect(numbers.rows.count).toBeGreaterThan(0);
    expect([words[26], words[32]]).toEqual([3, 2]);
    expect(values[21]).toBeCloseTo((0.5 * ball.metre) / 2, 10);
    expect(values[33]).toBeCloseTo((2 * ball.metre) / 2, 10);
    expect(read.lands[0]?.tiles[0]?.radius).toBeCloseTo(ball.radius + ((40 - 5) * ball.metre) / 2, 9);
  });
  test('the cover at a fixed ground point keeps its identity when the clock switches owners', () => {
    const before = picture(-1).on.beside;
    const after = picture(0).on.beside;
    if (!before || !after) throw new Error('Both inventories must be available.');
    const outcomes = new Set<boolean>();
    for (const metres of [-4000, -2000, 0, 1000, 2000, 4000]) {
      const point = [6000000, 0, metres] as const;
      const later = besideAt(before, point, 6000000);
      expect(besideAt(after, point, 6000000)).toBe(!later);
      outcomes.add(later);
    }
    expect(outcomes.size).toBe(2);
  });

  test('an open-ended inset starts on the previous terrain and keeps only its own objects', () => {
    const smaller = survey('lake', 0, 20000, 13000);
    const inset = { ...smaller, life: { start: smaller.life.start } };
    const known = held([ice, inset]);
    const read = (day: number) => {
      const piece = pieceOf(known, inset, atRest(date(day)));
      if (!piece) throw new Error('Missing inset.');
      return { high: heightsUnder(known, piece, date(day)).over(direction), beside: piece.beside };
    };
    expect(read(0)).toMatchObject({ high: 300, beside: { share: 1, heightsOnly: true } });
    expect(read(1).high).toBeGreaterThan(299.99);
    expect(read(182).high).toBeGreaterThan(155);
    expect(read(183).high).toBeLessThan(155);
    expect(read(365)).toEqual({ high: 10, beside: undefined });
  });

  test('a smaller survey or gap cannot change the neighbourhood', () => {
    for (const next of [survey('lake', 0, 20000, 13000), survey('lake', 1, 20000)]) {
      const { on, high } = picture(-1, 0, held([ice, next]));
      expect(on.beside).toBeUndefined();
      expect(high).toBeCloseTo(300, 9);
    }
  });
});
