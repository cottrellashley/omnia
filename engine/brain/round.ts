import { directionOf } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { type BallAt, ballAt, lightOf } from './balls.ts';
import { type Fixed, fixedIn, fromParent } from './fixed.ts';
import { type PlaceOnGround, placeOnGround, sideAt } from './over.ts';
import { type GroundSeen, groundSeen, type Stand, seenIn } from './stand.ts';
import { groundUnder } from './tree.ts';
import { into, minus, NO_WAY, outOf, plus, times, type Vector } from './vectors.ts';
import { type Along, staysInSight } from './ways.ts';
import { comesOut, crossedInto, fromAbove, shownInFront, sizeOf } from './widths.ts';

/* What is there in a picture: everything on the ways that it is planned along, and everything beside them. */

/** A thing that is there at the date. Nobody has asked yet whether the picture shows it. */
export interface Here {
  readonly outside: Outside;
  readonly fixed: Fixed;
  /** Where its middle is seen, in metres from the middle of the picture. */
  readonly at: Vector;
  /** The ball that it is at the date. */
  readonly ball?: BallAt;
  /** How much still shows of all that lies in its parent: more than 0, and up to 1. */
  readonly share: number;
  /**
   * How far it has come out of the mark of its parent, by that share: more than 0, and up to 1. What lies on a ground
   * fades as well before it goes behind the edge of the globe.
   */
  readonly out: number;
  /**
   * How much of it still shows where it stands in front of the middle of the picture, from 0 up to 1. What lies on a
   * ground goes clear with the body.
   */
  readonly shown: number;
  /** The way that it lies on. Of a thing beside the ways, nobody knows what lies in it. */
  readonly along?: Along;
  /** The record that its parent holds of it, and the page that this is on. */
  readonly held?: { readonly child: Child; readonly page: PageName };
}

/** The page that holds all that lies in a thing on a way. */
export interface PageInside {
  readonly page: PageName;
  readonly along: Along;
  /** How deep on that way the thing lies. */
  readonly depth: number;
  readonly isHeld: boolean;
}

export interface Round {
  /** From the top of the tree down, along one way after the other. */
  readonly things: readonly Here[];
  /**
   * Those in space that give light, also while they have not come out of the mark of what they lie in. A sun is a star
   * among the stars, from much further away than any of its planets is seen.
   */
  readonly lamps: readonly Here[];
  /** The pages that the picture asks for. What lies in a thing is not asked for while the thing itself is not seen yet. */
  readonly pages: readonly PageInside[];
}

export function roundOf(known: Known, ways: readonly [Along, ...Along[]], view: View): Round {
  const { date, width } = view;
  const things: Here[] = [];
  const lamps: Here[] = [];
  const pages: PageInside[] = [];
  const add = (here: Here, isInSpace = true) => {
    const ball = ballAt(here.outside, date);
    const whole = ball ? { ...here, ball } : here;
    if (here.out > 0) things.push(whole);
    if (ball && isInSpace && lightOf(ball)) lamps.push({ ...whole, out: here.share });
  };
  const onWays = ways.flatMap((along) => {
    return along.stand.subject.way.slice(along.from).map((outside) => ({ outside, along }));
  });
  /** What lies on a way is read as it stands there, also where another page speaks of it as well. */
  const onWayOf = new Map(onWays.map((thing) => [thing.outside.id, thing]));
  const stays = staysInSight(known, view, ways[0].stand);
  /** How much still shows of something in space that is so many metres nearer to the eye than the middle of the picture. */
  const shownAt = (id: Id, nearer: number) => Math.max(stays.get(id) ?? 0, shownInFront(nearer, width));
  /** The same for each of those on a way that has come out of the mark of what it lies in. */
  const shownOf = new Map<Id, number>();
  const { subject, fixed } = ways[0].stand;
  const [root] = subject.way;
  if (root && isThere(date, root.life)) {
    const at = seenIn(ways[0].stand, 0) ?? NO_WAY;
    const shown = shownAt(root.id, at[2]);
    add({ outside: root, fixed: fixed[0] as Fixed, at, share: 1, out: 1, shown, along: ways[0] });
    shownOf.set(root.id, shown);
  }
  for (const along of ways) {
    const { stand, from, share } = along;
    for (const [depth, parent] of stand.subject.way.entries()) {
      if (depth < from) continue;
      const shownOfParent = shownOf.get(parent.id);
      // Where a thing is not there, neither is anything in it.
      if (shownOfParent === undefined) break;
      const { inside: page } = parent;
      const children = page === undefined ? undefined : known.children(page);
      if (page !== undefined) pages.push({ page, along, depth, isHeld: children !== undefined });
      const spot = spotsIn(stand, depth, date);
      // What lies on a way is known, even while the page with all that lies beside it is not here.
      for (const child of children ?? onWays.filter(({ outside }) => outside.parent === parent.id)) {
        const onWay = onWayOf.get(child.outside.id);
        const { outside } = onWay ?? child;
        const further = onWay?.along;
        if (!isThere(date, outside.life)) continue;
        const lies = fixedIn(stand.fixed[depth], outside, parent);
        const out = share * comesOut(apartFrom(parent, outside, lies), width);
        if (out === 0 && !givesLight(outside)) continue;
        const seen = spot(outside, lies, further === along);
        const isInSpace = seen && seen.high === undefined;
        const shown = isInSpace ? shownAt(outside.id, seen.at[2]) : shownOfParent;
        if (further && out > 0) shownOf.set(outside.id, shown);
        if (!seen) continue;
        const { at, high } = seen;
        const held = page !== undefined && 'looks' in child && { held: { child, page } };
        const here = {
          outside,
          fixed: lies,
          at,
          share,
          out: high === undefined ? out : out * fromAbove(high),
          shown,
        };
        add({ ...here, ...(further && { along: further }), ...held }, isInSpace);
      }
    }
  }
  return { things, lamps, pages };
}

/** Whether a thing gives light at any date. */
function givesLight({ body }: Outside): boolean {
  return body?.phases.some(({ light }) => light) ?? false;
}

/**
 * How far the crossing into a thing has gone. It goes with the width, and back again as what a click has kept wears off.
 * Beside the ways there is none, because nobody knows what lies there.
 */
export function goneInto({ outside, along }: Here, width: number): number {
  return along ? along.share * crossedInto(outside, width) : 0;
}

/** How far a thing lies from the mark of what it lies in. All that lies in what is no ball comes out together. */
function apartFrom(parent: Outside, { place }: Outside, { distance }: Fixed): number {
  if (place && 'ground' in place) return sizeOf(parent);
  return (parent.body && distance) || sizeOf(parent);
}

/** Where a thing is seen, and the sine of how high the eye stands over the ground that it lies on. In space there is none. */
interface SpotSeen {
  readonly at: Vector;
  readonly high?: number;
}

type SpotOf = (thing: Outside, fixed: Fixed, isNext: boolean) => SpotSeen | undefined;

/** Says where the things in one thing on a way are seen. What lies on the far side of a globe is not. */
function spotsIn(stand: Stand, depth: number, date: ExactDate): SpotOf {
  const own = placeOnGround(stand.subject.way.slice(0, depth + 1));
  let ground: GroundSeen | undefined;
  return (thing, fixed, isNext) => {
    const { place } = thing;
    const onGround = place ? 'ground' in place && place : own;
    if (onGround) {
      ground ??= groundAt(stand, depth, date);
      const spot = ground && spotOn(ground, onGround, date);
      return spot && spot.way[2] > 0 ? { at: spot.at, high: spot.way[2] } : undefined;
    }
    const exact = isNext ? seenIn(stand, depth + 1) : undefined;
    const beside = () => {
      return plus(seenIn(stand, depth) ?? NO_WAY, into(stand.eye, fromParent(thing, fixed, date)));
    };
    return { at: exact ?? beside() };
  };
}

/** The ground that lies under what is in a thing on the way: that of the subject, or that of a body further up. */
function groundAt(stand: Stand, depth: number, date: ExactDate): GroundSeen | undefined {
  const { subject, fixed, eye, ground } = stand;
  if (ground && depth >= ground.depth) return ground;
  const at = seenIn(stand, depth);
  const under = groundUnder(subject.way.slice(0, depth + 1), date);
  return under && at && groundSeen(under, fixed, at, eye, date);
}

/** Where the middle of what a picture is about is seen. It is nowhere while the ground that it lies on is not there. */
export function middleOfSubject(stand: Stand, date: ExactDate): Vector | undefined {
  const { subject, places, ground } = stand;
  const place = placeOnGround(subject.way);
  return place && ground ? spotOn(ground, place, date).at : seenIn(stand, places.length - 1);
}

/** Which way up is at a place on the ground, and where the place is seen. */
export interface SpotOnGround {
  readonly way: Vector;
  readonly at: Vector;
}

/** Where a place on the ground is seen. Near the middle of the picture its digits are kept. */
export function spotOn(ground: GroundSeen, place: PlaceOnGround, date: ExactDate): SpotOnGround {
  const { body, ball, axes, near, of } = ground;
  const way = place === of ? near.way : outOf(axes, directionOf(sideAt(place, body, date)));
  const onGround = plus(near.at, times(ball.radius, minus(way, near.way)));
  return { way, at: plus(onGround, times(place.height ?? 0, way)) };
}
