import type { ThingEntry } from '../../contract/directory.ts';
import { hasGround } from '../../contract/fit/ground.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { Known } from '../plan/known.ts';
import type { State } from '../plan/plan.ts';
import { type BallAt, ballAt, isGround } from './balls.ts';

/** Everything on the way to a thing, from the root of the tree to the thing itself, as it is held from outside. */
export type Way = readonly Outside[];

/** What a picture is about at a date. */
export interface Subject {
  readonly state: State;
  /** The way to the chosen thing, or to what stands in for it. */
  readonly way: Way;
}

/** The way to a thing, or nothing while a part of it is not held. */
export function wayTo(known: Known, id: Id): Way | undefined {
  const entry = known.thing(id);
  if (entry !== undefined && entry !== 'none') return entry.way;
  const way: Outside[] = [];
  for (let at: Id | undefined = id; at !== undefined; ) {
    const outside = known.outside(at);
    if (!outside) return undefined;
    way.unshift(outside);
    at = outside.parent;
  }
  return way;
}

/**
 * What a view is about at a date, by the rules of decision notes D-0040 and D-0044. What is chosen never changes with
 * the date. While it is not there, this says what stands in for it.
 */
export function subjectAt(known: Known, chosen: Id, date: ExactDate): Subject | undefined {
  const entry = known.thing(chosen);
  if (entry === 'none') return { state: 'not in the release', way: [] };
  if (entry) return subjectAmong(kinOf(entry), chosen, date);
  // Its own page has not come yet. The page of its parent is enough for as long as it is there.
  const way = wayTo(known, chosen);
  const thing = way?.at(-1);
  return way && thing && isThere(date, thing.life) ? { state: 'there', way } : undefined;
}

/** The ways to everything that the page of a thing speaks of. */
type Kin = (id: Id) => Way;

const KIN = new WeakMap<ThingEntry, Kin>();

function kinOf(entry: ThingEntry): Kin {
  const known = KIN.get(entry);
  if (known) return known;
  const things = new Map([...entry.standIns, ...entry.way].map((thing) => [thing.id, thing]));
  const ways = new Map<Id, Way>();
  const kin = (id: Id): Way => {
    const found = ways.get(id);
    if (found) return found;
    const thing = things.get(id);
    if (!thing) {
      const chosen = entry.way.at(-1)?.id;
      throw new Error(
        `The page of "${chosen}" does not hold "${id}", which can stand in for it. Cook it again.`,
      );
    }
    const way = thing.parent === undefined ? [thing] : [...kin(thing.parent), thing];
    ways.set(id, way);
    return way;
  };
  KIN.set(entry, kin);
  return kin;
}

function subjectAmong(kin: Kin, id: Id, date: ExactDate): Subject {
  const way = kin(id);
  const { life, becomes, parent } = lastOf(way);
  if (isThere(date, life)) return { state: 'there', way };
  const isEarly = compareDates(date, life.start.date) < 0;
  if (!isEarly && becomes !== undefined) {
    const { state, way } = subjectAmong(kin, becomes, date);
    return { state: state === 'there' ? 'became another' : state, way };
  }
  const state = isEarly ? 'not there yet' : 'gone';
  const origin = isEarly ? nearestOrigin(kin, id, date) : undefined;
  if (origin) return { state, way: origin };
  // Nothing stands in for it, so the picture stays where it was or will be. Where that is no place, its parent stands in.
  if (parent === undefined || hasPlace(way, date)) return { state, way };
  return { state, way: subjectAmong(kin, parent, date).way };
}

/**
 * The way to the nearest thing that another came from and that is there: the one that lies the fewest steps back. Of
 * several, the one that gave the most, step by step from the thing itself.
 */
function nearestOrigin(kin: Kin, id: Id, date: ExactDate): Way | undefined {
  const asked = new Set<Id>();
  for (let origins: readonly Id[] = [id]; origins.length > 0; ) {
    origins = origins.flatMap((origin) => originsOf(kin(origin))).filter((origin) => !asked.has(origin));
    const there = origins.find((origin) => isThere(date, lastOf(kin(origin)).life));
    if (there !== undefined) return kin(there);
    // What two of them came from is asked once. Else things that split and join again would take ever longer.
    for (const origin of origins) asked.add(origin);
  }
  return undefined;
}

/** What a thing came from, the one that gave the most first. */
function originsOf(way: Way): Id[] {
  const { cameFrom = [] } = lastOf(way);
  return [...cameFrom].sort((a, b) => (b.share ?? 0) - (a.share ?? 0)).map(({ thing }) => thing);
}

/** Whether the place of a thing is there though the thing is not: in space while its parent is, or on ground that is. */
function hasPlace(way: Way, date: ExactDate): boolean {
  if (isOnGround(way)) return groundUnder(way, date) !== undefined;
  const parent = way.at(-2);
  return parent !== undefined && isThere(date, parent.life);
}

/** Whether a thing on a way lies on the ground. One without a place of its own lies where its parent does. */
export function isOnGround(way: Way, depth = way.length - 1): boolean {
  for (let at = depth; at >= 0; at -= 1) {
    const place = way[at]?.place;
    if (place) return 'ground' in place;
  }
  return false;
}

/** The ground under something at a date: whose it is, and the ball that this is then. */
export interface Ground {
  readonly body: Outside;
  /** How many things lie on the way to it. */
  readonly depth: number;
  readonly ball: BallAt;
}

/**
 * The ground that a thing lies on or has at a date. In space there is none. Neither is there while the surface of the body
 * under it is not stable, but for the time in which that changes.
 */
export function groundUnder(way: Way, date: ExactDate): Ground | undefined {
  const depth = depthOfGround(way);
  const body = way[depth];
  const ball = body && ballAt(body, date);
  return body && ball && isGround(ball) ? { body, depth, ball } : undefined;
}

/** The body whose ground a thing lies on or has. It has one if its surface is stable at some date. */
export function bodyUnder(way: Way): Outside | undefined {
  return way[depthOfGround(way)];
}

/** How deep on a way the body lies whose ground is meant, or -1 where the way ends in space. */
function depthOfGround(way: Way): number {
  for (let depth = way.length - 1; depth >= 0; depth -= 1) {
    if (isOnGround(way, depth)) continue;
    if (hasGround(way[depth]?.body?.phases)) return depth;
    if (way[depth]?.place) return -1;
  }
  return -1;
}

/** The ball that something is at a date, whether that has a ground or not. Else the one on which it lies, or in whose middle. */
export function ballUnder(way: Way, date: ExactDate): BallAt | undefined {
  for (let depth = way.length - 1; depth >= 0; depth -= 1) {
    const thing = way[depth];
    if (!thing || isOnGround(way, depth)) continue;
    const ball = ballAt(thing, date);
    if (ball || thing.place) return ball;
  }
  return undefined;
}

export function lastOf(way: Way): Outside {
  const last = way.at(-1);
  if (!last) throw new Error('A way holds the root of the tree at least.');
  return last;
}
