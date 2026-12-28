import { hasGround, isStable, largestGround } from '../../contract/fit/ground.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Phase } from '../../contract/parts.ts';
import type { Away } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

/*
 * What follows from the width of a view: how far the middle and the top of the picture have come to a thing, how far a
 * thing has come out of what it lies in, and what a click still leaves over. The date enters none of it. So a body
 * counts with the largest ground that it ever has, and all else with the furthest that it ever reaches. Nothing slides or
 * turns because a thing grew.
 *
 * Every change goes by doublings of the width. Decision notes D-0024, D-0041 and D-0048 give the reasons for the numbers.
 */

const { groundJoin, wayIn, inFront, leftOver: leaves, perspective, flattens } = limits.pictures;

/**
 * The ground of a body comes in front where the view is less than so many of its radii wide. What lies in a thing comes
 * out of its mark at the same count of its sizes, so there is one such number.
 */
export const GROUND_JOIN = groundJoin.atRadii;

/** How many widths more a picture in space takes in for each width that one goes further off. */
const IN_SPACE = 2 * Math.tan((perspective.degrees * Math.PI) / 360);

/**
 * How many widths more a picture takes in for each width that one goes further off, over a ball with some radius. Near its
 * ground the view is flat, and this is 0.
 */
export function perspectiveOver(radius: number, width: number): number {
  return IN_SPACE * (1 - softly(goneFrom(flattens.fromRadii * radius, flattens.toRadii * radius, width)));
}

/** The width at which the ground of a body in some phase comes in front, and 0 where its surface is not stable. */
export function joinIn(phase: Phase): number {
  return isStable(phase) ? GROUND_JOIN * phase.radius : 0;
}

/** How many times narrower the view is when a crossing is over than when it begins. A disc grows from 32 to 256 pixels. */
const OVERLAP = 8;

/** The radius of the ground of a thing where that is largest, or 0 for what never has one. */
export function radiusOfGround({ body }: Outside): number {
  return body && hasGround(body.phases) ? largestGround(body.phases) : 0;
}

/**
 * How large a thing ever is. For a body that is its ground where that is largest, and its ball where it never has a ground.
 * For all else it is the furthest that the thing reaches. Of some nothing says.
 */
export function sizeOf(thing: Outside): number {
  const { body, reach = 0 } = thing;
  if (!body) return reach;
  return radiusOfGround(thing) || Math.max(...body.phases.map(({ radius }) => radius));
}

/** How far the middle of the picture has come to a thing from the middle of what it lies in, at some distance from it. */
export function slidTo(distance: number, width: number): number {
  return softly(goneFrom(wayIn.fromTimes * distance, wayIn.toTimes * distance, width));
}

/**
 * The width at which the up of a thing has come to the top of the picture, from its distance to what it lies in and the
 * largest radius of its ground. That is before the ground comes in front, however close the two lie.
 */
export function widthOfUp(radius: number, distance: number): number {
  return Math.max(distance / wayIn.topAtPartOf, GROUND_JOIN * radius);
}

/** How far the top has turned to the up of a thing, where it is done at a given width. */
export function topTurned(done: number, width: number): number {
  return softly(goneFrom(wayIn.fromTimes * wayIn.topAtPartOf * done, done, width));
}

/** How much still counts of what a click left at some width. All of it does there, and it wears off either way. */
export function leftSince(click: number, width: number): number {
  const doublings = Math.abs(Math.log2(width / click));
  return 1 - softly(Math.min(1, doublings / Math.log2(leaves.times)));
}

/**
 * How much still counts of what a click left over: of a turn, and of a length. On the way in a length shrinks with the
 * width as well, so it never grows in the picture.
 */
export function leftOver(
  away: Away | undefined,
  width: number,
): { readonly turn: number; readonly length: number } {
  if (!away) return { turn: 0, length: 0 };
  const turn = leftSince(away.since, width);
  return { turn, length: turn * Math.min(1, width / away.since) };
}

/** How far the crossing into a thing has gone. It starts where the ground of a body comes in front. */
export function crossedInto(thing: Outside, width: number): number {
  const starts = GROUND_JOIN * sizeOf(thing);
  return goneFrom(starts, starts / OVERLAP, width);
}

/**
 * How far a thing has come out of the mark of what it lies in, where so many metres lie between the two. It has when the
 * view is half as wide as where it begins to.
 */
export function comesOut(apart: number, width: number): number {
  const starts = GROUND_JOIN * apart;
  return softly(goneFrom(starts, starts / 2, width));
}

/**
 * How high the middle of a picture lies over the middle of a ball. From far out it is the middle of the ball. It rises
 * from there to the surface that faces the eye, just as what lies on that surface comes out. So nothing jumps on the way
 * in, not even how deep a thing lies.
 */
export function highOver(radius: number, width: number): number {
  return radius * comesOut(radius, width);
}

/**
 * How much still shows of what stands in front, from how much nearer to the eye it is than the middle of the picture. It
 * goes clear on the way in, so nothing hides what somebody zooms in on. Decision note D-0081 gives the rule.
 *
 * It counts from the middle and not from the chosen thing itself. A click moves the one and not the other, and is to
 * change nothing that is seen.
 */
export function shownInFront(nearer: number, width: number): number {
  return 1 - softly(goneFrom(nearer / inFront.wholeTo, nearer / inFront.goneFrom, width));
}

/** What lies on a ground is seen from above, until the eye stands as low over it as this: the sine of some 6 degrees. */
const LOW = 0.1;

/**
 * How much is still to be seen of what lies on a ground, by the sine of how high the eye stands over it. It fades before
 * it goes behind the edge of the globe.
 */
export function fromAbove(high: number): number {
  return softly(Math.min(1, Math.max(0, high / LOW)));
}

/** Between these two parts of its radius, the line of an orbit fades. It would only cross the picture from edge to edge. */
const LINE_FADES = [1 / 10, 1 / 20] as const;

/** How strong the line of an orbit is drawn. It comes out of the mark at its middle with the thing that goes round on it. */
export function strengthOfOrbit(radius: number, width: number): number {
  const [from, to] = LINE_FADES;
  return comesOut(radius, width) * (1 - softly(goneFrom(from * radius, to * radius, width)));
}

/** How far a zoom has gone from one width to a narrower one. Each time that the view halves counts the same. */
function goneFrom(from: number, to: number, width: number): number {
  if (width >= from) return 0;
  return width <= to ? 1 : Math.log2(from / width) / Math.log2(from / to);
}

/** The same way, begun and ended without a jerk. */
export function softly(gone: number): number {
  return gone * gone * (3 - 2 * gone);
}
