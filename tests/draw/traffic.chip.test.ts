import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { type NameOfCrowd, numberOfCrowd, type SortOfCrowd, sortOfCrowd } from '../../kit/looks/crowds.ts';
import { numberOfFile } from '../../kit/templates/crowd/chip.ts';
import { someOfCrowdAt } from '../../kit/templates/crowd/packed.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { rowsOnPages } from '../cook/on-pages.ts';
import { type OnStretch, whoIsOn } from '../oracles/goers.ts';
import { changed, colourAt, type Picture, pixelsOn, placesIn, riseOf, TownFromAbove } from './from-above.ts';
import { startBrowser } from './kept.ts';

/*
 * The carts and the boats of a town in pictures that look straight down on them. Each is laid over one in which time runs
 * so fast that nobody goes there by himself. So all that differs in them is traffic, its shadows and its foam.
 */

const PATIENCE = 60_000;
/** A day in nanoseconds. */
const DAY = 86_400e9;

let browser: PinnedBrowser;
let town: TownFromAbove;
let pieces: readonly PieceOfWay[];
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await TownFromAbove.open(browser);
  pieces = await piecesOf(town);
}, PATIENCE);
afterAll(() => browser?.close());

/** A piece of the way of some sort, as a page tells it. */
interface PieceOfWay {
  readonly look: number;
  isThere(date: ExactDate): boolean;
  /** Its corners on the ground of the town. */
  readonly line: readonly Offset[];
  /** All who are on it at a date, on the ground of the town. */
  everybody(date: ExactDate): readonly OnItsWay[];
}

/** One on its way: where it is on the ground, and which way it goes, with a length of 1. */
interface OnItsWay {
  readonly at: Offset;
  readonly ahead: Offset;
}

async function piecesOf({ whole, laid: { middle, radius } }: TownFromAbove): Promise<readonly PieceOfWay[]> {
  return (await rowsOnPages(whole, middle, radius)).flatMap((row): PieceOfWay[] => {
    const { from, to, at, own, isCrowd, shape } = row;
    const some = isCrowd ? someOfCrowdAt(shape.bytes, shape.begins) : undefined;
    const look = own[0] as number;
    if (!some || !('files' in some)) return [];
    const [east, north] = row.ahead;
    /** A way told from the place of its stay, as one on the ground of the town. */
    const turned = ([right = 0, ahead = 0]: readonly number[]): Offset => {
      return [right * north + ahead * east, ahead * north - right * east];
    };
    const placed = (told: readonly number[]): Offset => {
      const [x, y] = turned(told);
      return [at[0] + x, at[1] + y];
    };
    const onTheWay = (one: OnStretch): OnItsWay => ({ at: placed(one.at), ahead: turned(one.faces) });
    const [size] = measuresOf(look);
    return [
      {
        look,
        isThere: (date) => compareDates(from, date) <= 0 && !(to && compareDates(to, date) <= 0),
        line: some.corners.map(({ at }) => placed(at)),
        everybody: ({ nanoseconds }) => {
          return some.files.flatMap((file, nth) => {
            const told = { ...file, file: numberOfFile(some.chance, nth, file.many) };
            return whoIsOn(some, told, { size, day: nanoseconds / DAY }).map(onTheWay);
          });
        },
      },
    ];
  });
}

function measuresOf(look: number): readonly [long: number, wide: number, high: number] {
  const { measures } = sortOfCrowd(look) as SortOfCrowd;
  if (measures === 'its own') throw new Error('Nothing that goes along a line has a size of its own.');
  return measures;
}

/** The pieces of the ways of a sort that are there at a date. */
function waysOf(name: NameOfCrowd, date: ExactDate): readonly PieceOfWay[] {
  return pieces.filter(({ look, isThere }) => look === numberOfCrowd(name) && isThere(date));
}

const everybody = (name: NameOfCrowd, date: ExactDate) => {
  return waysOf(name, date).flatMap((piece) => piece.everybody(date));
};

/** Where a place lies as somebody sees it who goes there: how far to the right, and how far ahead. */
function seenFrom({ at, ahead: [east, north] }: OnItsWay, [x, y]: Offset): Offset {
  const [right, up] = [x - at[0], y - at[1]];
  return [right * north - up * east, right * east + up * north];
}

/** Whether a place lies under somebody who is so wide and so long. */
function isUnder(one: OnItsWay, place: Offset, [wide, long]: Offset): boolean {
  const [right, ahead] = seenFrom(one, place);
  return Math.abs(right) < wide / 2 && Math.abs(ahead) < long / 2;
}

/** How far a place lies from a line with corners. */
function farFrom(line: readonly Offset[], [x, y]: Offset): number {
  const ways = line.slice(1).map(([toX, toY], at) => {
    const [fromX, fromY] = line[at] as Offset;
    const [east, north] = [toX - fromX, toY - fromY];
    const share = ((x - fromX) * east + (y - fromY) * north) / (east * east + north * north);
    const gone = Math.min(1, Math.max(0, share));
    return Math.hypot(x - fromX - gone * east, y - fromY - gone * north);
  });
  return Math.min(...ways);
}

/** The same picture while time runs so fast that nobody goes there by himself. Whatever stands there for years stays. */
function racing(plan: Plan): Plan {
  return { ...plan, stays: plan.stays.map((stays) => ({ ...stays, shortest: 3600 })) };
}

/** The same picture so many seconds later. The lamps of the sky stand still. */
function later(plan: Plan, seconds: number): Plan {
  return { ...plan, date: { ...plan.date, nanoseconds: plan.date.nanoseconds + seconds * 1e9 } };
}

/** The hour with the shortest shadows, 20 years after there were the first of a sort. */
function noonWith(name: NameOfCrowd, middle: Offset): ExactDate {
  const crowd = town.laid.ground.crowds.find(({ look }) => look === name);
  return town.noonOf((crowd?.life?.start.date.day ?? 0) + 20 * 365, middle);
}

describe('traffic', { timeout: PATIENCE }, () => {
  test('goes along the street with the clock, and throws its shadow beside it', async () => {
    const middle: Offset = [0, 0];
    const plan = town.planAt(middle, noonWith('car', middle));
    const empty = await town.pictureOf(racing(plan));
    const [x, y, z] = plan.lamps[0]?.at ?? [0, 0, 1];
    // Nobody is as wide and as long as a cart on every side, but this much of it all of them cover.
    const covered: Offset = [1.4, 4];
    const ways = waysOf('car', plan.date).map(({ line }) => line);
    // The street is 6 m wide. The ground beside it shows as low as the ball in this world, so shadows fall far off there.
    const street = placesIn(middle).filter((place) => ways.some((line) => farFrom(line, place) < 2.8));
    let [first, seen]: [Picture | undefined, number] = [undefined, 0];
    for (const seconds of [0, 2.5, 4000]) {
      const moment = later(plan, seconds);
      const shown = await town.pictureOf(moment);
      first ??= shown;
      const carts = everybody('car', moment.date);
      const differ = new Set(changed(shown, empty, middle).map(String));
      const under = carts.map((cart) => street.filter((place) => isUnder(cart, place, covered)));
      for (const places of under.filter(({ length }) => length > 0.98 * pixelsOn(covered[0] * covered[1]))) {
        expect(places.filter((place) => differ.has(String(place))).length).toBeGreaterThan(
          0.8 * places.length,
        );
        seen += 1;
      }
      const others = street.filter((place) => {
        // A shadow lies on the far side from the lamp, and the further off, the higher that is which throws it.
        const throwing = [0, 0.6, 1.2, 1.8, 2.4].map((up): Offset => {
          return [place[0] + (x / z) * up, place[1] + (y / z) * up];
        });
        return (
          differ.has(String(place)) &&
          !carts.some((one) => throwing.some((at) => isUnder(one, at, [2.6, 6.6])))
        );
      });
      expect(others.length).toBeLessThan(0.01 * street.length);
    }
    expect(seen).toBeGreaterThan(8);
    expect(await town.pictureOf(plan)).toEqual(first);
  });

  test('throws its light ahead by night, and none behind', async () => {
    const middle: Offset = [0, 0];
    const plan = town.planAt(middle, town.midnightOf(noonWith('car', middle).day, middle));
    expect(riseOf(plan)).toBeLessThan(-0.1);
    const ways = waysOf('car', plan.date).map(({ line }) => line);
    const street = placesIn(middle).filter((place) => ways.some((line) => farFrom(line, place) < 2.8));
    let [lit, unlit] = [0, 0];
    for (const seconds of [0, 2.5]) {
      const moment = later(plan, seconds);
      const [shown, empty] = [await town.pictureOf(moment), await town.pictureOf(racing(moment))];
      const carts = everybody('car', moment.date);
      const isClear = (place: Offset) => !carts.some((one) => isUnder(one, place, [2.6, 6.6]));
      /** How much lighter so many metres of the street are, before a cart or behind it, for those who are there. */
      const lighter = (from: number, to: number) => {
        return carts.flatMap((cart) => {
          const places = street.filter((place) => {
            const [right, ahead] = seenFrom(cart, place);
            const others = carts.filter((other) => other !== cart);
            const isTheirs = others.some((other) => {
              const [aside, before] = seenFrom(other, place);
              return before > 0 && before < 30 && Math.abs(aside) < 6;
            });
            return Math.abs(right) < 1 && ahead > from && ahead < to && isClear(place) && !isTheirs;
          });
          if (places.length < 0.5 * pixelsOn(2 * (to - from))) return [];
          const light = (picture: Picture) => {
            const all = places.flatMap((place) => colourAt(picture, place, middle));
            return all.reduce((sum, one) => sum + one, 0) / all.length;
          };
          return [light(shown) - light(empty)];
        });
      };
      const [ahead, behind] = [lighter(4, 10), lighter(-12, -4)];
      for (const more of ahead) expect(more).toBeGreaterThan(12);
      for (const more of behind) expect(Math.abs(more)).toBeLessThan(1);
      lit += ahead.length;
      unlit += behind.length;
    }
    expect(lit).toBeGreaterThan(1);
    expect(unlit).toBeGreaterThan(1);
  });

  test('leaves foam on the water where a boat has just been', async () => {
    const middle: Offset = [-150, -50];
    const plan = town.planAt(middle, noonWith('ferry', middle));
    const differ = changed(await town.pictureOf(plan), await town.pictureOf(racing(plan)), middle);
    const [ferry, ...more] = everybody('ferry', plan.date);
    if (!ferry || more.length > 0) throw new Error('One ferry goes round here.');
    const [long, wide] = measuresOf(numberOfCrowd('ferry') as number);
    const share = (places: readonly Offset[], isThere: (place: Offset) => boolean) => {
      return places.filter(isThere).length / placesIn(middle).filter(isThere).length;
    };
    expect(share(differ, (place) => isUnder(ferry, place, [0.6 * wide, 0.8 * long]))).toBeGreaterThan(0.95);
    // It goes 2 m a second, so by now its stern has left these places behind.
    for (const seconds of [long / 4 + 2, long / 4 + 4]) {
      const [before] = everybody('ferry', later(plan, -seconds).date);
      const isNear = ([x, y]: Offset) => Math.hypot(x - (before?.at[0] ?? 0), y - (before?.at[1] ?? 0)) < 2;
      expect(share(differ, isNear)).toBeGreaterThan(0.6);
    }
  });
});
