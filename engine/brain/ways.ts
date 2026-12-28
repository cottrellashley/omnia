import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { fixedAlong, fromParent } from './fixed.ts';
import { groundSeen, type Stand, seenIn } from './stand.ts';
import { bodyUnder, groundUnder, isOnGround, type Subject, subjectAt, type Way } from './tree.ts';
import { into, plus } from './vectors.ts';
import { leftSince } from './widths.ts';

/*
 * The ways through the tree that a picture is planned along. All that lies directly in the things on them is known. Of
 * everything beside them, only the outside is.
 *
 * One way leads to what the picture is about. After a click another one leads to what was chosen before, because the
 * picture still shows what lies in that. So at most two things are in detail at once.
 */

export interface Along {
  /** The picture as it stands, told along this way. */
  readonly stand: Stand;
  /** How many things on this way lie on the first one as well. */
  readonly from: number;
  /** How much still shows of what lies in the others: more than 0, and up to 1. */
  readonly share: number;
}

export function waysThrough(known: Known, view: View, stand: Stand): readonly [Along, ...Along[]] {
  const kept = wayKept(known, view, stand);
  return [{ stand, from: 0, share: 1 }, ...(kept ? [kept] : [])];
}

/** The way to what was chosen before the last click. It is left out where the first way leads through all of it. */
function wayKept(known: Known, { kept, width, date }: View, stand: Stand): Along | undefined {
  const share = kept ? leftSince(kept.since, width) : 0;
  const subject = kept && share > 0 ? subjectAt(known, kept.thing, date) : undefined;
  if (!subject) return undefined;
  const from = inCommon(subject.way, stand.subject.way);
  if (from === subject.way.length) return undefined;
  return { stand: standAlong(stand, subject, from, date), from, share };
}

/**
 * What stays in sight however far it stands in front, and how much of it: what the picture is about, and the body that
 * this lies on. What a click has kept does so too, for as much as still counts of that. So what was just chosen is seen
 * at once, and a click takes nothing away.
 */
export function staysInSight(
  known: Known,
  { kept, width, date }: View,
  { subject }: Stand,
): ReadonlyMap<Id, number> {
  const stays = new Map<Id, number>();
  const stay = (way: Way, share: number) => {
    for (const thing of [way.at(-1), bodyUnder(way)]) if (thing) stays.set(thing.id, share);
  };
  const share = kept ? leftSince(kept.since, width) : 0;
  if (kept && share > 0) stay(subjectAt(known, kept.thing, date)?.way ?? [], share);
  stay(subject.way, 1);
  return stays;
}

/** How many things two ways have in common, from the top of the tree down. */
export function inCommon(way: Way, other: Way): number {
  const fork = way.findIndex(({ id }, at) => id !== other[at]?.id);
  return fork < 0 ? way.length : fork;
}

/** The same picture, told along the way to something else. */
export function standAlong(stand: Stand, subject: Subject, from: number, date: ExactDate): Stand {
  const { eye, ground: other, ...rest } = stand;
  const { way } = subject;
  const fixed = fixedAlong(way);
  const places = stand.places.slice(0, from);
  for (let depth = places.length; depth < way.length && !isOnGround(way, depth); depth += 1) {
    const [thing, lies, parent] = [way[depth], fixed[depth], places[depth - 1]];
    if (!thing || !lies || !parent) break;
    places[depth] = plus(parent, into(eye, fromParent(thing, lies, date)));
  }
  const under = groundUnder(way, date);
  const middle = under && seenIn({ ...stand, places }, under.depth);
  const isSame = under !== undefined && under.body.id === other?.body.id;
  const ground = isSame ? other : middle && groundSeen(under, fixed, middle, eye, date);
  return { ...rest, eye, subject, fixed, places, ...(ground && { ground }) };
}
