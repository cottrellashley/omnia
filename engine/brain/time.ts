import type { Id } from '../../contract/names.ts';
import { compareDates, type ExactDate, rightBefore } from '../../contract/time/dates.ts';
import { isByFlow, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { dateOf, isOverAt, type Run, secondsByFlow } from './clock.ts';
import { flownTo, paceOf } from './flow.ts';
import { instantsBetween } from './instants.ts';
import { isSamePair, pairNaming, sidesOf, withGroundPair, withSides } from './showing.ts';
import { joinOf, lookingAmongStars, type Stand, standOf } from './stand.ts';
import { isOnGround, lastOf, subjectAt, wayTo } from './tree.ts';
import { isPole } from './vectors.ts';

/* What another date makes of a view, and what a run of the date does. */

/**
 * A view after the date has moved.
 *
 * Another date gives nothing in its place while it is not known what the view is about, at any date on the way there.
 * The view then keeps its date, and whoever asked for the other one asks again once the page is here.
 */
export interface Moved {
  readonly view: View;
  /** The place that the pin took up on the way, if it did. Until somebody says what carries it, it rides no plate. */
  readonly takenUp?: PlaceTakenUp;
  /** Whether the date went over an instant at which something else can come in front, at this width or at another. */
  readonly isOver?: boolean;
}

/** A place under the eye that a pin has taken up. Only the pages of a map can say which plate carries it. */
export interface PlaceTakenUp {
  /** An explicit request to follow land may use the moving outlines at the end of a dated transition. */
  readonly latest?: true;
  /** Before the hand moved, this plate held the pin. Keep it only if an outline still contains the new place. */
  readonly prefer?: string;
  /** While one point is held under the wheel, use the outline on which that gesture began. */
  readonly aimedOn?: ExactDate;
  /** The body on whose ground it lies. */
  readonly of: Id;
  /** The view as the pin took it up. Its ground pair is the longitude and the latitude of the place at its date. */
  readonly view: View;
  /**
   * From where the date has set out since then, each time that it went over an instant at which something else can come in
   * front. There the pairs are set from the eye as it stands, so it counts how wide the picture was.
   */
  readonly from?: readonly Pick<View, 'date' | 'width'>[];
}

/** The place whose plate is still to be said, once the date has moved on from a view. */
export function placeAfter(
  place: PlaceTakenUp | undefined,
  { date, width }: View,
  { takenUp, isOver }: Moved,
): PlaceTakenUp | undefined {
  if (takenUp || !place || !isOver) return takenUp ?? place;
  return { ...place, from: [...(place.from ?? []), { date, width }] };
}

/**
 * Another date, as far as the release goes. What is in front changes only at an instant at which something starts, ends or
 * changes. Where the eye stands over the ground of the chosen body, the pin takes up the place under it. From then on that
 * place stays there, until a click, a drag or a zoom over the join lets go of it.
 *
 * It gives nothing while it is not known what the view is about on both sides of every such instant. The page of its
 * parent is enough for a thing that was just clicked, for as long as the date stays between its start and its end.
 */
export function goTo(known: Known, view: View, date: ExactDate): Moved | undefined {
  const to = inRelease(known, date);
  const way = compareDates(to, view.date);
  if (way === 0) return { view };
  if (!subjectAt(known, view.chosen, view.date)) return undefined;
  // Which sides the pairs name follows from how everything lies at a date, however fast that runs. So a run comes to the
  // same view as one step to its last date.
  let now = withPlaceTakenUp(known, completed(known, { ...view, pace: STILL }));
  for (const instant of instantsBetween(known, view.chosen, view.date, to)) {
    const earlier = rightBefore(instant);
    const [last, first] = way > 0 ? [earlier, instant] : [instant, earlier];
    const [before, there] = [last, first].map((date) => ({ ...now.view, date })) as [View, View];
    const over = overInstant(known, before, there);
    if (!over) return undefined;
    const isOver = now.isOver || over !== there || joinOf(known, before) !== joinOf(known, there);
    now = { ...now, ...withPlaceTakenUp(known, over), ...(isOver && { isOver }) };
  }
  return { ...now, view: { ...now.view, date: to, pace: view.pace } };
}

/** The nearest date in the release. */
function inRelease({ release: { start, present } }: Known, date: ExactDate): ExactDate {
  if (compareDates(date, start) < 0) return start;
  return compareDates(date, present) > 0 ? present : date;
}

/**
 * A run of the date, at the pace that was set or by the flow. The date is worked out from the one at which the run began,
 * so no rounding adds up. Which flow counts goes by what is chosen and by the width, so where one of them changes, a run
 * by the flow begins anew. A run that comes to the start of the release or to its present is over, and time stands still
 * from there on.
 *
 * While the flow comes in after another pace, the date goes on by what is left of that one, and by the flow from there.
 *
 * It gives nothing where another date does not. The view waits at its date, and the pictures go on to count. So once the
 * page is here, the run comes to the date at which it would be.
 */
export function runTo(known: Known, view: View, run: Run): Moved | undefined {
  const pace = paceOf(known, { ...view, date: run.from });
  const next = goTo(known, view, dateAfter(known, view, run));
  if (!next || !isOverAt(next.view.date, pace, known.release)) return next;
  return { ...next, view: { ...next.view, pace: STILL } };
}

/** The date that a run comes to at the pace of a view, or by the flow of what it shows. */
export function dateAfter(known: Known, view: View, run: Run): ExactDate {
  const { release } = known;
  if (run.change?.rest) return dateOf(run, STILL, release);
  if (!isByFlow(view.pace)) return dateOf(run, view.pace, release);
  const seconds = secondsByFlow(run);
  const from = { ...view, date: dateOf(run, STILL, release) };
  return flownTo(known, from, view.pace === 'flow back' ? -seconds : seconds);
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
 * had been known from the start, however many pictures have gone by since. So the date goes the same way once more, and now
 * with the plate, through pictures as wide as they were then. On that way the plate moves the eye, and each instant sets
 * the pairs from the eye as it stands.
 *
 * The answer changes nothing where the pin has let go of that place in the meantime. Nor does it while a page of that way
 * is not here. The pin then rides no plate yet, and whoever asked gives the answer again once the page has come.
 */
export function withPlate(
  known: Known,
  now: View,
  { of, view: then, from = [] }: PlaceTakenUp,
  plate: string,
): View {
  const way = wayTo(known, then.chosen) ?? [];
  const body = way.find(({ id }) => id === of);
  const place = then.angles.ground;
  const hasLetGo = now.chosen !== then.chosen || now.pin.follows !== 'place' || now.pin.rides !== undefined;
  if (!body || !place || hasLetGo) return now;
  const onPlate: View = { ...then, pin: { ...then.pin, rides: plate } };
  const start = withGroundPair(onPlate, pairNaming(onPlate, way, body, place));
  const [again, right] = [then, start].map((view) => {
    return [...from, now].reduce<View | undefined>((at, { date, width }) => {
      const next = at && goTo(known, at, date);
      return next && { ...next.view, width };
    }, view);
  });
  const [named, expected] = [now.angles.ground, again?.angles.ground];
  // The ground pair alone says whether the pin still holds that place. A way there and back over the start or the end of a
  // ground sets the pair of the stars anew.
  if (!right || !named || !expected || !isSamePair(named, expected)) return now;
  return { ...now, pin: right.pin, angles: right.angles };
}

/**
 * The view on the other side of an instant. Where another frame or another ground comes in front, its pair is set from
 * the eye as it stands. Something on the ground is seen from straight above its own place, so there the eye cannot stay.
 * Where such a thing is chosen or stands in, the pairs wait for the way back.
 *
 * It gives nothing while it is not known on either side what the view is about.
 */
function overInstant(known: Known, view: View, next: View): View | undefined {
  const [picture, other] = [standOf(known, view), standOf(known, next)];
  if (!picture || !other) return undefined;
  if (frontOf(picture) === frontOf(other)) return next;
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
