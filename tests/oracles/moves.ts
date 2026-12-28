import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Away, View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { placeOnGround } from './ground.ts';
import { aimOf, inDegrees, leftOver, lengthOf, type Picture, pictureOf, seenAt } from './picture.ts';
import { frameOf, groundAxes, groundOf, sideFrom, starAxes } from './pin.ts';
import { toNumber } from './precise.ts';
import { dateIn, inOne } from './time.ts';
import { type Axes, dot, subtract } from './vectors.ts';

/*
 * What a person does to a view: a click, a drag, a zoom, and another date. Each step is a sentence of decision note
 * D-0040 or D-0041.
 */

/** A click. The view is about another thing from then on, and its picture stays as it is. */
export function clicked(world: World, view: View, id: Id): View {
  return showing(world, { ...view, chosen: id, pin: { follows: 'body' } }, pictureOf(world, view));
}

/**
 * A drag among the stars, which takes the eye to another side. The eye goes round the place that is in the middle of
 * the picture, and that place stays there.
 */
export function dragged(world: World, view: View, stars: Pair): View {
  const next = { ...view, angles: { ...view.angles, stars } };
  return showing(world, next, { middle: pictureOf(world, view).middle, eye: pictureOf(world, next).eye });
}

/** A zoom to another width. */
export function zoomed(world: World, view: View, width: number): View {
  const { radius = 0 } = groundOf(world, view) ?? {};
  const outside = limits.pictures.groundJoin.atRadii * radius;
  if (view.width < outside === width < outside) return letGo(world, { ...view, width });
  const inside = outside * (1 - 2 ** -53);
  const [from, to] = width < outside ? [outside, inside] : [inside, outside];
  return letGo(world, { ...acrossJoin(world, { ...view, width: from }, { ...view, width: to }), width });
}

/** Another date. What is in front changes only at an instant at which something starts, ends or changes. */
export function dated(world: World, view: View, date: ExactDate): View {
  const [first, last] = [inOne(view.date), inOne(date)];
  const isLater = last > first;
  const instants = instantsOf(world)
    .filter((instant) => instant > first !== instant > last)
    .toSorted((a, b) => (a < b === isLater ? -1 : 1));
  let now = view;
  for (const instant of instants) {
    // The two sides of an instant lie one nanosecond apart.
    const [before, after] = isLater ? [instant - 1n, instant] : [instant, instant - 1n];
    now = acrossJoin(world, { ...now, date: dateIn(before) }, { ...now, date: dateIn(after) });
  }
  return { ...now, date };
}

/** Every instant at which a thing or a ball starts, ends or changes, each of them once. */
function instantsOf({ things, parts }: World): bigint[] {
  const lives = [...things, ...parts].flatMap(({ life }) => [life?.start, life?.end]);
  const phases = parts.flatMap((part) => (part.kind === 'body' ? part.phases.map(({ date }) => date) : []));
  return [...new Set([...lives, ...phases].flatMap((date) => (date ? [inOne(date.date)] : [])))];
}

/**
 * The view on the other side of a join. A frame that comes in front gets its pair from the eye as it stands, and so does
 * the ground of another body. Where the chosen thing lies on the ground, the eye sets off toward it from there, so what
 * is left over counts anew.
 */
function acrossJoin(world: World, view: View, next: View): View {
  const [before, after] = [view, next].map((side) => inFront(world, side));
  if (before === after) return next;
  const frame = frameOf(world, next);
  const { angles, away } = showing(world, next, pictureOf(world, view));
  const isOnGround = placeOnGround(world, aboutAt(world, next.chosen, next.date).about) !== undefined;
  const { away: old, ...rest } = next;
  const left = frame === 'ground' && isOnGround ? away : old;
  return { ...rest, angles: { ...next.angles, [frame]: angles[frame] }, ...(left && { away: left }) };
}

/** What holds still in the picture of a view: the stars, or the ground of a body. */
function inFront(world: World, view: View): string | undefined {
  return frameOf(world, view) === 'stars' ? 'stars' : groundOf(world, view)?.body;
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

/** A view with its pairs of angles set so that it shows a picture as it stands, and with what is left over, if anything is. */
function showing(world: World, { away: _, ...view }: View, { middle, eye }: Picture): View {
  const { chosen, date, width } = view;
  const { body } = (frameOf(world, view) === 'ground' && groundOf(world, view)) || {};
  const pairAlong = (axes: Axes) => inDegrees(sideFrom(axes, eye));
  const stars = pairAlong(starAxes(world, chosen));
  const angles = body === undefined ? { stars } : { stars, ground: pairAlong(groundAxes(world, body, date)) };
  const next: View = { ...view, angles };
  // The picture that the view gives while all of the way over the ground is still to go.
  const start = aimOf(world, { ...next, away: { since: width, by: [0, 0, 0], turned: 0 } });
  const [right, up, nearer] = seenAt({ middle, eye }, width, start.middle);
  const [across = 0, high = 1] = start.eye.map((axis) => toNumber(dot(eye[1], axis)));
  const away: Away = {
    since: width,
    by: [right, up, body === undefined ? nearer : 0],
    turned: (Math.atan2(across, high) * 180) / Math.PI,
  };
  const toGo = toNumber(lengthOf(subtract(aimOf(world, next).eye[2], eye[2])));
  return [...away.by, away.turned, toGo].every((left) => Math.abs(left) < 1e-12) ? next : { ...next, away };
}
