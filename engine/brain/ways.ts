import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { fixedAlong, fromParent, sizeAt } from './fixed.ts';
import { placesUnder } from './places.ts';
import { groundSeen, type Stand, seenIn } from './stand.ts';
import { bodyUnder, groundUnder, isOnGround, lastOf, type Subject, subjectAt, type Way } from './tree.ts';
import { into, plus } from './vectors.ts';
import { GROUND_JOIN, leftSince } from './widths.ts';

/*
 * The ways through the tree that a picture is planned along. All that lies directly in the things on them is known. Of
 * everything beside them, only the outside is.
 *
 * One way leads to what the picture is about. After a click another one leads to what was chosen before, because the
 * picture still shows what lies in that. So at most two globes are in detail at once.
 *
 * Over a ground there is one more for each place that has the middle of the picture in it. So whoever only zooms in sees
 * what lies in a town, as if the town had been chosen.
 */

export interface Along {
  /** The picture as it stands, told along this way. */
  readonly stand: Stand;
  /** How many things on this way lie on another one as well, which comes before it. */
  readonly from: number;
  /** How much shows of what lies in the others: more than 0, and up to 1. */
  readonly share: number;
  /** Whether it leads to a place that nobody has chosen, because the middle of the picture lies in that. */
  readonly isUnder?: true;
}

/** The way to what the picture is about, and that to what was chosen before the last click. */
export function waysThrough(known: Known, view: View, stand: Stand): readonly [Along, ...Along[]] {
  const kept = wayKept(known, view, stand);
  return [{ stand, from: 0, share: 1 }, ...(kept ? [kept] : [])];
}

/**
 * The ways to the places that have the middle of the picture in them, each after those to all that the place lies in. They
 * lie on the grounds that the other ways lead to. What a click has kept lies on a ground that is on its way out, and so do
 * the places on that.
 */
export function waysUnder(
  known: Known,
  ways: readonly [Along, ...Along[]],
  date: ExactDate,
): readonly Along[] {
  // Two ways over one ground have the same places under the middle.
  const places = new Map(ways.flatMap((along) => placesAlong(known, along, date)));
  for (const { id } of ways[0].stand.subject.way) places.delete(id);
  return [...places.values()];
}

/** One is there only while the view is so close to the place that something in it may have come out. */
function placesAlong(
  known: Known,
  { stand, from, share }: Along,
  date: ExactDate,
): readonly (readonly [Id, Along])[] {
  const { ground, width } = stand;
  if (!ground) return [];
  const left = ground.depth < from ? 1 : share;
  return placesUnder(known, stand, date).flatMap((under): (readonly [Id, Along])[] => {
    const { way } = under;
    const place = lastOf(way);
    if (width >= GROUND_JOIN * sizeAt(place, date)) return [];
    const along = standAlong(stand, { state: 'there', way }, inCommon(way, stand.subject.way));
    return [[place.id, { stand: along, from: way.length - 1, share: left * under.share, isUnder: true }]];
  });
}

/** The way to what was chosen before the last click. It is left out where the first way leads through all of it. */
function wayKept(known: Known, { kept, width, date }: View, stand: Stand): Along | undefined {
  const share = kept ? leftSince(kept.since, width) : 0;
  const subject = kept && share > 0 ? subjectAt(known, kept.thing, date) : undefined;
  if (!subject) return undefined;
  const from = inCommon(subject.way, stand.subject.way);
  if (from === subject.way.length) return undefined;
  return { stand: standAlong(stand, subject, from), from, share };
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
export function standAlong(stand: Stand, subject: Subject, from: number): Stand {
  const { eye, ground: other, ...rest } = stand;
  const { rounds } = rest;
  const { way } = subject;
  const fixed = fixedAlong(way);
  const places = stand.places.slice(0, from);
  for (let depth = places.length; depth < way.length && !isOnGround(way, depth); depth += 1) {
    const [thing, lies, parent] = [way[depth], fixed[depth], places[depth - 1]];
    if (!thing || !lies || !parent) break;
    places[depth] = plus(parent, into(eye, fromParent(thing, lies, rounds)));
  }
  const under = groundUnder(way, rounds.date);
  const middle = under && seenIn({ ...stand, places }, under.depth);
  const isSame = under !== undefined && under.body.id === other?.body.id;
  const ground = isSame ? other : middle && groundSeen(under, fixed, middle, eye, rounds, stand.width);
  return { ...rest, eye, subject, fixed, places, ...(ground && { ground }) };
}
