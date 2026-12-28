import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { STILL, timeCovered } from '../../contract/time/pace.ts';
import type { Away, View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { placeOnGround } from './ground.ts';
import {
  aimOf,
  leftOver,
  lengthOf,
  type Picture,
  pictureOf,
  seenAt,
  turnedLeft,
  turnsOfTop,
} from './picture.ts';
import {
  frameOf,
  groundAxes,
  groundOf,
  lookingFrom,
  middleOf,
  noGround,
  pairNaming,
  sideFrom,
  sideNamed,
  starAxes,
} from './pin.ts';
import { plateUnder } from './plates.ts';
import { exactly, precise, toNumber } from './precise.ts';
import { inDegrees, type Side, side } from './sides.ts';
import { dateIn, inOne } from './time.ts';
import { type Axes, along, dot, scaled, subtract } from './vectors.ts';

/*
 * What a person does to a view: a click, a drag, a zoom, and another date. Each step is a sentence of decision note
 * D-0040, D-0041, D-0044 or D-0047. How far a hand has to go for a drag is in `hand.ts`.
 */

/** A click. The view is about another thing from then on, and its picture stays as it is. */
export function clicked(world: World, view: View, id: Id): View {
  const picture = pictureOf(world, view);
  const stars = inDegrees(sideFrom(starAxes(world, id), picture.eye));
  const next: View = { ...view, chosen: id, pin: { follows: 'body' }, angles: { stars } };
  return showing(world, withGroundPair(world, next), picture);
}

/**
 * A drag among the stars, which takes the eye to another side. The eye goes round the place that is in the middle of
 * the picture, and that place stays there. The top of the picture never changes over which way round it still has to
 * turn. Where the shorter way does, the top goes on as it was, and that is left over.
 */
export function dragged(world: World, view: View, stars: Pair): View {
  const next: View = { ...released(view), angles: { ...view.angles, stars } };
  const before = turnsOfTop(world, view);
  const over = turnsOfTop(world, next).map(({ by, toGo }, at) => {
    return toGo * 360 * Math.round(((before[at]?.by ?? by) - by) / 360);
  });
  const eye = turnedLeft(
    pictureOf(world, next).eye,
    over.reduce((sum, by) => sum + by),
  );
  return showing(world, next, { middle: pictureOf(world, view).middle, eye });
}

/**
 * A drag on the ground, which brings another place under the eye. The place is given as it lies at the date. The globe
 * turns about its own middle, and that stays where it is in the picture. What is left of a turn of the top stays too.
 */
export function slid(world: World, view: View, place: Pair): View {
  const { chosen, date, width, away } = view;
  const { body } = groundOf(world, view) ?? noGround(chosen);
  const globe = middleOf(world, body, date);
  const seen = seenAt(pictureOf(world, view), width, globe);
  const straight = lookingFrom(groundAxes(world, body, date), side(place));
  const eye = turnedLeft(straight, leftOver(view).turn * (away?.turned ?? 0));
  const [right, up, nearer] = seen.map((widths) => precise(exactly(widths)));
  const toGlobe = scaled(along(eye, [right ?? 0n, up ?? 0n, nearer ?? 0n]), precise(exactly(width)));
  const next = naming(world, released(view), body, side(place));
  return showing(world, next, { middle: subtract(globe, toGlobe), eye });
}

/** A zoom to another width. It stops at the two ends of the ruler. */
export function zoomed(world: World, view: View, to: number): View {
  const { smallest, largest } = world.release.ruler;
  const width = Math.min(Math.max(to, smallest), largest);
  const { radius = 0 } = groundOf(world, view) ?? {};
  const outside = limits.pictures.groundJoin.atRadii * radius;
  if (view.width < outside === width < outside) return letGo(world, { ...view, width });
  const inside = outside * (1 - 2 ** -53);
  const [before, after] = width < outside ? [outside, inside] : [inside, outside];
  const over = overWidth(world, { ...view, width: before }, { ...released(view), width: after });
  return letGo(world, { ...over, width });
}

/**
 * Another date. It stops at the start of the release and at its present. As the date starts to move, the pin takes up
 * the place under the eye. What is in front changes only at an instant at which something starts, ends or changes.
 */
export function dated(world: World, view: View, to: ExactDate): View {
  const { start, present } = world.release;
  const [first, last] = [inOne(view.date), within(inOne(start), inOne(to), inOne(present))];
  if (last === first) return view;
  const isLater = last > first;
  const instants = instantsOf(world)
    .filter((instant) => instant > first !== instant > last)
    .toSorted((a, b) => (a < b === isLater ? -1 : 1));
  let now = takenUp(world, withGroundPair(world, view));
  for (const instant of instants) {
    // The two sides of an instant lie one nanosecond apart.
    const [before, after] = isLater ? [instant - 1n, instant] : [instant, instant - 1n];
    now = takenUp(
      world,
      overInstant(world, { ...now, date: dateIn(before) }, { ...now, date: dateIn(after) }),
    );
  }
  return { ...now, date: dateIn(last) };
}

function within(least: bigint, wanted: bigint, most: bigint): bigint {
  if (wanted < least) return least;
  return wanted > most ? most : wanted;
}

/** A run of the date, for so many pictures. At the start of the release and at its present it is over, and time stands still. */
export function ran(world: World, view: View, picturesASecond: number, pictures: number): View {
  const { start, present } = world.release;
  const covered = inOne(timeCovered(view.pace, picturesASecond, pictures));
  const next = dated(world, view, dateIn(inOne(view.date) + covered));
  const end = covered < 0n ? start : present;
  return covered !== 0n && inOne(next.date) === inOne(end) ? { ...next, pace: STILL } : next;
}

/** Every instant at which a thing or a ball starts, ends or changes, each of them once. */
function instantsOf({ things, parts }: World): bigint[] {
  const lives = [...things, ...parts].flatMap(({ life }) => [life?.start, life?.end]);
  const phases = parts.flatMap((part) => (part.kind === 'body' ? part.phases.map(({ date }) => date) : []));
  return [...new Set([...lives, ...phases].flatMap((date) => (date ? [inOne(date.date)] : [])))];
}

/**
 * The view on the other side of the width at which the ground comes in front. The frame that comes in front gets its
 * pair from the eye as it stands. Where that is the ground, and what the view is about lies on it, the eye sets off toward
 * that from there, so what is left over counts anew.
 */
function overWidth(world: World, view: View, next: View): View {
  const after = seenFrom(world, next, aimOf(world, view).eye);
  return isOverThing(world, next) ? showing(world, after, pictureOf(world, view)) : after;
}

/**
 * The view on the other side of an instant. The frame that comes in front gets its pair from the eye as it stands, and
 * so does the ground of another body. The way back undoes it. Something on the ground is seen from straight above its
 * own place, so there the eye cannot stay as it stands. Where such a thing is chosen, or stands in with the ground in
 * front, nothing is converted, and both pairs wait for the way back.
 */
function overInstant(world: World, view: View, next: View): View {
  if (bodyInFront(world, view) === bodyInFront(world, next)) return next;
  const isOnGround = placeOnGround(world, view.chosen) !== undefined;
  if (isOnGround || isOverThing(world, view) || isOverThing(world, next)) return withGroundPair(world, next);
  return seenFrom(world, next, aimOf(world, view).eye);
}

/**
 * The view once the pin has taken up the place under the eye, with the plate that carries it. It does so where the
 * ground is in front and nothing on it is chosen. From then on that place stays under the eye, until the person drags
 * the picture, clicks, or goes over the join.
 */
function takenUp(world: World, view: View): View {
  const { chosen, pin, date } = view;
  const body = bodyInFront(world, view);
  const isItself = aboutAt(world, chosen, date).about === chosen;
  if (pin.follows === 'place' || body === undefined || !isItself || placeOnGround(world, chosen)) return view;
  const place = sideNamed(world, view, body);
  const rides = plateUnder(world, body, place, date);
  return naming(world, { ...view, pin: { ...pin, follows: 'place', ...(rides && { rides }) } }, body, place);
}

/** The view once its pin has let go of the place that it took up. It follows the chosen thing again. */
function released({ pin: { rides: _, ...pin }, ...view }: View): View {
  return { ...view, pin: { ...pin, follows: 'body' } };
}

/** Whether the ground is in front, and what the view is about lies on it. */
export function isOverThing(world: World, view: View): boolean {
  const { about } = aboutAt(world, view.chosen, view.date);
  return bodyInFront(world, view) !== undefined && placeOnGround(world, about) !== undefined;
}

/** The body whose ground is in front in a view. Among the stars there is none. */
export function bodyInFront(world: World, view: View): Id | undefined {
  return frameOf(world, view) === 'ground' ? groundOf(world, view)?.body : undefined;
}

/** A view with the pair for the ground that is in front written down, so that it stays the same as the date moves. */
function withGroundPair(world: World, view: View): View {
  const body = bodyInFront(world, view);
  if (body === undefined || view.angles.ground) return view;
  return naming(world, view, body, sideNamed(world, view, body));
}

/** A view with the pair of the frame in front set from an eye. */
function seenFrom(world: World, view: View, eye: Axes): View {
  const { chosen, angles, date } = view;
  const body = bodyInFront(world, view);
  if (body !== undefined) return naming(world, view, body, sideFrom(groundAxes(world, body, date), eye));
  return { ...view, angles: { ...angles, stars: inDegrees(sideFrom(starAxes(world, chosen), eye)) } };
}

/** A view whose ground pair names a place, which is given as it lies at the date. */
function naming(world: World, view: View, body: Id, place: Side): View {
  return { ...view, angles: { ...view.angles, ground: pairNaming(world, view, body, place) } };
}

/**
 * What was left over is let go once nothing of it counts any more, and coming back to that width does not bring it
 * back. Among the stars the eye has no way to go over a ground, so there it has to move or turn the picture to count.
 */
function letGo(world: World, view: View): View {
  const { away, ...rest } = view;
  if (!away) return view;
  const isStill = frameOf(world, view) === 'stars' && [...away.by, away.turned].every((left) => left === 0);
  return isStill || leftOver(view).turn === 0 ? rest : view;
}

/** A view that shows a picture as it stands. What the rest of the view does not give is left over. */
function showing(world: World, { away: _, ...view }: View, { middle, eye }: Picture): View {
  const { width } = view;
  // The picture that the view gives while all of the way over the ground is still to go.
  const start = aimOf(world, { ...view, away: { since: width, by: [0, 0, 0], turned: 0 } });
  const [right, up, nearer] = seenAt({ middle, eye }, width, start.middle);
  const [across = 0, high = 1] = start.eye.map((axis) => toNumber(dot(eye[1], axis)));
  const away: Away = {
    since: width,
    by: [right, up, frameOf(world, view) === 'stars' ? nearer : 0],
    turned: (Math.atan2(across, high) * 180) / Math.PI,
  };
  const toGo = toNumber(lengthOf(subtract(aimOf(world, view).eye[2], eye[2])));
  return [...away.by, away.turned, toGo].every((left) => Math.abs(left) < 1e-12) ? view : { ...view, away };
}
