import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Kept, View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { fromMiddle, widthAt } from './perspective.ts';
import { middleOfSubject } from './round.ts';
import { HAIR, isLeft, isSameEye, released, sidesOf, withLeft, withSides } from './showing.ts';
import { joinOf, type Stand, seenIn, standOf } from './stand.ts';
import { ballUnder, isOnGround, type Subject, subjectAt, type Way } from './tree.ts';
import { NO_WAY } from './vectors.ts';
import { inCommon, standAlong, waysThrough } from './ways.ts';
import { GROUND_JOIN, leftSince, sizeOf } from './widths.ts';
import { withOwnSample } from './within.ts';

/*
 * What a click and a zoom make of a view. A drag is in `hand.ts`, and another date in `time.ts`. Each of them is a plain
 * function from one view to the next, and holds the rules of decision notes D-0025, D-0040, D-0041, D-0044, D-0047, D-0048
 * and D-0090.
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
  const width = widthOfClick(known, view, picture, subject);
  const { stars } = view.angles;
  const kept = keptAfter(known, view, picture, subject.way);
  const { kept: _, ...rest } = view;
  const next: View = {
    ...rest,
    chosen: id,
    ...(kept && { kept: { ...kept, since: kept.since * (width / view.width) } }),
    pin: { follows: 'body' },
    angles: { stars },
    width,
  };
  const angles = sidesOf(known, next, picture.eye);
  return angles && withLeft(known, withOwnSample(view, { ...next, angles }), picture);
}

/**
 * How wide a view is once it is about something else: as wide as the picture is at that. The ruler goes no further in at
 * once than what a click leaves over counts, and it stops at its ends.
 */
function widthOfClick({ release }: Known, { width, date }: View, picture: Stand, subject: Subject): number {
  const { smallest, largest } = release.ruler;
  const least = Math.max(picture.width / limits.pictures.leftOver.partOf, smallest);
  const anew = Math.min(Math.max(widthAtSubject(picture, subject, date), least), largest);
  return Math.abs(anew / width - 1) < HAIR ? width : anew;
}

/** How wide a picture is at something else. */
function widthAtSubject(picture: Stand, subject: Subject, date: ExactDate): number {
  const along = standAlong(picture, subject, inCommon(subject.way, picture.subject.way), date);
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
function keptAfter(known: Known, view: View, picture: Stand, next: Way): Kept | undefined {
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
 * A zoom to another width, as far as the ruler of the release goes. It gives nothing while it is not known what the view
 * is about, because nobody can say then whether it goes over the join. It is made once the page that says so is here.
 */
export function zoomTo(known: Known, view: View, width: number): View | undefined {
  const { smallest, largest } = known.release.ruler;
  const wide = Math.min(largest, Math.max(smallest, width));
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
