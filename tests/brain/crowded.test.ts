import { describe, expect, test } from 'vitest';
import { dot } from '../../contract/directions.ts';
import {
  type LivesEntry,
  type LivesOutside,
  REACH,
  type StaysPage,
  sizeOfStep,
  stepOfSize,
} from '../../contract/lives.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { compassAt, offsetOf } from '../../contract/plane.ts';
import { directionIn, pixelAt, type Tile } from '../../contract/tiles.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { staysAsked } from '../../engine/brain/standing.ts';
import { risenAt } from '../../engine/brain/widths.ts';
import type { Known } from '../../engine/plan/known.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { MIDDLE, RADIUS, type Spot, TOWN_RELEASE } from '../cook/town.ts';
import { ballFrom, type Look } from './town.ts';
import { chances, WINDOW } from './views.ts';

/*
 * A city so dense that a picture of it may need ten times as many pages as it may have. It has no houses, for the brain
 * needs none: the directory says what is in each page. As with a real one, nearly every page holds something as large as
 * its level takes.
 */

const MOST = limits.line.stays.atMostPages;
const COMES_OUT = limits.pictures.standing.fromPixels / limits.pictures.size.highPixels;

/** The levels that it is kept at: things of 480 metres down to those of 15. A tile of each is cut into 256 pages. */
const [COARSEST, FINEST] = [7, 11];
const FINER = 4;
/** What is kept at this level has something else that stands in for it. That is larger, and lies on larger pages. */
const STOOD_FOR = 10;
/** It reaches so far from its middle to every side, in metres. */
const REACHES = 14_000;

const HEIGHTS = [0, 60] as const;
const COMPASS = compassAt(MIDDLE);
const DATE = { day: 700_000, nanoseconds: 0 };

const outside: LivesOutside = {
  plate: 'none',
  radius: RADIUS,
  heights: HEIGHTS,
  coarsest: COARSEST,
  finest: FINEST,
  pieces: { starts: [TOWN_RELEASE.start], together: [1] },
};
const BALL = { id: 'block:city/ball', names: [], frame: {}, rank: 0, maps: [], lives: [outside] };

/** How far a tile lies from the middle of the city, in metres, and how large it is. */
function lies(tile: Tile): { readonly at: Spot; readonly half: number } {
  const [east, north] = offsetOf(COMPASS, directionIn(tile, 0.5, 0.5), RADIUS);
  return { at: [east, north], half: (pixelAt(RADIUS, tile.level) * 256) / 2 };
}

/** The tiles of a level that the city stands on. */
function tilesOver(level: number): readonly Tile[] {
  let tiles: Tile[] = Array.from({ length: 6 }, (_, face) => ({ face, level: 0, x: 0, y: 0 }));
  while (tiles[0] && tiles[0].level < level) {
    tiles = tiles.flatMap(({ face, level, x, y }) => {
      const quarters = [0, 1, 2, 3].map((at) => {
        return { face, level: level + 1, x: 2 * x + (at % 2), y: 2 * y + Math.floor(at / 2) };
      });
      return quarters.filter((quarter) => {
        const { at, half } = lies(quarter);
        // The other side of the ball lies as far to the east and the north, and is no part of the city.
        const isThisSide = level < 2 || dot(directionIn(quarter, 0.5, 0.5), COMPASS.up) > 0;
        return isThisSide && Math.hypot(...at) < REACHES + 2 * half;
      });
    });
  }
  return tiles.filter((tile) => Math.hypot(...lies(tile).at) < REACHES);
}

/** A page, the level that all in it is kept at, and where it lies. */
interface PageOfCity extends ReturnType<typeof lies> {
  readonly kept: number;
  readonly page: StaysPage;
}

const lot = chances(77n);
const pages = Array.from({ length: FINEST - COARSEST + 1 }, (_, at) => COARSEST + at).flatMap((kept) => {
  return tilesOver(kept + FINER).map((tile, at) => pageOn(tile, kept, `${kept}-${at}`));
});

/** All of what stands in for others is there until the last of those are out. */
const standIns = tilesOver(COARSEST + FINER - 1).map((tile, at) => {
  const { page, ...other } = pageOn(tile, COARSEST, `in place ${at}`);
  return { ...other, page: { ...page, standsFor: pixelAt(RADIUS, STOOD_FOR) } };
});

/** The floor under all of it. It is so large that its page lies on a whole side of the ball. */
const FLOOR = 'the floor' as PageName;
pages.push(...pages.slice(0, 1).map(({ page }) => floorOn(page)));

function floorOn({ tile: { face }, ...page }: StaysPage): PageOfCity {
  const tile = { face, level: 0, x: 0, y: 0 };
  const floor = { ...page, page: FLOOR, tile, largest: 2 * REACHES, reach: 0 };
  return { kept: COARSEST, at: [0, 0], half: REACHES, page: floor };
}

function pageOn(tile: Tile, kept: number, name: string): PageOfCity {
  const largest = pixelAt(RADIUS, kept) * lot.between(0.9, 1);
  const page = name as PageName;
  const dates = { from: TOWN_RELEASE.start, to: TOWN_RELEASE.present };
  return {
    kept,
    ...lies(tile),
    page: { page, bytes: 1, tile, heights: HEIGHTS, dates, largest, reach: 0.8 * largest, models: [] },
  };
}

const entries = new Map<string, LivesEntry>();

/** What the directory says of a tile: all pages of its level or of a coarser one that lie in it or reach into it. */
function entryOf(tile: Tile): LivesEntry {
  const key = `${tile.level} ${tile.face} ${tile.x} ${tile.y}`;
  const own = lies(tile);
  const known = entries.get(key) ?? {
    pages: [...standIns, ...pages].flatMap(({ kept, page, ...other }) => {
      const near = 1.5 * (own.half + other.half) + REACH * page.reach;
      const isNear =
        Math.abs(own.at[0] - other.at[0]) < 2 * near && Math.abs(own.at[1] - other.at[1]) < 2 * near;
      return kept <= tile.level && isNear ? [page] : [];
    }),
    heights: HEIGHTS,
    below: [true, true, true, true],
  };
  entries.set(key, known);
  return known;
}

/** Every page is here, and was so all along. */
const known = {
  release: { ...TOWN_RELEASE, layers: [] },
  lives: (_: unknown, __: unknown, tile: Tile) => entryOf(tile),
  stays: () => ({}),
} as unknown as Known;

/** Somewhere over the city, in one of the ways that a picture shows a ground from close by. */
function randomLook(): Look {
  const width = 10 ** lot.between(Math.log10(2_000), Math.log10(12_000));
  return {
    spot: [lot.between(-4_000, 4_000), lot.between(-4_000, 4_000)],
    height: 30,
    width,
    heading: lot.between(0, 360),
    tilt: lot.isSo() ? 45 : 0,
    perspective: 0,
  };
}

const askedIn = (look: Look) => {
  const view = { width: look.width, date: DATE, pace: STILL } as View;
  return staysAsked(known, view, WINDOW, [ballFrom(BALL as unknown as Outside, look)]);
};

/** How far the largest thing of each page has come out of the ground, for all that have their middle in the picture. */
function outIn(look: Look): ReadonlyMap<PageName, number> {
  const asked = askedIn(look).flatMap(({ pages, risen }) => pages.map((page) => ({ ...page, risen })));
  const seenFrom = new Map(asked.map((page) => [page.page, page] as const));
  const out = new Map<PageName, number>();
  for (const { page, at } of pages) {
    if (!isIn(at, look)) continue;
    const { seenFrom: from, risen } = seenFrom.get(page.page) ?? {
      seenFrom: Number.POSITIVE_INFINITY,
      risen: 0,
    };
    // A page keeps sizes in steps, and the chip goes by those.
    const size = sizeOfStep(stepOfSize(page.largest));
    out.set(page.page, Math.min(1, Math.max(0, size / from - 1)) * risen);
  }
  return out;
}

/** Whether a spot on the ground lies in the picture, or no further out than a share of the way to its edge. */
function isIn([east, north]: Spot, { spot, width, heading, tilt }: Look, share = 1): boolean {
  const [sine, cosine] = [Math.sin((heading * Math.PI) / 180), Math.cos((heading * Math.PI) / 180)];
  const [aside, ahead] = [east - spot[0], north - spot[1]];
  const up = (aside * sine + ahead * cosine) * Math.cos((tilt * Math.PI) / 180);
  const right = aside * cosine - ahead * sine;
  return (
    Math.abs(right) < (WINDOW.across / WINDOW.down / 2) * width * share && Math.abs(up) < (width / 2) * share
  );
}

function between(one: Look, other: Look, gone: number): Look {
  const mixed = (from: number, to: number) => from + gone * (to - from);
  return {
    ...one,
    spot: [mixed(one.spot[0], other.spot[0]), mixed(one.spot[1], other.spot[1])],
    width: one.width * (other.width / one.width) ** gone,
    heading: mixed(one.heading, other.heading),
  };
}

/** The most by which the largest thing of any page is further out in one picture than in another, where both show it. */
function apart(one: ReadonlyMap<PageName, number>, other: ReadonlyMap<PageName, number>): number {
  return Math.max(0, ...[...one].map(([page, out]) => Math.abs(out - (other.get(page) ?? out))));
}

describe('where a picture needs more pages than it may have', { timeout: 60_000 }, () => {
  test('it asks for no more than it may, and leaves hardly any room empty', () => {
    let crowded = 0;
    for (let round = 0; round < 200; round += 1) {
      const look = randomLook();
      const many = askedIn(look).flatMap(({ pages }) => pages).length;
      expect(many, JSON.stringify(look)).toBeLessThanOrEqual(MOST);
      const least = COMES_OUT * look.width;
      const all = askedIn(look).flatMap(({ pages }) => pages.map(({ seenFrom }) => seenFrom));
      if (Math.max(...all) < least * (1 + 1e-9) || risenAt(look.width) === 0) continue;
      crowded += 1;
      expect(many, JSON.stringify(look)).toBeGreaterThan(MOST - 10);
    }
    expect(crowded).toBeGreaterThan(50);
  });

  test('something comes out no sooner than the zoom lets it, and up to twice as large at the edge as in the middle', () => {
    for (let round = 0; round < 200; round += 1) {
      const look = randomLook();
      for (const { pages } of askedIn(look)) {
        const sizes = pages.map(({ seenFrom }) => seenFrom).sort((a, b) => a - b);
        expect(sizes[0] ?? 1).toBeGreaterThanOrEqual(COMES_OUT * look.width * (1 - 1e-12));
        // The last ones lie in the outermost twentieth of the picture, where a page comes in.
        expect((sizes[Math.floor(sizes.length * 0.8)] ?? 1) / (sizes[0] ?? 1)).toBeLessThan(2.1);
      }
    }
  });

  test('nothing jumps out of the ground, however the view moves', () => {
    for (let round = 0; round < 40; round += 1) {
      let [from, to] = [randomLook(), randomLook()];
      to = {
        ...from,
        spot: to.spot,
        width: from.width * 2 ** lot.between(-1, 1),
        heading: from.heading + lot.between(-40, 40),
      };
      let [first, last] = [outIn(from), outIn(to)];
      const whole = [from, to];
      // Closer and closer round the place on the way where the most happens. A jump is there however short the way is.
      for (let step = 0; step < 34; step += 1) {
        const middle = between(from, to, 0.5);
        const there = outIn(middle);
        if (apart(first, there) > apart(there, last)) [to, last] = [middle, there];
        else [from, first] = [middle, there];
      }
      expect(apart(first, last), JSON.stringify(whole)).toBeLessThan(0.001);
    }
  });

  test('what stands in for others sinks only once those are out in full', () => {
    const met = { whole: 0, sinking: 0, gone: 0 };
    for (let round = 0; round < 40; round += 1) {
      const look = randomLook();
      let [narrow, wide] = [700, 5_000];
      // Closer and closer round the width at which it begins to sink.
      for (let step = 0; step < 12; step += 1) {
        const there = { ...look, width: Math.sqrt(narrow * wide) };
        const asked = new Map(askedIn(there).flatMap(({ pages }) => pages.map((page) => [page.page, page])));
        const sunk = standIns.flatMap(({ page }) => asked.get(page.page)?.sunk ?? []);
        const most = Math.max(...sunk, sunk.length === 0 ? 1 : 0);
        met[most === 0 ? 'whole' : most === 1 ? 'gone' : 'sinking'] += 1;
        if (most === 0) {
          wide = there.width;
          continue;
        }
        narrow = there.width;
        for (const { kept, page, at } of pages) {
          if (kept !== STOOD_FOR || !isIn(at, there, 0.9)) continue;
          const { seenFrom = Number.POSITIVE_INFINITY } = asked.get(page.page) ?? {};
          expect(pixelAt(RADIUS, STOOD_FOR) / seenFrom, JSON.stringify(there)).toBeGreaterThanOrEqual(2);
        }
      }
    }
    for (const many of Object.values(met)) expect(many).toBeGreaterThan(30);
  });

  test('the floor under all of it stays, wherever the view goes', () => {
    for (let round = 0; round < 60; round += 1) {
      const look = randomLook();
      if (risenAt(look.width) === 0) continue;
      const floor = askedIn(look).flatMap(({ pages }) => pages.filter(({ page }) => page === FLOOR));
      expect(floor.length, JSON.stringify(look)).toBe(1);
    }
  });

  test('its largest things are left out last', () => {
    for (let round = 0; round < 100; round += 1) {
      const look = randomLook();
      const asked = new Set(askedIn(look).flatMap(({ pages }) => pages.map(({ page }) => page)));
      const steps = pages
        .filter(({ page }) => asked.has(page.page))
        .map(({ page }) => stepOfSize(page.largest));
      const least = Math.min(...steps);
      const seen = pages.filter(({ page: { largest }, at: [east, north] }) => {
        const far = Math.hypot(east - look.spot[0], north - look.spot[1]);
        return stepOfSize(largest) > least + 8 && far < look.width / 4;
      });
      if (risenAt(look.width) > 0) expect(seen.filter(({ page }) => !asked.has(page.page)).length).toBe(0);
    }
  });
});
