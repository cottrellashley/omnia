import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isByFlow, STILL, timeCovered } from '../../contract/time/pace.ts';
import type { Away, Kept, View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { flowed } from './flow.ts';
import { comeTo, placeOnGround, thingIn } from './ground.ts';
import { sizeOf, widestOn } from './growth.ts';
import { leant, tiltOf, toHeading } from './lean.ts';
import {
  aimOf,
  drawnAt,
  heightOfMiddle,
  howFlat,
  leaningOver,
  leftOver,
  leftSince,
  measuredAt,
  type Picture,
  pictureOf,
  risenAt,
  seenAt,
  turnLeft,
  widthAt,
} from './picture.ts';
import {
  eyeOf,
  frameOf,
  groundAxes,
  groundOf,
  joinOf,
  lengthOf,
  lookingFrom,
  middleOf,
  noGround,
  overGround,
  overNamed,
  ownPlace,
  pairNaming,
  sideFrom,
  sideNamed,
  starAxes,
  turnedLeft,
} from './pin.ts';
import { carried, plateUnder } from './plates.ts';
import { type Precise, toNumber } from './precise.ts';
import { inDegrees, isPole, type Side, shorterWay, side } from './sides.ts';
import { dateInFinest, inFinest, wentOn } from './time.ts';
import { type Axes, along, dot, subtract, type Vector } from './vectors.ts';

/*
 * What a person does to a view: a click, a drag, a zoom, and another date. Each step is a sentence of decision note
 * D-0025, D-0040, D-0041, D-0044, D-0047 or D-0101. How far a hand has to go for a drag is in `hand.ts`.
 */

/**
 * A thing is chosen. The view is about it from then on, and its picture stays as it is. In perspective the width is
 * measured anew, at that thing.
 */
export function clicked(world: World, view: View, id: Id): View {
  const picture = pictureOf(world, view);
  const width = widthOfClick(world, view, picture, id);
  const next: View = {
    ...withChosen(world, view, id, width / view.width),
    pin: { follows: 'body' },
    angles: { stars: view.angles.stars },
    width,
  };
  // Over the ground that comes in front, the eye may lean by another angle. The pair names the place from which it does.
  const above = leant(picture.eye, -tiltOf(world, next, howFlat(picture.perspective)));
  const stars = inDegrees(sideFrom(starAxes(world, id), above));
  const named = withGroundPair(world, { ...next, angles: { stars } });
  return showing(world, asHigh(named, heightAfter(world, view, next)), picture);
}

/**
 * How high over the ball a place lies that a click or a drag has a view name: as high as the middle of the picture before
 * it. That counts where the same ground was in front, and had begun to rise. From further out all of it lies on the ball.
 */
function heightAfter(world: World, view: View, next: View): number {
  const body = bodyInFront(world, view);
  const isSame = body !== undefined && body === bodyInFront(world, next);
  return isSame && risenAt(view.width) > 0 ? heightOfMiddle(world, view) : 0;
}

/** A view of which the place on the ground lies so high over the ball. A zoom and another date change nothing about that. */
function asHigh({ angles: { height: _, ...angles }, ...view }: View, height: number): View {
  return { ...view, angles: { ...angles, ...(angles.ground && height !== 0 && { height }) } };
}

/**
 * How wide a view is once another thing is chosen. The ruler goes no further in at once than a click wears off, and stops
 * at its ends. A width that differs by less than a billionth is the same one.
 */
function widthOfClick(world: World, { width, date }: View, picture: Picture, id: Id): number {
  const { smallest } = world.release.ruler;
  const largest = widestOn(world, id, date);
  const { about } = aboutAt(world, id, date);
  const least = Math.max(picture.width / limits.pictures.leftOver.partOf, smallest);
  const anew = Math.min(Math.max(widthAt(world, picture, about, date), least), largest);
  return Math.abs(anew / width - 1) < 1e-9 ? width : anew;
}

/**
 * A view with another thing chosen. The picture goes on showing what lies in the thing that it was about, so that one
 * stays in detail, or the one that an earlier click has kept: the one that it shows anything of. Where it does so of both,
 * or of neither, it is the one whose middle is drawn nearer to that of the picture. Where that differs by less than a
 * millionth of the width, nobody can see which is nearer, and it is the later one.
 * Where the earlier one lies in the other, both stay with it. What the picture is about next needs no keeping, and
 * neither does anything that this lies in. Nothing that was shown in full fades at a click.
 *
 * A click may measure the width anew, so many times as wide. What an earlier one has kept goes along with that.
 */
export function withChosen(world: World, view: View, id: Id, times = 1): View {
  const { kept: earlier, ...rest } = view;
  const { chosen, width, date } = view;
  const wayTo = (id: Id): Id[] => {
    const { parent } = thingIn(world, id);
    return parent === undefined ? [id] : [...wayTo(parent), id];
  };
  const aboutOf = ({ thing }: Pick<Kept, 'thing'>) => aboutAt(world, thing, date).about;
  const [before, after] = [chosen, id].map((thing) => wayTo(aboutOf({ thing }))) as [Id[], Id[]];
  const picture = pictureOf(world, view);
  const fromMiddle = (kept: Kept) => {
    const at = drawnAt(picture, middleOf(world, aboutOf(kept), date));
    return at ? Math.hypot(...at) : Number.POSITIVE_INFINITY;
  };
  const isKept = earlier && leftSince(earlier.since, width) > 0 && !before.includes(aboutOf(earlier));
  const last = { thing: chosen, since: width };
  const both = [last, ...(isKept ? [earlier] : [])].filter((kept) => !after.includes(aboutOf(kept)));
  const inner = both.find((kept) => kept !== last && wayTo(aboutOf(kept)).includes(aboutOf(last)));
  /** Whether the view is close to it, or to anything round it that the way to the next choice does not lead through. */
  const isInDetail = (kept: Kept) => {
    return wayTo(aboutOf(kept)).some((round) => {
      return !after.includes(round) && widthAt(world, picture, round, date) < joinAt * sizeOf(world, round);
    });
  };
  const joinAt = limits.pictures.groundJoin.atRadii;
  const [first, second] = both;
  const isNearer = first && second && fromMiddle(second) < fromMiddle(first) - 1e-6;
  const isMore = first && second && Number(isInDetail(second)) - Number(isInDetail(first));
  const stays = inner ?? (isMore === 1 || (isMore === 0 && isNearer) ? second : first);
  if (!stays) return { ...rest, chosen: id };
  // Something that it lies in was in detail for the sake of the last choice, and is not for the sake of the next.
  const isFull = wayTo(aboutOf(stays)).some((round) => before.includes(round) && !after.includes(round));
  return { ...rest, chosen: id, kept: { ...stays, since: (isFull ? width : stays.since) * times } };
}

/**
 * A drag among the stars, which takes the eye to another side of a thing. The eye goes round what is in the middle of the
 * picture, and that stays there. All that is seen turns as one. So the up of that thing stays as far from the top as it
 * was, and where the widths would have it elsewhere, that is left over.
 */
export function dragged(world: World, view: View, of: Id, to: Pair): View {
  const picture = pictureOf(world, view);
  const eye = goneTo(starAxes(world, of), picture.eye, side(to));
  const next = asHigh(seenFrom(world, released(view), eye), 0);
  return goingOn(world, view, next, { ...picture, eye, above: eye });
}

/**
 * A drag on the ground, which brings another place under the eye. The place is given as it lies at the date. The globe
 * turns about its own middle, and that stays where it is in the picture. What is left of a turn of the top stays too, and
 * so does the lean of the eye. Up is the heading that holds over the new place.
 */
export function slid(world: World, view: View, place: Pair): View {
  const { chosen, date } = view;
  const { body } = groundOf(world, view) ?? noGround(chosen);
  const picture = pictureOf(world, view);
  const axes = groundAxes(world, body, date);
  const headingOver = (over: Side) => toHeading(world, view, body, lookingFrom(axes, over));
  const turn = headingOver(side(place)) - headingOver(sideFrom(axes, picture.above));
  const above = turnedLeft(goneTo(axes, picture.above, side(place)), turn);
  const eye = leant(above, tiltOf(world, view, howFlat(picture.perspective)));
  const globe = middleOf(world, body, date);
  const [right, up, nearer] = picture.eye.map((axis) => {
    return dot(subtract(globe, picture.middle), axis);
  }) as [Precise, Precise, Precise];
  const next = asHigh(naming(world, released(view), body, side(place)), heightAfter(world, view, view));
  return goingOn(world, view, next, {
    ...picture,
    middle: subtract(globe, along(eye, [right, up, nearer])),
    eye,
    above,
  });
}

/**
 * A view that shows a picture as it stands after a drag. What a click left over goes on to count from the width of that
 * click, for as long as more than a sixteenth of it counts. So a hand that trembles on the way in holds nothing back. Where
 * a view cannot write that down, it counts anew.
 */
function goingOn(world: World, { away, width }: View, next: View, picture: Picture): View {
  const { turn, length } = leftOver({ ...next, width, ...(away && { away }) });
  const isKept = turn > 1 / limits.pictures.leftOver.dragAnewAtPartOf;
  const from = isKept ? settingOff(world, next, 1 - length) : undefined;
  const after = from && away && showing(world, from, picture, away);
  return after && Math.abs(after.away?.turned ?? 0) <= 180 ? after : showing(world, next, picture);
}

/**
 * The view whose eye has gone so much of its way over the ground to a thing, and stands over the place that is named now.
 * It names the place from which that way set off. The way may not lead further than half round, nor over a pole.
 */
function settingOff(world: World, view: View, share: number): View | undefined {
  const [body, own] = [bodyInFront(world, view), ownPlace(world, view)];
  if (body === undefined || !own) return view;
  const [here, to] = [overNamed(world, view, body, own.plate), overGround(world, view, body)].map(
    ({ place }) => inDegrees(place),
  ) as [Pair, Pair];
  const [across, high] = [shorterWay(here[0] - to[0]), here[1] - to[1]].map((way) => way / (1 - share)) as [
    number,
    number,
  ];
  if (Math.abs(across) >= 180 || Math.abs(to[1] + high) > 90) return undefined;
  const from = side([to[0] + across, to[1] + high]);
  return naming(world, view, body, carried(world, body, from, own.plate, view.date));
}

/** An eye that has gone to another side of some axes. Their up stays as far from the top of the picture as it was. */
function goneTo(axes: Axes, eye: Axes, to: Side): Axes {
  return turnedLeft(lookingFrom(axes, to), leftOf(lookingFrom(axes, sideFrom(axes, eye)), eye));
}

/** How far a picture is turned to the left against another one from the same side, in degrees. */
function leftOf([right, up]: Axes, [, top]: Axes): number {
  return (Math.atan2(toNumber(dot(top, right)), toNumber(dot(top, up))) * 180) / Math.PI;
}

/** A zoom to another width. It stops at the two ends that the ruler has on the date. */
export function zoomed(world: World, view: View, to: number): View {
  const width = Math.min(Math.max(to, world.release.ruler.smallest), widestOn(world, view.chosen, view.date));
  const outside = joinOf(world, view);
  if (view.width < outside === width < outside) return letGo(world, { ...view, width });
  const inside = outside * (1 - 2 ** -53);
  const [before, after] = width < outside ? [outside, inside] : [inside, outside];
  const over = overWidth(world, { ...view, width: before }, { ...released(view), width: after });
  return letGo(world, { ...over, width });
}

/**
 * A view that the size of the whole has made as wide as this. That is no zoom, so of what a click left over, and of what it
 * kept, as much counts as before. Both go by how many times as wide the view is as it was at that click.
 */
export function grownTo(world: World, view: View, width: number): View {
  const { away, kept, ...rest } = view;
  const times = width / view.width;
  const { before } = away ?? {};
  return zoomed(
    world,
    {
      ...rest,
      ...(away && {
        away: { ...away, since: away.since * times, ...(before && { before: before * times }) },
      }),
      ...(kept && { kept: { ...kept, since: kept.since * times } }),
    },
    width,
  );
}

/**
 * Another date. It stops at the start of the release and at its present. As the date starts to move, the pin takes up
 * the place under the eye. What is in front changes only at an instant at which something starts, ends or changes.
 */
export function dated(world: World, view: View, to: ExactDate): View {
  const { start, present } = world.release;
  const [first, last] = [inFinest(view.date), within(inFinest(start), inFinest(to), inFinest(present))];
  if (last === first) return view;
  const isLater = last > first;
  const instants = instantsOf(world)
    .filter((instant) => instant > first !== instant > last)
    .toSorted((a, b) => (a < b === isLater ? -1 : 1));
  let now = takenUp(world, withGroundPair(world, view));
  for (const instant of instants) {
    // The two sides of an instant lie the finest step of time apart.
    const [before, after] = isLater ? [instant - 1n, instant] : [instant, instant - 1n];
    now = takenUp(
      world,
      overInstant(world, { ...now, date: dateInFinest(before) }, { ...now, date: dateInFinest(after) }),
    );
  }
  return { ...now, date: dateInFinest(last) };
}

function within(least: bigint, wanted: bigint, most: bigint): bigint {
  if (wanted < least) return least;
  return wanted > most ? most : wanted;
}

/**
 * A run of the date, for so many pictures, at the pace that was set. By the flow, `flow.ts` says how far it comes. A run
 * toward an end of the release that begins there is over before it begins.
 */
export function ran(world: World, view: View, picturesASecond: number, pictures: number): View {
  const { date, pace } = view;
  if (!isByFlow(pace)) {
    const covered = inFinest(timeCovered(pace, picturesASecond, pictures));
    return ranTo(world, view, dateInFinest(wentOn(inFinest(date), covered)), Number(inFinest(pace)));
  }
  const seconds = (pace === 'flow' ? pictures : -pictures) / picturesASecond;
  return ranTo(world, view, flowed(world, view, seconds, instantsOf(world)), pace === 'flow' ? 1 : -1);
}

/** At the start of the release and at its present, a run that way is over, and time stands still. */
function ranTo(world: World, view: View, date: ExactDate, way: number): View {
  const { start, present } = world.release;
  const next = dated(world, view, date);
  const end = way < 0 ? start : present;
  return way !== 0 && inFinest(next.date) === inFinest(end) ? { ...next, pace: STILL } : next;
}

/**
 * Every instant at which a thing or a ball starts or ends, or a ball begins or ends a change, each of them once. They are
 * counted in the finest steps of time.
 */
export function instantsOf({ things, parts }: World): bigint[] {
  const lives = [...things, ...parts].flatMap(({ life }) => [life?.start.date, life?.end?.date]);
  const phases = parts.flatMap((part) => (part.kind === 'body' ? part.phases : []));
  const changes = phases.flatMap((phase) => [phase.date?.date, comeTo(phase)]);
  return [...new Set([...lives, ...changes].flatMap((date) => (date ? [inFinest(date)] : [])))];
}

/**
 * The view on the other side of the width at which the ground comes in front. The frame that comes in front gets its
 * pair from the eye as it stands. The picture is the same on both sides, so what a pair cannot say is left over, and
 * counts anew. That is the way over the ground to a thing on it. It is also which way is up, where the eye stands right
 * over a pole of what stands in for the chosen thing, and the stars come in front.
 */
function overWidth(world: World, view: View, next: View): View {
  const after = seenFrom(world, next, eyeAtJoin(world, view));
  const [picture, other] = [view, after].map((either) => pictureOf(world, either)) as [Picture, Picture];
  const isSamePicture = picture.eye.every((axis, at) => isSame(axis, other.eye[at] ?? axis, 1e-9));
  return isSamePicture ? after : showing(world, after, picture);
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
  const eye = eyeAtJoin(world, view);
  const after = seenFrom(world, next, eye);
  if (bodyInFront(world, view) === undefined) return after;
  // Where one ground comes after another, the pair of the stars keeps from which side the chosen thing was seen.
  const stars = inDegrees(sideFrom(starAxes(world, next.chosen), eye));
  return { ...after, angles: { ...after.angles, stars } };
}

/**
 * The eye from which a pair is set at a join: the eye as it stands, on its way to what the view is about.
 *
 * Right over a pole, a pair says which way is up as well. What stands in for the chosen thing may have another up. So the
 * pair of the stars keeps that of the chosen thing, for as long as the eye looks from the same side.
 */
function eyeAtJoin(world: World, view: View): Axes {
  const { about } = aboutAt(world, view.chosen, view.date);
  const [up, other] = [view.chosen, about].map((id) => starAxes(world, id)[2]) as [Vector, Vector];
  const [{ above }, own] = [aimOf(world, view), eyeOf(world, view, 'stars')];
  if (!isSame(up, other, 1e-12) && isSame(own[2], above[2], 1e-12)) return own;
  return turnedLeft(above, -turnLeft(view));
}

/** Whether two directions differ by less than so much. */
function isSame(way: Vector, other: Vector, most: number): boolean {
  return toNumber(lengthOf(subtract(way, other))) < most;
}

/**
 * The view once the pin has taken up the place under the eye, with the plate that carries it. It does so where the
 * ground is in front and nothing on it is chosen. From then on that place stays under the eye, until the person drags
 * the picture, clicks, or goes over the join. Right over a pole it takes up the pole, which no plate carries anywhere.
 */
function takenUp(world: World, view: View): View {
  const { chosen, pin, date } = view;
  const body = bodyInFront(world, view);
  const isItself = aboutAt(world, chosen, date).about === chosen;
  if (pin.follows === 'place' || body === undefined || !isItself || placeOnGround(world, chosen)) return view;
  const place = sideNamed(world, view, body);
  const rides = isPole(place) ? undefined : plateUnder(world, body, place, date);
  return naming(world, { ...view, pin: { ...pin, follows: 'place', ...(rides && { rides }) } }, body, place);
}

/** The view once its pin has let go of the place that it took up. It follows the chosen thing again. */
export function released({ pin: { rides: _, ...pin }, ...view }: View): View {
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
export function seenFrom(world: World, view: View, eye: Axes): View {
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
 * What a click left over, and what it kept in detail, is let go once nothing of it counts any more. Coming back to that
 * width does not bring it back. Among the stars the eye has no way to go over a ground, so there what is left over has to
 * change something else to count.
 */
function letGo(world: World, view: View): View {
  const { away, kept, ...rest } = view;
  const { perspective, before, by = [], turned } = away ?? {};
  const isStill =
    frameOf(world, view) === 'stars' &&
    [...by, turned].every((left) => !left) &&
    perspective === undefined &&
    before === undefined;
  const hasAway = !isStill && leftOver(view).turn > 0;
  const hasKept = kept && leftSince(kept.since, view.width) > 0;
  return { ...rest, ...(hasAway && away && { away }), ...(hasKept && { kept }) };
}

/**
 * A view that shows a picture as it stands. What the rest of the view does not give is left over. All of it counts at the
 * width of the view, or on from what an earlier click left over. Then it is divided by the share of it that counts here.
 */
export function showing(world: World, { away: _, ...view }: View, picture: Picture, on?: Away): View {
  const { width } = view;
  // The picture that the view gives while nothing is left but the way over the ground.
  const onItsWay: View = { ...view, away: { ...(on ?? { since: width }), by: [0, 0, 0], turned: 0 } };
  const [start, { turn, length }] = [pictureOf(world, onItsWay), leftOver(onItsWay)];
  const { eye, perspective, high } = measuredAt(picture, start.width);
  // The view names the place under the eye already. From there its eye leans back as this one does.
  const above = leant(eye, -tiltOf(world, view, howFlat(perspective)));
  const middle = leaningOver(world, view, start, above, eye);
  // How much higher the one middle lies than the other is one exact number. In two, its digits would be lost.
  const seen = seenAt({ ...picture, width, high: high - start.high }, middle);
  const { since } = on ?? { since: width };
  const [right, up, nearer] = seen;
  const times = width / (length * since);
  const { smallest, largest } = world.release.ruler;
  const before = Math.min(Math.max(picture.width, smallest), largest);
  const depth = {
    ...(Math.abs(perspective - start.perspective) >= 1e-12 && { perspective }),
    ...(Math.abs(before / width - 1) >= 1e-12 && { before }),
  };
  const away: Away = {
    ...(on ?? { since, ...depth }),
    by: [right * times, up * times, nearer * times],
    turned: leftOf(start.above, above) / turn,
  };
  const isStill = [...away.by, away.turned].every((left) => Math.abs(left) < 1e-12);
  const isSame = away.perspective === undefined && away.before === undefined;
  return isStill && isSame && !hasWayToGo(world, view, eye) ? view : { ...view, away };
}

/**
 * Whether an eye is still on its way over the ground to the thing that a view is about. How far it has to go counts in
 * widths of the picture. So the closer a view is, the less of the ground that is.
 */
function hasWayToGo(world: World, view: View, eye: Axes): boolean {
  const ground = groundOf(world, view);
  if (!ground || bodyInFront(world, view) === undefined || !ownPlace(world, view)) return false;
  const most = 1e-12 * Math.min(1, view.width / ground.radius);
  return !aimOf(world, view).eye.every((axis, at) => isSame(axis, eye[at] ?? axis, most));
}
