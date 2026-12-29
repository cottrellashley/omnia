import { tangent } from '../../contract/angles.ts';
import { hasGround, isStable, largestGround } from '../../contract/fit/ground.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Phase } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import type { Away } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

/*
 * What follows from the width of a view: how far the middle and the top of the picture have come to a thing, how far a
 * thing has come out of what it lies in, how deep the picture is, and what a click still leaves over. The date enters
 * none of it. So a body counts with the largest ground that it ever has, and all else with the furthest that it ever
 * reaches. Nothing slides or turns because a thing grew.
 *
 * In perspective a view is not as wide at every thing. What a thing shows of itself goes by the width at that thing, which
 * `perspective.ts` gives. Every change goes by doublings of the width. Decision notes D-0024, D-0041, D-0048 and D-0090
 * give the reasons for the numbers.
 */

const { groundJoin, wayIn, inFront, flattens, leftOver: leaves, arrival } = limits.pictures;
const { groundRises, coverShows, ownColours } = limits.pictures;

/**
 * The ground of a body comes in front where the view is less than so many of its radii wide. What lies in a thing comes
 * out of its mark at the same count of its sizes, so there is one such number.
 */
export const GROUND_JOIN = groundJoin.atRadii;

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

/**
 * How far the middle of the picture has come to a thing from the middle of what it lies in, at some distance from it. It
 * goes by the width itself. So the picture seems to zoom toward one place in it, and never swings aside.
 */
export function slidTo(distance: number, width: number): number {
  const [from, to] = [wayIn.fromTimes * distance, wayIn.toTimes * distance];
  return softly(Math.min(1, Math.max(0, (from - width) / (from - to))));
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

/**
 * The width from which on a thing is no more than a mark in the picture of what it lies in: that is about the middle of
 * what lies round the thing, and shows nothing that lies in it. It is told by how large the thing is, and by its distance
 * to what it lies in.
 */
export function widthOfMark(size: number, distance: number): number {
  return Math.max(wayIn.fromTimes * distance, GROUND_JOIN * size);
}

/** The width of the view in which something fills as much of the picture as a flight to it leaves it. */
export function widthThatShows(size: number): number {
  return (2 * size) / (arrival.percentOfPicture / 100);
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
 * How far the picture of a ground has come out on its ball. It has from where the disc is a dozen pixels wide, long before
 * the crossing begins. So a body is seen from afar with its lands on it, and the crossing changes nothing there.
 */
export function picturedOn(thing: Outside, width: number): number {
  const starts = 8 * GROUND_JOIN * sizeOf(thing);
  return softly(goneFrom(starts, starts / 3, width));
}

/**
 * How far a thing lies from the mark of what it lies in, at so many metres from its middle. All that lies in what is no
 * ball comes out together.
 */
export function apartFrom(parent: Outside, { place }: Outside, distance: number): number {
  if (place && 'ground' in place) return sizeOf(parent);
  return (parent.body && distance) || sizeOf(parent);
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
 * How far the light of a body has come out beside that of what it goes round. It has where the mark of the body begins to.
 * So a moon is a faint point close to its planet at first, as in a small telescope, and gets its mark after that.
 */
export function lightComesOut(apart: number, width: number): number {
  const ends = GROUND_JOIN * apart;
  return softly(goneFrom(4 * ends, ends, width));
}

/**
 * How far something has come out of the mark of what it lies in, at so many metres from the middle of that. `onWay` says how
 * much of it counts as lying on the way to what a view is about.
 *
 * On the globe of a body all places that somebody can go into come out together, and so does what lies on the way. One that
 * says no size, and has no ground of its own, is no more than a name on the map. It comes out once the globe fills the
 * picture, so from space it is in nobody's way. The other places in a town come out by their own size, so the large ones
 * come first, as on any map.
 */
export function cameOut(
  parent: Outside,
  thing: Outside,
  distance: number,
  width: number,
  onWay: number,
): number {
  const { place } = thing;
  const together = comesOut(apartFrom(parent, thing, distance), width);
  if (onWay === 1 || !place || !('ground' in place)) return together;
  const [round, own] = [sizeOf(parent), sizeOf(thing)];
  if (parent.body && (own > 0 || hasPieceAt(parent, place.ground))) return together;
  const filled = widthThatShows(round);
  const alone = parent.body
    ? softly(goneFrom(filled, filled / 2, width))
    : comesOut(own > 0 ? Math.min(own, round) : round, width);
  return alone + onWay * (together - alone);
}

/** Whether a body has a piece of ground with its middle at this place, which can be seen from close by. */
function hasPieceAt({ headings = [] }: Outside, [longitude, latitude]: Pair): boolean {
  return headings.some(({ place }) => place[0] === longitude && place[1] === latitude);
}

/**
 * How high the middle of a picture lies over the middle of a ball. From far out it is the middle of the ball. It rises
 * from there to the surface that faces the eye, just as what lies on that surface comes out, and over a thing it rises to
 * the height that this lies at. So nothing jumps on the way in, not even how deep a thing lies.
 */
export function highOver(radius: number, width: number, height = 0): number {
  return (radius + height) * comesOut(radius, width);
}

/**
 * As much perspective as a picture has in space: how many widths more it takes in for each width that one goes further
 * off. Its short side takes in a fixed angle there.
 */
export function inFull(): number {
  return 2 * tangent(limits.pictures.perspective.degrees / 2);
}

/** How much perspective a view has of its own. It is flat near the ground of a ball. Over what is no ball it never is. */
export function perspectiveOver(radius: number, width: number): number {
  return inFull() * (1 - softly(goneFrom(flattens.fromRadii * radius, flattens.toRadii * radius, width)));
}

/** How flat a picture is, from 0 where it has as much perspective as in space, up to 1 where it has none. */
export function flatWith(perspective: number): number {
  return inFull() > 0 ? 1 - perspective / inFull() : 1;
}

/**
 * How far the ground close by has risen out of the picture from above, where a view is so many metres wide: its hills and
 * all that is built there. It goes by metres and not by radii, because a house is as large on every body.
 */
export function risenAt(width: number): number {
  return softly(goneFrom(groundRises.fromMetres, groundRises.toMetres, width));
}

/**
 * How much what covers that ground counts over the look of its ball: its streets, its parks and its colours. It comes in
 * later than the hills and the houses do. A picture from above tells every small house by its colour, and a street map is
 * bare without them. So the one stays until the other has its houses. Decision note D-0208 gives the reasons.
 */
export function coveredAt(width: number): number {
  const shows = softly(goneFrom(coverShows.fromMetres, coverShows.toMetres, width));
  return Math.max(shows, Math.min(TELLS, risenAt(width)));
}

/**
 * How far a ground that the engine makes itself still has the colours of its globe. As it comes out of the picture from
 * above, only its shapes do, and its own colours follow once all of it is out. While its cover hardly counts yet there is
 * nothing to make up for. Decision note D-0266 gives the reasons.
 */
export function tonedAt(width: number): number {
  const own = softly(goneFrom(ownColours.fromMetres, ownColours.toMetres, width));
  return Math.min(1, COUNTS * coveredAt(width)) * (1 - own);
}

/** The tone counts in full once so great a part of the cover does. */
const COUNTS = 8;

/**
 * The cover says where there is land, so a little of it counts from the start. The pictures that hold it have 255 steps.
 * So this is 8 of those, which nobody sees, and they still tell a pixel that is covered from one that is not.
 */
const TELLS = 1 / 32;

/**
 * How much it still counts that a picture is told at another place than its own middle. The flatter it has become since
 * then, the less the two places differ in width. In a flat picture all are as wide.
 */
export function asDeep(perspective: number, then: number): number {
  return then > 0 ? Math.min(1, perspective / then) : 0;
}

/**
 * How much still shows of what stands in front, from how much nearer to the eye it is than the middle of the picture. As
 * far as the picture is flat, it goes clear on the way in, so nothing hides what somebody zooms in on. In perspective the
 * one in front hides the other, as in nature. Decision notes D-0081 and D-0090 give the rule.
 *
 * It counts from the middle and not from the chosen thing itself. A click moves the one and not the other, and is to
 * change nothing that is seen.
 */
export function shownInFront(nearer: number, width: number, flat: number): number {
  return 1 - flat * softly(goneFrom(nearer / inFront.wholeTo, nearer / inFront.goneFrom, width));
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

/**
 * How strong the line of an orbit is drawn. It comes out of the mark at its middle with the thing that goes round on it, by
 * the width there. It fades by the width of the picture.
 */
export function strengthOfOrbit(radius: number, atItsMiddle: number, width: number): number {
  const [from, to] = LINE_FADES;
  return comesOut(radius, atItsMiddle) * (1 - softly(goneFrom(from * radius, to * radius, width)));
}

/**
 * How far a zoom has gone from one width to a narrower one. Each time that the view halves counts the same. A width of 0 or
 * less is that at a ball which the eye is in.
 */
export function goneFrom(from: number, to: number, width: number): number {
  if (width >= from) return 0;
  return width <= to ? 1 : Math.log2(from / width) / Math.log2(from / to);
}

/** The same way, begun and ended without a jerk. */
export function softly(gone: number): number {
  // Just before the end, the last digit would go beyond it.
  return Math.min(1, gone * gone * (3 - 2 * gone));
}

/** The share after which something that begins and ends without a jerk is so far. It is the inverse of `softly`. */
export function whenSoftly(gone: number): number {
  return 0.5 - Math.sin(Math.asin(1 - 2 * gone) / 3);
}

/** The same way where its end is what somebody looks at. It begins without a jerk as well, and takes longer to come to rest. */
export function comingIn(gone: number): number {
  return Math.min(1, 1 - (1 - gone) ** 3 * (1 + 3 * gone));
}

/** The share after which something that comes in like that is so far. It is the inverse of `comingIn`. */
export function whenComingIn(gone: number): number {
  return whenOn(comingIn, gone);
}

/** The share of its time after which something is so far that goes by a curve from 0 to 1, and never back. */
export function whenOn(curve: (time: number) => number, gone: number): number {
  let [low, high] = [0, 1];
  for (let halved = 0; halved < 54; halved += 1) {
    const middle = (low + high) / 2;
    if (curve(middle) < gone) low = middle;
    else high = middle;
  }
  return high;
}
