import { describe, expect, test } from 'vitest';
import type { Bridge } from '../../contract/bridges.ts';
import type { Building } from '../../contract/buildings.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Life } from '../../contract/time/life.ts';
import {
  type Deck,
  deckOver,
  decksOn,
  liftedOnDecks,
  withoutDecks,
  yearsBesideDecks,
  yearsUnderDecks,
} from '../../cook/ground/decks.ts';
import { lengthOf } from '../../cook/ground/lines.ts';
import type { Lying } from '../../cook/ground/lying.ts';
import { randomWholes } from '../random.ts';

/* Where the decks of bridges run over a ground, and what else on that ground goes along them, and when. */

const at = (day: number) => ({ date: { day, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } });
const ALWAYS: Life = { start: at(0) };

/** The ground is level, and lies 5 m over the ball. */
const GROUND = 5;

/** A bridge toward the east, 400 m long, that is there from day 1,000 to day 2,000. A tower stands 100 m from either end. */
const BRIDGE: Bridge = {
  name: 'a bridge',
  along: [
    { at: [-200, 0], height: 6 },
    { at: [-100, 0], height: 20, tower: 60 },
    { at: [0, 0], height: 22 },
    { at: [100, 0], height: 20, tower: 60 },
    { at: [200, 0], height: 6 },
  ],
  bends: 'smoothly',
  width: 12,
  deep: 2,
  heldBy: ['cables'],
  standsOn: 'posts',
  apart: 25,
  towers: 'frames',
  look: 'asphalt',
  life: { start: at(1_000), end: at(2_000) },
};

function groundWith(...bridges: readonly Bridge[]): Lying {
  const only = { life: ALWAYS, heightAt: () => GROUND, ground: { bridges, detail: 1 } };
  return only as unknown as Lying;
}

const LYING = groundWith(BRIDGE);
const [DECK] = decksOn(LYING) as [Deck];
const BEFORE: Life = { start: at(0), end: at(1_000) };
const DURING: Life = { start: at(1_000), end: at(2_000) };
const AFTER: Life = { start: at(2_000) };

const highAt = (deck: Deck, x: number) => deckOver(deck, [x, 0])?.high as number;

describe('the deck of a bridge', () => {
  test('lies as high as the recipe says, and nowhere higher or lower than the places next to it', () => {
    for (const { at: place, height } of BRIDGE.along) expect(highAt(DECK, place[0])).toBeCloseTo(height, 9);
    for (let x = -200; x <= 200; x += 0.5) {
      const next = BRIDGE.along.findIndex(({ at }) => at[0] >= x);
      const [one, other] = [
        BRIDGE.along[Math.max(0, next - 1)],
        BRIDGE.along[next],
      ] as Bridge['along'][number][];
      const [low, high] = [one?.height, other?.height].sort((a, b) => Number(a) - Number(b)) as [
        number,
        number,
      ];
      expect(highAt(DECK, x)).toBeGreaterThanOrEqual(low - 1e-9);
      expect(highAt(DECK, x)).toBeLessThanOrEqual(high + 1e-9);
    }
  });

  test('bends up and down softly, or in its places alone where the recipe says so', () => {
    const { middle } = DECK;
    const slopes = middle.slice(1).map((to, which) => {
      const from = middle[which] as (typeof middle)[number];
      expect(to.along - from.along).toBeLessThanOrEqual(40);
      return (to.high - from.high) / (to.along - from.along);
    });
    for (const [which, slope] of slopes.slice(1).entries()) {
      expect(Math.abs(slope - (slopes[which] as number))).toBeLessThan(0.08);
    }
    const [sharp] = decksOn(groundWith({ ...BRIDGE, bends: 'sharply' })) as [Deck];
    expect(highAt(sharp, -150)).toBeCloseTo(13, 9);
    expect(highAt(sharp, 50)).toBeCloseTo(21, 9);
  });

  test('is over a place that is no further off its middle than its edge', () => {
    const over = deckOver(DECK, [-150, 6]);
    expect(over?.along).toBeCloseTo(50, 9);
    expect(over?.way[0]).toBeCloseTo(1, 9);
    expect(deckOver(DECK, [-150, -5.5])?.beside).toBeCloseTo(5.5, 9);
    expect(deckOver(DECK, [-150, 6.1])).toBeUndefined();
    expect(deckOver(DECK, [-150, 6.1], 0.5)).toBeDefined();
    expect(deckOver(DECK, [-207, 0])).toBeUndefined();
  });
});

describe('who goes along a bridge', () => {
  test('is on its deck while that is there, and on the ground before and after', () => {
    const found = liftedOnDecks(
      LYING,
      [
        [-300, 2],
        [300, 2],
      ],
      ALWAYS,
    );
    expect(found.map(({ life }) => life)).toEqual([BEFORE, DURING, AFTER]);
    const highs = (place: Offset) => found.map(({ lying }) => lying.heightAt(place));
    expect(highs([0, 2])).toEqual([GROUND, 22, GROUND]);
    expect(highs([-100, 2])).toEqual([GROUND, 20, GROUND]);
    expect(highs([-280, 2])).toEqual([GROUND, GROUND, GROUND]);
  });

  test('stays on the ground where the way only crosses the bridge, or lies beside it', () => {
    for (const line of [
      [
        [0, -80],
        [10, 80],
      ],
      [
        [-300, 20],
        [300, 20],
      ],
      [
        [-90, -200],
        [-30, 300],
      ],
    ] as const) {
      const [only, ...more] = liftedOnDecks(LYING, line, ALWAYS);
      expect(more).toEqual([]);
      expect(only?.life).toBe(ALWAYS);
      expect(only?.lying).toBe(LYING);
    }
  });

  test('needs no way on the ground there for so long, and nothing else goes from that', () => {
    const parts = withoutDecks(
      LYING,
      [
        [-300, 2],
        [300, 2],
      ],
      ALWAYS,
    );
    const on = (day: number) => {
      const left = parts.filter(({ life: { start, end } }) => {
        return start.date.day <= day && (!end || end.date.day > day);
      });
      return left.map(({ line }) => [line[0]?.[0], line.at(-1)?.[0]]);
    };
    expect(on(500).flat().sort()).toEqual([-300, -204, 204, 300, -204, 204].sort());
    expect(on(1_500)).toEqual([
      [-300, -204],
      [204, 300],
    ]);
    expect(on(2_500)).toEqual(on(500));
  });

  test('is found out by the same law for any straight way', () => {
    const random = randomWholes(5n);
    let along = 0;
    for (let turn = 0; turn < 2_000; turn += 1) {
      const place = (): Offset => [random(-300, 301), random(-40, 41)];
      const line = [place(), place()] as const;
      const long = lengthOf(line);
      if (long < 30) continue;
      const parts = withoutDecks(LYING, line, DURING);
      const left = parts.reduce((sum, part) => sum + lengthOf(part.line), 0);
      // How much of it lies on the deck, by looking at each of 2,000 places.
      const [[x, y], [toX, toY]] = line;
      const isAlong = Math.abs(toX - x) / long > 0.866;
      let on = 0;
      for (let step = 0; step < 2_000; step += 1) {
        const share = (step + 0.5) / 2_000;
        const [east, north] = [x + share * (toX - x), y + share * (toY - y)];
        const off = Math.hypot(Math.max(0, Math.abs(east) - 200), north);
        if (isAlong && off <= BRIDGE.width / 2 + 0.75) on += long / 2_000;
      }
      if (on > 0) along += 1;
      // It is cut where one of its pieces of 12 m or less ends.
      expect(Math.abs(long - left - on)).toBeLessThan(12.1);
    }
    expect(along).toBeGreaterThan(300);
  });
});

describe('what a map tells of a bridge besides', () => {
  const box = (west: number, south: number, east: number, north: number): Offset[] => [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ];

  test('its outline is not drawn on the ground while its deck is there', () => {
    expect(yearsBesideDecks(LYING, box(-195, -7, 195, 7), ALWAYS, 5)).toEqual([BEFORE, AFTER]);
    const beside = yearsBesideDecks(LYING, box(-40, 30, 40, 60), ALWAYS, 5);
    expect(beside).toHaveLength(1);
    expect(beside[0]).toBe(ALWAYS);
  });

  test('no house stands through its deck, and none in the place of a tower', () => {
    const house = (outline: Offset[], height: number) => ({ outline, height }) as unknown as Building;
    const years = (building: Building) => yearsUnderDecks(LYING, building, ALWAYS);
    // The deck lies 17 m over the ground there, and is 2 m deep.
    expect(years(house(box(-10, -4, 10, 4), 14))).toEqual([ALWAYS]);
    expect(years(house(box(-10, -4, 10, 4), 16))).toEqual([BEFORE, AFTER]);
    // A tower that the map tells as a house stands beside the deck, and is as high as the deck or higher.
    expect(years(house(box(96, 6, 104, 14), 50))).toEqual([BEFORE, AFTER]);
    expect(years(house(box(96, 6, 104, 14), 9))).toEqual([ALWAYS]);
    expect(years(house(box(26, 8, 34, 16), 50))).toEqual([ALWAYS]);
  });
});
