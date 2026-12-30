import type { Id } from '../../contract/names.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { Kept, View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { waitingIn } from './access.ts';
import { ballAt } from './balls.ts';
import { fromMiddle, widthAt } from './perspective.ts';
import { placesAhead } from './places.ts';
import { middleOfSubject } from './round.ts';
import { HAIR, isLeft, isSameEye, isSamePair, released, sidesFor, withLeft, withSides } from './showing.ts';
import { joinOf, type Stand, seenIn, standOf } from './stand.ts';
import { ballUnder, isOnGround, lastOf, type Subject, subjectAt, type Way, wayTo } from './tree.ts';
import { NO_WAY } from './vectors.ts';
import { inCommon, standAlong, waysThrough } from './ways.ts';
import { wideOn, widestOn } from './whole.ts';
import { GROUND_JOIN, leftSince, sizeOf } from './widths.ts';
import { withOwnSample } from './within.ts';

/*
 * What a click and a zoom make of a view. A drag is in `hand.ts`, and another date in `time.ts`. Each of them is a plain
 * function from one view to the next, and holds the rules of decision notes D-0025, D-0040, D-0041, D-0044, D-0047,
 * D-0048, D-0090, D-0101 and D-0245.
 *
 * None changes what another one sets. The width is changed by a zoom, and the date by another date or a run of it. What is
 * chosen is changed by a click, and by a drag that takes a thing on the ground out of the picture. In perspective a click
 * measures the width anew as well, at the thing that it chooses.
 *
 * A move gives nothing while a page is not here that it needs: the one that says what the view is about. The view then
 * stays as it is, and whoever asked for the move makes it once that page has come. Made without the page, it would leave
 * a pair of angles as it was where that has to be set, and nothing would set it later.
 */

/**
 * A click. Another thing is chosen from then on, and the picture stays as it is.
 *
 * It gives nothing while the pages that say where the thing lies are not held, or where the view has no picture yet. It is
 * then made once they are here. What can be seen in a picture can always be chosen at once, because those pages are held
 * for the picture already.
 */
export function choose(known: Known, view: View, id: Id): View | undefined {
  if (id === view.chosen) return view;
  const picture = standOf(known, view);
  const subject = subjectAt(known, id, view.date);
  if (!picture || !subject || subject.way.length === 0) return undefined;
  const kept = keptAfter(known, view, picture, subject.way);
  return aboutElse(known, view, picture, id, widthOfClick(known, view, picture, subject), kept);
}

/**
 * The view once it is about something else, at some width. It shows the picture as that stands, so what the two differ by
 * is left over.
 */
export function aboutElse(
  known: Known,
  view: View,
  picture: Stand,
  id: Id,
  width: number,
  kept: Kept | undefined,
): View | undefined {
  const { kept: _, ...rest } = view;
  const next: View = {
    ...rest,
    chosen: id,
    ...(kept && { kept: { ...kept, since: kept.since * (width / view.width) } }),
    pin: { follows: 'body' },
    angles: { stars: view.angles.stars },
    width,
  };
  const angles = sidesFor(known, next, picture);
  return angles && withLeft(known, withOwnSample(view, { ...next, angles }), picture);
}

/**
 * A flight goes over to another thing. That is a click after which the view is as wide as before, because the flight says
 * how wide it is. What the two pictures differ by is left over. Where a flight goes over, that is next to nothing.
 *
 * It may lead to the chosen thing itself, which lies on a ground and is out of the middle since a drag. Then the eye goes
 * back to that.
 */
export function goOver(known: Known, view: View, id: Id): View | undefined {
  const picture = standOf(known, view);
  const subject = subjectAt(known, id, view.date);
  if (!picture || !subject || subject.way.length === 0) return undefined;
  const isAside = view.pin.follows === 'place' && isOnGround(subject.way);
  if (id === view.chosen && !isAside) return view;
  return aboutElse(known, view, picture, id, view.width, keptAfter(known, view, picture, subject.way));
}

/** A view after a step in. */
export interface SteppedIn {
  readonly view: View;
  /**
   * How many times as wide the view counts from then on, because it is about something else. It is 1 where it is not. What
   * a hand still has to go counts anew by as much.
   */
  readonly times: number;
}

/**
 * A step in, to another width as the view counts it now. It goes to the thing that a click has picked, where that lies near
 * enough. That is the chosen one from then on, so the picture closes in on it.
 *
 * Where nothing was picked and the chosen thing is no ball, a zoom would go into its middle for ever. So it goes to what
 * `inside` says.
 *
 * While a page is not here that says where the other thing lies, the view stays about what it is about.
 */
export function stepIn(known: Known, view: View, width: number): SteppedIn | undefined {
  const picked = view.picked === view.chosen ? undefined : view.picked;
  const inner = picked === undefined ? inside(known, view) : undefined;
  const isOver = inner !== undefined && width < inner.width;
  // It takes a ball right where its ground comes in front, so that the number of steps on the way changes nothing.
  const from = isOver ? zoomTo(known, view, Math.min(view.width, inner.width)) : view;
  if (!from) return undefined;
  const to = isOver ? inner.thing : picked !== undefined && isNear(known, view, picked) ? picked : undefined;
  const next = to === undefined ? undefined : choose(known, from, to);
  const times = next ? next.width / from.width : 1;
  const stepped = zoomTo(known, next ? withoutPick(next) : from, width * times);
  return stepped && { view: stepped, times };
}

/** A view in which nothing is picked. */
export function withoutPick({ picked: _, ...view }: View): View {
  return view;
}

/**
 * Whether something lies near enough for a zoom to go to it: not many times as far from the eye as the middle of the
 * picture, and not many pictures aside.
 */
function isNear(known: Known, view: View, id: Id): boolean {
  const { date } = view;
  const picture = standOf(known, view);
  const subject = subjectAt(known, id, date);
  if (!picture || !subject || subject.way.length === 0) return false;
  const along = standAlong(picture, subject, inCommon(subject.way, picture.subject.way));
  const middle = middleOfSubject(along, date);
  const { timesAsFar } = limits.pictures.picked;
  return (
    middle !== undefined &&
    widthOnWay(along, subject.way.length - 1, date) <= timesAsFar * picture.width &&
    fromMiddle(picture, middle) <= timesAsFar
  );
}

/** What a zoom in goes to, and the width below which the view is about that. */
interface Inside {
  readonly thing: Id;
  readonly width: number;
}

/**
 * What a zoom into the chosen thing goes to, where that is no ball. It is the ball in its middle, as the ground of that
 * comes in front. In the middle of a system that is the star.
 *
 * In the middle of a galaxy, and of the whole, lies none. There a zoom leads home, from the first step in on, as long as
 * that lies in the chosen thing and near enough. So whoever watches the whole from its first instant on and then zooms in
 * comes to where the story goes on, and not into empty space. It may not be there yet at the date. The picture is about what
 * stands in for it then. What a click left over makes no difference to how near it is, so that it does not matter either in
 * how many steps somebody comes there.
 *
 * Whoever comes back from far away to the ball of the first view is led home as well. Only where the eye comes over the same
 * place on it as the view names already, that place stays.
 */
export function inside(known: Known, { away: _, ...view }: View): Inside | undefined {
  const { chosen, date } = view;
  const { way = [] } = subjectAt(known, chosen, date) ?? {};
  const thing = way.at(-1);
  if (!thing || isOnGround(way)) return undefined;
  if (ballAt(thing, date)) {
    const isBack = chosen !== known.release.firstView.chosen || isCloseBy() || comesBack(known, view);
    const home = isBack ? chosen : homeAt(known, date);
    return home === chosen ? undefined : { thing: home, width: Number.POSITIVE_INFINITY };
  }
  const ball = thing.id === chosen ? joinIn(thing) : undefined;
  if (ball) return ball;
  const home = homeAt(known, date);
  const [own, other] = [wayTo(known, chosen), wayTo(known, home)];
  const isIn = own && other && home !== chosen && leadsThrough(other, own);
  return isIn && isNear(known, view, home) ? { thing: home, width: Number.POSITIVE_INFINITY } : undefined;

  /** Whether the ground is in front already, or nobody knows. */
  function isCloseBy(): boolean {
    return view.width < (joinOf(known, view) ?? Number.POSITIVE_INFINITY);
  }

  function joinIn(thing: Outside): Inside | undefined {
    const children: readonly Child[] = (thing.inside && known.children(thing.inside)) || [];
    for (const { outside } of children) {
      if (!isInMiddle(outside) || !isThere(date, outside.life)) continue;
      const ball = ballAt(outside, date);
      const found = ball ? { thing: outside.id, width: GROUND_JOIN * ball.radius } : joinIn(outside);
      if (found) return found;
    }
    return undefined;
  }
}

/**
 * Where the story of a release goes on: at the place on the ground that its first view leads into. While that is not there
 * at a date, or no page here says so, it is what the first view is about.
 */
function homeAt(known: Known, date: ExactDate): Id {
  const { firstView, navigation } = known.release;
  const own = wayTo(known, firstView.chosen);
  if (!own) return firstView.chosen;
  // An automatic step and a width flight follow the same open part of the
  // route as a rewind. Trying to choose the closed child would cancel both.
  const wait = navigation && waitingIn(navigation, { date }, own);
  if (wait) return wait.chosen;
  if (isOnGround(own)) return firstView.chosen;
  const onIt = placesAhead(known, firstView).ways.filter((way) => way.length === own.length + 1);
  const [place] = onIt.map(lastOf).sort((one, other) => other.rank - one.rank);
  return place && isThere(date, place.life) ? place.id : firstView.chosen;
}

/** Whether an eye that comes in from the stars has the same place under it as the view names already. */
function comesBack(known: Known, view: View): boolean {
  const { ground } = view.angles;
  const join = joinOf(known, view);
  if (!ground || join === undefined) return false;
  const there = zoomTo(known, view, join * (1 - 2 ** -53))?.angles.ground;
  return there !== undefined && isSamePair(ground, there);
}

/** Whether something lies in the middle of what it is in. */
function isInMiddle({ place }: Outside): boolean {
  return !place || ('point' in place && place.point.every((part) => part === 0));
}

/**
 * How wide a view is once it is about something else: as wide as the picture is at that. The ruler goes no further in at
 * once than what a click leaves over counts, and it stops at its ends.
 */
function widthOfClick(known: Known, { width, date }: View, picture: Stand, subject: Subject): number {
  const { smallest } = known.release.ruler;
  const largest = widestOn(known, lastOf(subject.way).id, date);
  const least = Math.max(picture.width / limits.pictures.leftOver.partOf, smallest);
  const anew = Math.min(Math.max(widthAtSubject(picture, subject, date), least), largest);
  return Math.abs(anew / width - 1) < HAIR ? width : anew;
}

/** How wide a picture is at something else. */
function widthAtSubject(picture: Stand, subject: Subject, date: ExactDate): number {
  const along = standAlong(picture, subject, inCommon(subject.way, picture.subject.way));
  return widthOnWay(along, subject.way.length - 1, date);
}

/** How wide a picture is at a thing on its way, or at the body on whose ground that lies. */
function widthOnWay(stand: Stand, depth: number, date: ExactDate): number {
  const way = stand.subject.way.slice(0, depth + 1);
  const at = seenIn(
    stand,
    way.findLastIndex((_, at) => !isOnGround(way, at)),
  );
  return at ? widthAt(stand, at, ballUnder(way, date)?.radius ?? 0) : stand.width;
}

/** Two things are as near to the middle of the picture where they are by less than this, in widths. */
const AS_NEAR = 1e-6;

/**
 * What stays in detail once another thing is chosen: what was chosen before, or what an earlier click has kept. Of the
 * two it is the one that the picture shows anything of. Where it does so of both, it is the one that is drawn nearer to
 * the middle, and the later one where both are as near. Where the earlier one lies in the other, the way to it leads
 * through that, so both stay. What the new choice lies in is in detail anyway.
 */
export function keptAfter(known: Known, view: View, picture: Stand, next: Way): Kept | undefined {
  const { chosen: thing, kept: earlier, width: since, date } = view;
  const [, other] = waysThrough(known, view, picture);
  const { way } = picture.subject;
  const last = leadsThrough(next, way) ? undefined : { thing, since };
  if (!earlier || !other || leadsThrough(next, other.stand.subject.way)) return last;
  if (last && !leadsThrough(other.stand.subject.way, way)) {
    const [isShown, wasShown] = [picture, other.stand].map((stand) => isInDetail(stand, next, date));
    const [far, further] = [picture, other.stand].map((stand) => {
      return fromMiddle(picture, middleOfSubject(stand, date) ?? NO_WAY);
    }) as [number, number];
    if (isShown === wasShown ? further >= far - AS_NEAR : isShown) return last;
  }
  // What both ways lead through was shown in full until now. So it is again, as of this click.
  const isShared = other.from > inCommon(other.stand.subject.way, next);
  return isShared ? { thing: earlier.thing, since } : earlier;
}

/** Whether a picture is so close to anything on its way that it shows what lies in that. What another way shows is left out. */
function isInDetail(stand: Stand, other: Way, date: ExactDate): boolean {
  const { way } = stand.subject;
  const from = inCommon(way, other);
  return way.some((thing, depth) => {
    return depth >= from && widthOnWay(stand, depth, date) < GROUND_JOIN * sizeOf(thing);
  });
}

/** Whether a way leads through all of another one. */
function leadsThrough(way: Way, other: Way): boolean {
  return inCommon(other, way) === other.length;
}

/**
 * A zoom to another width, as far as the ruler goes on the date. It gives nothing while it is not known what the view is
 * about, because nobody can say then whether it goes over the join. It is made once the page that says so is here.
 */
export function zoomTo(known: Known, view: View, width: number): View | undefined {
  const { smallest } = known.release.ruler;
  const wide = Math.min(widestOn(known, view.chosen, view.date), Math.max(smallest, width));
  const join = joinOf(known, view);
  if (join === undefined) return undefined;
  const isGround = wide < join;
  if (view.width < join === isGround) return letGo(withOwnSample(view, { ...view, width: wide }), isGround);
  // The two sides of the join are as close as two widths can be.
  const inside = join * (1 - 2 ** -53);
  const [last, first] = isGround ? [join, inside] : [inside, join];
  const across = overWidth(known, { ...view, width: last }, { ...released(view), width: first });
  return letGo(withOwnSample(view, { ...across, width: wide }), isGround);
}

/**
 * When somebody explicitly follows a point and the globe has shrunk into the stars, set the stellar
 * direction from that point at the join. A descent therefore meets the same place at the new date.
 */
export function facingPlace(known: Known, view: View): View {
  if (view.pin.follows !== 'place' || !view.angles.ground || view.angles.sample) return view;
  const join = joinOf(known, view);
  if (!join || view.width < join) return view;
  const inside = { ...view, width: join * (1 - 2 ** -53) };
  const picture = standOf(known, inside);
  return picture?.ground?.body.id === view.chosen ? withSides(known, inside, picture, view) : view;
}

/** A view, and how wide it is on a date on which the whole is at its largest, where that is not the same. */
export interface Widened {
  readonly view: View;
  readonly inFull?: number;
}

/**
 * A view whose date has moved, as wide as it is by then. Only a whole of another size makes it wider or narrower. That is no
 * zoom of a hand, so what a click left over, and what it kept, counts as much as before. It gives nothing where a zoom
 * would not.
 */
export function widened(known: Known, view: View, from: ExactDate, before?: number): Widened | undefined {
  const { width, inFull } = wideOn(known, { ...view, date: from }, view.date, before);
  const next = width === view.width ? view : zoomTo(known, leftAsMuch(view, width / view.width), width);
  return next && { view: next, ...(inFull !== undefined && { inFull }) };
}

/** A view of which as much is left over once it is so many times as wide as it is now of this one. */
function leftAsMuch({ away, kept, ...view }: View, times: number): View {
  const { since, before } = away ?? { since: 0 };
  return {
    ...view,
    ...(away && {
      away: { ...away, since: since * times, ...(before !== undefined && { before: before * times }) },
    }),
    ...(kept && { kept: { ...kept, since: kept.since * times } }),
  };
}

/**
 * The view on the other side of the width at which the ground comes in front. The picture is the same on both sides, so
 * what a pair of angles cannot say is left over, and counts anew. That is the way over the ground to a thing on it. It is
 * also which way is up, where the eye stands right over a pole of what stands in for the chosen thing.
 */
function overWidth(known: Known, view: View, next: View): View {
  const picture = standOf(known, view);
  if (!picture) return next;
  const after = withSides(known, view, picture, next);
  const other = standOf(known, after);
  return other && isSameEye(other.eye, picture.eye) ? after : withLeft(known, after, picture);
}

/**
 * What a click left over, and what it kept in detail, is let go once nothing of it counts any more. Coming back to that
 * width does not bring it back. Among the stars the eye has no way to go over a ground, so there it has to move or turn
 * the picture to count.
 */
function letGo(view: View, isGround: boolean): View {
  const { away, kept, ...rest } = view;
  const isAway = away && leftSince(away.since, view.width) > 0 && (isGround || isLeft(away));
  const isKept = kept && leftSince(kept.since, view.width) > 0;
  return { ...rest, ...(isAway && { away }), ...(isKept && { kept }) };
}
