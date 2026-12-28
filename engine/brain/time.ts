import type { Id } from '../../contract/names.ts';
import { addSpan, compareDates, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { STILL, timeCovered } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { instantsBetween } from './instants.ts';
import { pairNaming, sidesOf, withGroundPair, withSides } from './showing.ts';
import { lookingAmongStars, type Stand, standOf } from './stand.ts';
import { isOnGround, lastOf, wayTo } from './tree.ts';
import { isPole } from './vectors.ts';

/* What another date makes of a view, and what a run of the date does. */

/** A view after the date has moved. */
export interface Moved {
  readonly view: View;
  /** The place that the pin took up on the way, if it did. Until somebody says what carries it, it rides no plate. */
  readonly takenUp?: PlaceTakenUp;
}

/** A place under the eye that a pin has taken up. Only the pages of a map can say which plate carries it. */
export interface PlaceTakenUp {
  /** The body on whose ground it lies. */
  readonly of: Id;
  /** The view as the pin took it up. Its ground pair is the longitude and the latitude of the place at its date. */
  readonly view: View;
}

/**
 * Another date, as far as the release goes. What is in front changes only at an instant at which something starts, ends or
 * changes. Where the eye stands over the ground of the chosen body, the pin takes up the place under it. From then on that
 * place stays there, until a click, a drag or a zoom over the join lets go of it.
 */
export function goTo(known: Known, view: View, date: ExactDate): Moved {
  const to = inRelease(known, date);
  const way = compareDates(to, view.date);
  if (way === 0) return { view };
  let now = withPlaceTakenUp(known, completed(known, view));
  for (const instant of instantsBetween(known, view.chosen, view.date, to)) {
    const before = addSpan(instant, ONE_BACK);
    const [last, first] = way > 0 ? [before, instant] : [instant, before];
    const over = overInstant(known, { ...now.view, date: last }, { ...now.view, date: first });
    now = { ...now, ...withPlaceTakenUp(known, over) };
  }
  return { ...now, view: { ...now.view, date: to } };
}

/** The nearest date in the release. */
function inRelease({ release: { start, present } }: Known, date: ExactDate): ExactDate {
  if (compareDates(date, start) < 0) return start;
  return compareDates(date, present) > 0 ? present : date;
}

/** The two sides of an instant lie one nanosecond apart. */
const ONE_BACK = spanOf(-1n);

/** How far a run of the date has come: so many pictures since a date, of which so many are shown in a second. */
export interface Run {
  readonly from: ExactDate;
  readonly pictures: number;
  readonly aSecond: number;
}

/**
 * A run of the date at the pace of the view. The date is worked out from the one at which the run began, so no rounding
 * adds up. A run that comes to the start of the release or to its present is over, and time stands still from there on.
 */
export function runTo(known: Known, view: View, { from, pictures, aSecond }: Run): Moved {
  const { start, present } = known.release;
  const to = addSpan(from, timeCovered(view.pace, aSecond, pictures));
  const next = goTo(known, view, to);
  const way = compareDates(to, from);
  const isOver = way !== 0 && compareDates(next.view.date, way < 0 ? start : present) === 0;
  return isOver ? { ...next, view: { ...next.view, pace: STILL } } : next;
}

/**
 * The view with a pair for the ground, where that is in front and the view does not say it. It follows from the pair of
 * the stars at the date of the view, and is kept from there on, so that it stays the same as the date moves.
 */
function completed(known: Known, view: View): View {
  const { stars, ground: named } = view.angles;
  const way = named ? undefined : wayTo(known, view.chosen);
  const ground = way && sidesOf(known, view, lookingAmongStars(stars, way))?.ground;
  return ground ? withGroundPair(view, ground) : view;
}

/**
 * The view once its pin has taken up the place under the eye. It does where the chosen thing has the ground in front. Right
 * over a pole it takes up the pole, which no plate carries anywhere.
 */
function withPlaceTakenUp(known: Known, view: View): Moved {
  const picture = view.pin.follows === 'body' ? standOf(known, view) : undefined;
  const isOverIt = picture?.frame === 'ground' && lastOf(picture.subject.way).id === view.chosen;
  if (!isOverIt || !picture.ground || isOnGround(picture.subject.way)) return { view };
  const next: View = { ...view, pin: { ...view.pin, follows: 'place' } };
  if (isPole(picture.from)) return { view: next };
  return { view: next, takenUp: { of: picture.ground.body.id, view: next } };
}

/**
 * The view once it is known which plate carries a place that the pin took up. It is the view that would stand here if that
 * had been known from the start, however many pictures have gone by since.
 *
 * The answer changes nothing where the pin has let go of that place in the meantime.
 */
export function withPlate(known: Known, now: View, { of, view: then }: PlaceTakenUp, plate: string): View {
  const way = wayTo(known, then.chosen) ?? [];
  const body = way.find(({ id }) => id === of);
  const place = then.angles.ground;
  if (!body || !place) return now;
  const onPlate: View = { ...then, pin: { ...then.pin, rides: plate } };
  const start = withGroundPair(onPlate, pairNaming(onPlate, way, body, place));
  if (isLooking(now, then)) return { ...now, pin: start.pin, angles: start.angles };
  // An instant has set a pair anew since then. So the date goes the same way once more, and now with the plate.
  const [again, right] = [then, start].map(
    (view) => goTo(known, { ...view, width: now.width }, now.date).view,
  );
  if (!again || !right || !isLooking(now, again)) return now;
  return { ...now, pin: right.pin, angles: right.angles };
}

/** Whether two views look at the same thing from the same sides, to the last digit. */
function isLooking(view: View, other: View): boolean {
  const said = ({ chosen, pin, angles: { stars, ground } }: View) => {
    return JSON.stringify([chosen, pin.follows, pin.rides, stars, ground]);
  };
  return said(view) === said(other);
}

/**
 * The view on the other side of an instant. Where another frame or another ground comes in front, its pair is set from
 * the eye as it stands. Something on the ground is seen from straight above its own place, so there the eye cannot stay.
 * Where such a thing is chosen or stands in, the pairs wait for the way back.
 */
function overInstant(known: Known, view: View, next: View): View {
  const [picture, other] = [standOf(known, view), standOf(known, next)];
  if (!picture || !other || frontOf(picture) === frontOf(other)) return next;
  const waits = isOnGround(wayTo(known, next.chosen) ?? []) || isOverThing(picture) || isOverThing(other);
  return waits ? completed(known, next) : withSides(known, view, picture, next);
}

/** Whether a picture shows the ground, and is about a thing on it. */
function isOverThing({ frame, subject }: Stand): boolean {
  return frame === 'ground' && isOnGround(subject.way);
}

/** What holds still in a picture: the stars, or the ground of a body. */
function frontOf({ frame, ground }: Stand): string {
  return frame === 'ground' && ground ? ground.body.id : frame;
}
