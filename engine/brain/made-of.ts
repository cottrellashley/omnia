import { type Change, goesOver } from '../../contract/change.ts';
import { cross, directionOf, dot } from '../../contract/directions.ts';
import { type OutlinesFrom, pageOfOutlinesAt } from '../../contract/outlines.ts';
import type { LayerOutside, Outside, Substance } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Carrier, Pair } from '../../contract/places.ts';
import { type Outline, timesRound } from '../../contract/shapes.ts';
import { NOTHING } from '../../contract/things.ts';
import type { Direction } from '../../contract/tiles.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';
import type { Known } from '../plan/known.ts';
import { ballAt } from './balls.ts';
import { isBeside } from './circles.ts';
import { carriedBy, carry } from './over.ts';
import { mapsOn } from './plate.ts';
import { lengthOf, plus, times, type Vector } from './vectors.ts';

/*
 * What a ball is made of at a place on it, by decision note D-0260. A piece of ground says so for each thing that stands or
 * lies on it. Everywhere else the maps of the ball do, and where they say nothing, the ball itself does.
 */

export interface MadeOf {
  /** It is left out while a page is missing that may say it, and where nobody says it. */
  readonly of?: Substance;
  /** The pages with outlines that were read for it, and those that are not held. */
  readonly read: readonly PageName[];
  readonly missing: readonly PageName[];
}

/** The place is given as it lies at the date. */
export function madeOfAt(
  known: Pick<Known, 'outlines'>,
  body: Outside,
  place: Pair,
  date: ExactDate,
): MadeOf {
  const wayAt = waysTo(body, place, date);
  const maps = mapsOn(body, date).flatMap(({ layers, ...map }) => {
    // A distant survey must not hold up entering matter here. Cull only where the bounds
    // rule out every carrier at its own rotation. Include a margin for rounding on the rim.
    const saying = layers.filter(
      ({ material, shown, carriers }) =>
        material !== undefined &&
        shown !== 'when asked' &&
        (!carriers.length ||
          carriers.some(({ plate, circle }) => !circle || !isBeside(circle, wayAt(plate), 1e-5))),
    );
    const page = saying.length > 0 ? pageOfOutlinesAt(map, date) : undefined;
    return page === undefined ? [] : [{ page, saying, outlines: known.outlines(page) }];
  });
  const read = maps.flatMap(({ page, outlines }) => (outlines ? [page] : []));
  const missing = maps.flatMap(({ page, outlines }) => (outlines ? [] : [page]));
  // A page that is missing may tell of a layer that lies over all the others.
  if (missing.length > 0) return { read, missing };
  const isUnder = ({ corners, plate, cap }: OutlineAt) => {
    const way = wayAt(plate);
    if (cap && dot(cap.middle, way) < cap.least - A_HAIR) return false;
    return timesRound(corners, way) !== 0;
  };
  for (const { saying, outlines = [] } of maps.toReversed()) {
    const top = saying.findLast(({ name, change }) => {
      const keys = outlines.find(({ layer }) => layer === name)?.keys ?? [];
      return outlinesAt(change, keys, date).some(isUnder);
    });
    if (top) return { of: substanceOf(top, date), read, missing };
  }
  const { material, state } = ballAt(body, date)?.phase ?? {};
  if (material === undefined || material === NOTHING) return { read, missing };
  return { of: { material, ...(state !== undefined && { state }) }, read, missing };
}

/** What a layer is made of at a date. */
export function substanceOf({ material = NOTHING, states = [] }: LayerOutside, date: ExactDate): Substance {
  const state = states.findLast(({ from }) => !from || compareDates(from, date) <= 0)?.state;
  return { material, ...(state !== undefined && { state }) };
}

/** An outline as the ways to its corners, along the axes of the ground as that lies when its plate has turned by 0. */
interface OutlineAt {
  readonly corners: readonly Direction[];
  readonly plate?: Carrier | undefined;
  /** A cap of the globe that all of it lies in: its middle, and the cosine of how far it reaches. */
  readonly cap?: Cap | undefined;
}

interface Cap {
  readonly middle: Vector;
  readonly least: number;
}

/** What a layer shows at a date. Where one key blends into the next, the nearer of the two counts. */
function outlinesAt(change: Change, keys: readonly OutlinesFrom[], date: ExactDate): readonly OutlineAt[] {
  const at = keys.findLastIndex(({ from }) => compareDates(from, date) <= 0);
  const [key, next] = [keys[at], keys[at + 1]];
  if (!key) return [];
  if (!next || !goesOver({ change })) return atKey(key);
  const share = shareGone(key.from, next.from, date);
  if (change === 'blends') return atKey(share < 1 / 2 ? key : next);
  const later = atKey(next);
  return atKey(key).map(({ corners, plate }, nth) => {
    const goal = later[nth]?.corners ?? corners;
    return { plate, corners: corners.map((corner, at) => between(corner, goal[at] ?? corner, share)) };
  });
}

/** The outlines of each key that was asked for. A key stays the same for as long as its page is held. */
const AT_KEYS = new WeakMap<OutlinesFrom, readonly OutlineAt[]>();

function atKey(key: OutlinesFrom): readonly OutlineAt[] {
  const known = AT_KEYS.get(key);
  if (known) return known;
  const made = key.shapes.map(({ outline, plate }): OutlineAt => {
    const corners = (outline as Outline).map(directionOf);
    return { corners, plate, cap: capRound(corners) };
  });
  AT_KEYS.set(key, made);
  return made;
}

/** A cap round some corners. One that is half of the globe or more leaves nothing out, so there is none then. */
function capRound(corners: readonly Direction[]): Cap | undefined {
  const sum = corners.reduce<Vector>(plus, [0, 0, 0]);
  const length = lengthOf(sum);
  if (length === 0) return undefined;
  const middle = times(1 / length, sum);
  const least = Math.min(...corners.map((corner) => dot(middle, corner)));
  return least > 0 ? { middle, least } : undefined;
}

/** What is lost by rounding is less than this. */
const A_HAIR = 1e-9;

/** Use the same rotation to exclude distant pages and to test the outlines that remain. */
function waysTo(body: Outside, place: Pair, date: ExactDate) {
  const ways = new Map<Carrier | undefined, Direction>();
  return (plate: Carrier | undefined) => {
    const way = ways.get(plate) ?? directionOf(carry(place, carriedBy(plate, body, date), 'back'));
    ways.set(plate, way);
    return way;
  };
}

/** So much of the shortest way from one place on a globe to another, gone at one speed. */
function between(from: Direction, to: Direction, share: number): Direction {
  const angle = Math.atan2(lengthOf(cross(from, to)), dot(from, to));
  const sine = Math.sin(angle);
  if (sine === 0) return from;
  return plus(times(Math.sin((1 - share) * angle) / sine, from), times(Math.sin(share * angle) / sine, to));
}
