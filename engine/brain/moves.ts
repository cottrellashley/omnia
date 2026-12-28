import type { Id } from '../../contract/names.ts';
import type { Kept, View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { middleOfSubject } from './round.ts';
import { fromMiddle } from './shares.ts';
import { isLeft, isSameEye, released, sidesOf, withLeft, withSides } from './showing.ts';
import { joinOf, type Stand, standOf } from './stand.ts';
import { subjectAt, type Way } from './tree.ts';
import { NO_WAY } from './vectors.ts';
import { inCommon, waysThrough } from './ways.ts';
import { leftSince } from './widths.ts';

/*
 * What a click and a zoom make of a view. A drag is in `hand.ts`, and another date in `time.ts`. Each of them is a plain
 * function from one view to the next, and holds the rules of decision notes D-0025, D-0040, D-0041, D-0044, D-0047 and
 * D-0048.
 *
 * None changes what another one sets. The width is changed by a zoom alone, and the date by another date or a run of it.
 * What is chosen is changed by a click, and by a drag that takes a thing on the ground out of the picture.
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
  if (!picture) return undefined;
  const { stars } = view.angles;
  const next: View = { ...withChosen(known, view, picture, id), pin: { follows: 'body' }, angles: { stars } };
  const angles = sidesOf(known, next, picture.eye);
  return angles && withLeft(known, { ...next, angles }, picture);
}

/** A view with another thing chosen, and with what stays in detail. */
function withChosen(known: Known, { kept: earlier, ...view }: View, picture: Stand, id: Id): View {
  const kept = keptAfter(known, { ...view, ...(earlier && { kept: earlier }) }, picture, id);
  return { ...view, chosen: id, ...(kept && { kept }) };
}

/** Two things are as near to the middle of the picture where they are by less than this, in widths. */
const AS_NEAR = 1e-6;

/**
 * What stays in detail once another thing is chosen: what was chosen before, or what an earlier click has kept. Of the
 * two it is the one that is seen nearer to the middle of the picture, and the later one where both are as near. Where the
 * earlier one lies in the other, the way to it leads through that, so both stay. What the new choice lies in is in detail
 * anyway.
 */
function keptAfter(known: Known, view: View, picture: Stand, id: Id): Kept | undefined {
  const { chosen: thing, kept: earlier, width: since, date } = view;
  const next = subjectAt(known, id, date)?.way ?? [];
  const [, other] = waysThrough(known, view, picture);
  const { way } = picture.subject;
  const last = leadsThrough(next, way) ? undefined : { thing, since };
  if (!earlier || !other || leadsThrough(next, other.stand.subject.way)) return last;
  const [far, further] = [other.stand, picture].map((stand) => {
    return fromMiddle(middleOfSubject(stand, date) ?? NO_WAY);
  }) as [number, number];
  if (last && far > further - AS_NEAR * since && !leadsThrough(other.stand.subject.way, way)) return last;
  // What both ways lead through was shown in full until now. So it is again, as of this click.
  const isShared = other.from > inCommon(other.stand.subject.way, next);
  return isShared ? { thing: earlier.thing, since } : earlier;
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
  if (view.width < join === isGround) return letGo({ ...view, width: wide }, isGround);
  // The two sides of the join are as close as two widths can be.
  const inside = join * (1 - 2 ** -53);
  const [last, first] = isGround ? [join, inside] : [inside, join];
  const across = overWidth(known, { ...view, width: last }, { ...released(view), width: first });
  return letGo({ ...across, width: wide }, isGround);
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
