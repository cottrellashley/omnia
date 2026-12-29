import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Away, View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { ballOf, largestRadius, placeOnGround, thingIn } from './ground.ts';
import { furthestOut } from './growth.ts';
import { leant, tiltOf, toHeading } from './lean.ts';
import {
  between,
  eyeOf,
  eyeOver,
  frameOf,
  groundOf,
  lengthOf,
  middleOf,
  noGround,
  onGround,
  overGround,
  overNamed,
  ownPlace,
  rightOfTop,
  starAxes,
  turnedLeft,
} from './pin.ts';
import { exactly, type Precise, precise, toNumber } from './precise.ts';
import { gently, shorterWay } from './sides.ts';
import { type Axes, add, along, dot, scaled, subtract, type Vector } from './vectors.ts';

/*
 * What a view shows: which place is in the middle of the picture, which way right and up in it lie, and from how far away
 * the eye looks. Each step is a sentence of decision note D-0024, D-0041, D-0044, D-0090 or D-0101. What a person does to a
 * view is in `moves.ts`.
 */

export interface Picture {
  /** What the eye looks at. For a ball that is its middle, however close the view is to its surface. */
  readonly middle: Vector;
  /** How high over that the place in the middle of the picture lies, toward the eye. How near a place is counts from there. */
  readonly high: Precise;
  /** Right and up in the picture, and the way to the eye. */
  readonly eye: Axes;
  /** The same eye before it leans back: straight above the place in the middle of the picture. Up lies along the ground. */
  readonly above: Axes;
  /** What the short side of the picture takes in at the place in its middle, in metres. */
  readonly width: number;
  /**
   * How many widths more the picture takes in for each width that one goes further off. So the eye stands as many widths
   * before the middle as this goes into 1. With 0 it stands nowhere, and the picture is flat.
   */
  readonly perspective: number;
}

/** As much perspective as a picture has in space. The short side of the picture takes in so many degrees there. */
export function inFull(): number {
  return 2 * Math.tan(((limits.pictures.perspective.degrees / 2) * Math.PI) / 180);
}

/** The picture of a view. What a click left over moves it and turns it. */
export function pictureOf(world: World, view: View): Picture {
  const aim = aimOf(world, view);
  if (!view.away) return aim;
  const { since, by, turned, perspective, before = since } = view.away;
  const left = leftOver(view);
  const eye = turnedLeft(aim.eye, left.turn * turned);
  const [right, up, nearer] = by.map((widths) => metres(left.length * widths * since));
  const picture = {
    ...aim,
    middle: subtract(aim.middle, along(eye, [right ?? 0n, up ?? 0n, nearer ?? 0n])),
    eye,
    perspective: perspectiveLeft(world, view),
  };
  const then = perspective ?? ownPerspective(world, { ...view, width: since });
  const doublings = left.turn * Math.log2(before / since) * asDeep(picture.perspective, then);
  return measuredAt(picture, view.width * 2 ** doublings);
}

/** How much perspective a view has: that of its own, and what a click left over of another. */
function perspectiveLeft(world: World, view: View): number {
  const own = ownPerspective(world, view);
  return own + leftOver(view).turn * ((view.away?.perspective ?? own) - own);
}

/** How flat a picture is: not at all in space, where it has all of its perspective, and in full where it has none. */
export function howFlat(perspective: number): number {
  return perspective === 0 ? 1 : 1 - perspective / inFull();
}

/**
 * How much it still counts that a picture is told at another place than its own middle. The flatter it has become since
 * then, the less the two places differ in width. In a flat picture all are as wide.
 */
export function asDeep(perspective: number, then: number): number {
  return then > 0 ? Math.min(1, perspective / then) : 0;
}

/**
 * The same picture, with its middle taken to where it is so wide. The eye stays where it is, and so does all that is seen.
 * In a flat picture every place on the line of sight is as wide.
 */
export function measuredAt(picture: Picture, width: number): Picture {
  const { perspective, high } = picture;
  if (perspective === 0) return picture;
  return { ...picture, width, high: high + metres((picture.width - width) / perspective) };
}

/** How much a click at some width still counts: all of it there, and nothing at 16 times or a 16th of that width. */
export function leftSince(click: number, width: number): number {
  return 1 - gently(Math.abs(Math.log2(width / click)) / Math.log2(limits.pictures.leftOver.times));
}

/**
 * How much of what was left over still counts, of a turn and of a length. On the way in a length also shrinks with the
 * width, so that it never grows in the picture.
 */
export function leftOver({ width, away }: View): { readonly turn: number; readonly length: number } {
  if (!away) return { turn: 0, length: 0 };
  const turn = leftSince(away.since, width);
  return { turn, length: turn * Math.min(1, width / away.since) };
}

/** The picture that a view is on its way to. */
export function aimOf(world: World, view: View): Picture {
  const { chosen, date, width } = view;
  const { about } = aboutAt(world, chosen, date);
  const rest = { width, perspective: ownPerspective(world, view) };
  const left = turnLeft(view);
  const high = metres(highOfOwn(world, view));
  if (frameOf(world, view) === 'stars') {
    const eye = eyeOnTheWay(world, view);
    return {
      middle: middleOnTheWay(world, about, date, width),
      high,
      eye,
      above: turnedLeft(eye, left),
      ...rest,
    };
  }
  const { body } = groundOf(world, view) ?? noGround(chosen);
  const middle = middleOnTheWay(world, body, date, width);
  const north = eyeOnItsWay(world, view, body);
  const over = turnedLeft(north, toHeading(world, view, body, north));
  const above = turnedLeft(over, left);
  const tilt = tiltOf(world, view, howFlat(perspectiveLeft(world, view)));
  if (tilt === 0) return { middle, high, eye: over, above, ...rest };
  // What is left over of a turn turns the ground under the eye, and then the eye leans back. The picture is yet to be turned
  // by it, so that much is taken off here.
  const leaning = leant(above, tilt);
  const looksAt = goneRound(world, view, middle, above, leaning);
  return { middle: looksAt, high, eye: turnedLeft(leaning, -left), above, ...rest };
}

/**
 * How high the middle of the picture that a view has of its own lies over what the eye looks at. It rises to the height
 * that this place lies at, as everything on the ground does.
 */
function highOfOwn(world: World, view: View): number {
  const { about } = aboutAt(world, view.chosen, view.date);
  const { radius = 0 } = ballOf(world, about, view.date) ?? {};
  return highOver(radius, view.width, heightOfMiddle(world, view) * risenAt(view.width));
}

/**
 * How high over the ball the place in the middle of a view of its own lies, in metres: that of the thing that the view is
 * about, or the one that the view names. Among the stars it lies on the ball.
 */
export function heightOfMiddle(world: World, view: View): number {
  if (frameOf(world, view) === 'stars') return 0;
  const { height = 0 } = ownPlace(world, view) ?? view.angles;
  return height;
}

/** How far everything on the ground has risen to its own height. From afar all of it lies on the ball. */
export function risenAt(width: number): number {
  const { fromMetres, toMetres } = limits.pictures.groundRises;
  return gone(width, fromMetres, toMetres);
}

/** Where the middle of a thing lies in the picture of a view. What lies on the ground has risen there as far as that has. */
export function middleIn(world: World, { date, width }: View, id: Id): Vector {
  const place = placeOnGround(world, id);
  if (!place) return middleOf(world, id, date);
  return onGround(world, id, { ...place, height: (place.height ?? 0) * risenAt(width) }, date);
}

/**
 * What an eye looks at once it has gone round to another side, as it does where it leans back. The place in the middle of
 * the picture stays there. So what the eye looks at moves.
 *
 * That is the middle of the picture that the view has of its own. What a click left over may tell the picture at another
 * place on the line of sight, and the eye does not go round that one.
 */
function goneRound(world: World, view: View, middle: Vector, [, , from]: Axes, [, , to]: Axes): Vector {
  return add(middle, scaled(subtract(from, to), metres(highOfOwn(world, view))));
}

/** The same picture as its eye would see it from straight above. The place in the middle stays there. */
export function fromAbove(world: World, view: View, picture: Picture): Picture {
  const { middle, eye, above } = picture;
  return { ...picture, middle: goneRound(world, view, middle, eye, above), eye: above };
}

/**
 * What an eye looks at that leans back over the place under a picture of a view: straight above that place it is the one
 * eye, and then the other. The view may name the place no closer than a pair of angles does, and that counts for nothing.
 */
export function leaningOver(world: World, view: View, picture: Picture, above: Axes, eye: Axes): Vector {
  return goneRound(world, view, fromAbove(world, view, picture).middle, above, eye);
}

/** How far what a click left over still turns a picture to the left, in degrees. */
export function turnLeft(view: View): number {
  return leftOver(view).turn * (view.away?.turned ?? 0);
}

/**
 * How high the place in the middle of a picture lies over the middle of a ball. It rises to the surface that faces the
 * eye, or to a thing that lies so high over that. It begins to at a width of 45 radii, which is where the ground of a body
 * at rest comes in front, and it is there at half that width. So nothing jumps on the way in, not even how near it is.
 */
function highOver(radius: number, width: number, height = 0): number {
  const from = limits.pictures.groundJoin.atRadii * radius;
  return (radius + height) * gone(width, from, from / 2);
}

/** How much perspective a view has of its own. It is flat near the ground of a ball. What is no ball has none. */
function ownPerspective(world: World, { chosen, date, width }: View): number {
  const { about } = aboutAt(world, chosen, date);
  const { radius = 0 } = ballOf(world, about, date) ?? {};
  const { fromRadii, toRadii } = limits.pictures.flattens;
  return inFull() * (1 - gone(width, fromRadii * radius, toRadii * radius));
}

/**
 * The width at a thing: that of a view which looks straight at it, with the eye as far away from it as it is now. At a ball
 * and at what lies on one, it is the width at the side that faces the eye. In a flat picture it is the same at everything.
 */
export function widthAt(world: World, picture: Picture, id: Id, date: ExactDate): number {
  const { perspective, width } = picture;
  if (perspective === 0) return width;
  const [right, up, toward] = seenAt(picture, middleOf(world, inSpace(world, id), date));
  const far = width * Math.hypot(perspective * right, perspective * up, 1 - perspective * toward);
  const { radius = 0 } = ballOf(world, id, date) ?? {};
  // The width says how high the middle of that view lies over the ball, and this in turn says how wide it is.
  let at = far;
  for (let round = 0; round < 30; round += 1) at = far - perspective * highOver(radius, at);
  return at;
}

/** The thing itself where it is in space, or the body on whose ground it lies. */
function inSpace(world: World, id: Id): Id {
  const { parent } = thingIn(world, id);
  return parent !== undefined && placeOnGround(world, id) ? inSpace(world, parent) : id;
}

/**
 * The middle of something in space, or a place between it and the middle of what lies round it. That one is on its way
 * from what lies round it in turn, and is never behind: as much of its way is done, at least. It goes by the width itself,
 * so one place in the picture seems to stand still on the way. What goes outward with the
 * thing that it lies in counts as far out as it ever is, so nothing slides because that thing grows.
 */
function middleOnTheWay(world: World, id: Id, date: ExactDate, width: number, atLeast = 0): Vector {
  const { parent } = thingIn(world, id);
  const middle = middleOf(world, id, date);
  if (parent === undefined) return middle;
  const away = subtract(middle, middleOf(world, parent, date));
  const { fromTimes, toTimes } = limits.pictures.wayIn;
  const far = Math.max(toNumber(lengthOf(away)), furthestOut(world, id));
  const slid = (fromTimes * far - width) / (fromTimes * far - toTimes * far || 1);
  const share = Math.max(atLeast, gently(slid));
  return add(middleOnTheWay(world, parent, date, width, share), scaled(away, precise(exactly(share))));
}

/** The eye among the stars. Up in the picture goes from the up of what lies round a thing to its own on the way in. */
function eyeOnTheWay(world: World, view: View): Axes {
  const turns = turnsOfTop(world, view).map(({ toGo, by }) => toGo * by);
  return turnedLeft(
    eyeOf(world, view, 'stars'),
    turns.reduce((sum, by) => sum + by),
  );
}

/** A turn of the top of the picture to the up of a thing, in degrees to the right, and how much of it is still to go. */
interface Turn {
  readonly to: Id;
  readonly by: number;
  readonly toGo: number;
}

/**
 * The turns that lead from the up of the chosen thing to the top of the picture. The first goes to the up of what the
 * view is about, which may stand in for that thing. Each of the others goes from the up of a thing to that of what lies
 * round it, the shorter way, as far as the way in to that thing is not done yet. No step of it is behind the one below.
 */
export function turnsOfTop(world: World, view: View): readonly Turn[] {
  const { chosen, date, width } = view;
  const eye = eyeOf(world, view, 'stars');
  let id = aboutAt(world, chosen, date).about;
  let own = rightOfTop(eye, starAxes(world, id)[2]) ?? 0;
  const turns: Turn[] = [{ to: id, by: own, toGo: 1 }];
  for (let done = 0; ; ) {
    const { parent } = thingIn(world, id);
    if (parent === undefined) return turns;
    const around = rightOfTop(eye, starAxes(world, parent)[2]) ?? own;
    done = Math.max(done, upOnTheWay(world, id, date, width));
    turns.push({ to: parent, by: shorterWay(around - own), toGo: 1 - done });
    [id, own] = [parent, around];
  }
}

/**
 * How far up has turned to that of a thing. It has done so before the ground comes in front, however close the two lie,
 * and however large the ball becomes. So nothing turns as a ball comes, goes or grows. It takes as many doublings
 * wherever it ends.
 */
function upOnTheWay(world: World, id: Id, date: ExactDate, width: number): number {
  const { parent = id } = thingIn(world, id);
  const now = toNumber(lengthOf(subtract(middleOf(world, id, date), middleOf(world, parent, date))));
  const far = Math.max(now, furthestOut(world, id));
  const { groundJoin, wayIn } = limits.pictures;
  const last = Math.max(far / wayIn.topAtPartOf, groundJoin.atRadii * largestRadius(world, id));
  return gone(width, wayIn.fromTimes * wayIn.topAtPartOf * last, last);
}

/**
 * The eye over the ground. After a click or a drag it is on its way from the place that the ground pair names to the
 * thing's own. The plate under the thing carries the whole way.
 */
function eyeOnItsWay(world: World, view: View, body: Id): Axes {
  const [own, left] = [ownPlace(world, view), leftOver(view).length];
  const to = overGround(world, view, body);
  if (left === 0 || !own) return eyeOver(world, view, body, to);
  return eyeOver(world, view, body, between(overNamed(world, view, body, own.plate), to, 1 - left));
}

/** Where a place lies as seen from the middle of the picture: to the right, upward and toward the eye, in widths of it. */
export function seenAt({ middle, high, eye, width }: Picture, place: Vector): Away['by'] {
  const away = subtract(place, middle);
  const [right = 0n, up = 0n, nearer = 0n] = eye.map((axis) => dot(away, axis));
  const [aside = 0, above = 0, toward = 0] = [right, up, nearer - high].map(toNumber);
  return [aside / width, above / width, toward / width];
}

/** The place that is seen so far to the right of the middle of the picture, upward and toward the eye, in widths of it. */
export function placeAt({ middle, high, eye, width }: Picture, [right, up, toward]: Away['by']): Vector {
  const [aside, above, nearer] = [right, up, toward].map((widths) => metres(widths * width)) as [
    Precise,
    Precise,
    Precise,
  ];
  return add(middle, along(eye, [aside, above, high + nearer]));
}

/**
 * How high the eye stands over a globe at a place on it: the sine of that angle. At the horizon it is 0, and behind that it
 * is less. In a flat picture the way to the eye is the same from everywhere.
 */
export function eyeOverPlace(picture: Picture, place: Vector, middle: Vector): number {
  const [right, up, toward] = seenAt(picture, place);
  const { eye, perspective } = picture;
  const toEye = [-perspective * right, -perspective * up, 1 - perspective * toward];
  const out = subtract(place, middle);
  const rises = eye.map((axis, at) => toNumber(dot(out, axis)) * (toEye[at] ?? 0));
  return rises.reduce((sum, share) => sum + share) / (toNumber(lengthOf(out)) * Math.hypot(...toEye));
}

/** Whether the eye sees the side of a globe on which a place lies. */
export function facesEye(picture: Picture, place: Vector, middle: Vector): boolean {
  return eyeOverPlace(picture, place, middle) > 0;
}

/**
 * The way from a place to the eye, as many times as long as the perspective says. So a flat picture, in which the eye
 * stands nowhere, has one too: it is the same from everywhere.
 */
export function wayToEye({ middle, high, eye, width, perspective }: Picture, place: Vector): Vector {
  const inTheMiddle = add(middle, scaled(eye[2], high));
  return subtract(scaled(eye[2], metres(width)), scaled(subtract(place, inTheMiddle), metres(perspective)));
}

/** What the short side of the picture takes in as far away from the eye as a place lies. Behind the eye it is less than 0. */
export function widthBeside(picture: Picture, place: Vector): number {
  return picture.width * (1 - picture.perspective * seenAt(picture, place)[2]);
}

/**
 * Where a place is drawn: so far to the right of the middle of the picture, and so far up, in widths of it. What lies
 * further off is drawn closer to the middle. What lies beside the eye or behind it is drawn nowhere.
 */
export function drawnAt(picture: Picture, place: Vector): readonly [right: number, up: number] | undefined {
  const [right, up, toward] = seenAt(picture, place);
  const less = 1 - picture.perspective * toward;
  return less > 0 ? [right / less, up / less] : undefined;
}

/**
 * How much of a change is done that begins at one width and ends at another. It starts and stops gently. A width of 0 or
 * less is that at a ball which the eye is in.
 */
export function gone(width: number, from: number, to: number): number {
  if (from === 0) return 0;
  return width <= 0 ? 1 : gently(Math.log2(from / width) / Math.log2(from / to));
}

export function metres(length: number): Precise {
  return precise(exactly(length));
}
