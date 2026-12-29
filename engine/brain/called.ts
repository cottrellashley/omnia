import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import { nameOn } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { type Plan, SIGN, type ThingSeen } from '../plan/plan.ts';
import { widthOfArrival } from './arrival.ts';
import { type Fixed, fixedAlong, fromParent } from './fixed.ts';
import { choose, inside } from './moves.ts';
import { drawnAt, type Extent, throughBall } from './perspective.ts';
import { placesAhead } from './places.ts';
import { atRest } from './rounds.ts';
import { HIGHEST } from './things.ts';
import { isOnGround, subjectAt, type Way } from './tree.ts';
import { lengthOf } from './vectors.ts';
import { widestOn } from './whole.ts';

/* What the things in a picture are called, and where a page can write that. */

/** A thing in the picture with its name. The page is told the same as `Named` in `engine/act/notices.ts`. */
export interface Called {
  readonly thing: Id;
  readonly name: string;
  readonly at: readonly [right: number, up: number];
  readonly radius: number;
  readonly strength: number;
}

/** A thing on the way to what a picture is about. The page is told the same as `Around` in `engine/act/notices.ts`. */
export interface CalledAround {
  readonly thing: Id;
  readonly name: string;
  readonly width: number;
  readonly isElsewhere?: true;
  readonly isOnGround?: true;
}

const { atMost } = limits.pictures.names;

/**
 * The names in a picture: that of what a click has picked, and then the others by their rank. Whatever has its middle
 * behind a ball has none. Neither has what the picture lies in, once its own mark is gone.
 */
export function calledIn(known: Known, plan: Plan, { picked }: Pick<View, 'picked'>): readonly Called[] {
  const { eye, things, date } = plan;
  if (!eye) return [];
  const extent: Extent = { width: 1, perspective: eye.perspective };
  // What is still coming out, or goes clear, hides nothing.
  const balls = things.filter(({ ball, strength }) => ball && strength === 1);
  const all = things.flatMap((seen) => {
    const { thing, drawn, sign, clear = 1, rank } = seen;
    const at = drawnAt(extent, seen.at);
    // A name goes with the ring that made room. Once a ball has lost its ring, it needs none for its name.
    const strength = seen.strength * (drawn === 'contents' ? sign : 1) * (1 - sign * (1 - clear));
    const name = nameOn(date, known.outside(thing)?.names ?? []);
    if (!at || strength === 0 || name === undefined) return [];
    if (balls.some((ball) => ball !== seen && isBehind(extent, seen, at, ball))) return [];
    const disc = drawn === 'ball' || drawn === 'globe' ? radiusDrawn(extent, seen) : 0;
    const radius = Math.max(disc, sign === 0 ? 0 : SIGN);
    return [
      {
        rank: thing === picked ? Number.POSITIVE_INFINITY : rank,
        called: { thing, name, at, radius, strength },
      },
    ];
  });
  return all
    .sort((one, other) => other.rank - one.rank)
    .slice(0, atMost)
    .map(({ called }) => called);
}

/**
 * What lies round the middle of a picture, from the root of the tree down: the way to the thing that the view is about, and
 * the places on the ground that a zoom in leads into, the largest first. All of it as far as it is there at the date. Each
 * has the name that it has then, and the width of the view that shows it as a flight does that has come to it.
 *
 * Where a zoom in goes on to another thing than the chosen one, the way to that is named.
 *
 * A planet does not lie round its moon. In a picture that is as wide as shows the planet whole, the moon is in the middle and
 * the planet is far beside it. So that one lies elsewhere.
 */
export function calledAround(known: Known, about: View): readonly CalledAround[] {
  const inner = inside(known, about);
  const view = (inner && choose(known, about, inner.thing)) ?? about;
  const { chosen, date } = view;
  const [{ smallest }, largest] = [known.release.ruler, widestOn(known, chosen, date)];
  const way = subjectAt(known, chosen, date)?.way ?? [];
  const { ways: places, isElsewhere } = placesAhead(known, view);
  const others = places.filter((place) => !way.some(({ id }) => id === place.at(-1)?.id));
  const farOut = farAlong(way, date);
  const steps = [
    ...way.map((_, depth) => ({ way: way.slice(0, depth + 1), leadsOn: farOut[depth + 1] ?? 0 })),
    ...others.map((way) => ({ way, leadsOn: isElsewhere ? Number.POSITIVE_INFINITY : 0 })),
  ];
  const all = steps.flatMap(({ way, leadsOn }) => {
    const { id, names, life } = way.at(-1) as Outside;
    const name = nameOn(date, names ?? []);
    if (name === undefined || !isThere(date, life)) return [];
    const width = widthOfArrival(way, date);
    if (width === 0) return [];
    const called: CalledAround = {
      thing: id,
      name,
      width: Math.min(largest, Math.max(smallest, width)),
      ...(leadsOn > width / 2 && { isElsewhere: true }),
      ...(isOnGround(way) && { isOnGround: true }),
    };
    return [called];
  });
  const onGround = all.filter(({ isOnGround }) => isOnGround);
  return [
    ...all.filter(({ isOnGround }) => !isOnGround),
    ...onGround.sort((one, other) => other.width - one.width),
  ];
}

/** How far out in space each thing on a way lies from the middle of what holds it. On a ground nothing lies out. */
function farAlong(way: Way, date: ExactDate): readonly number[] {
  const [fixed, rounds] = [fixedAlong(way), atRest(date)];
  return way.map((thing, depth) => lengthOf(fromParent(thing, fixed[depth] as Fixed, rounds)));
}

/**
 * Whether the line of sight to the middle of something goes through a ball before it comes there. Of a ball that is vastly
 * larger than the picture nobody can say to a width whether the eye is still over it or in it, so that makes no difference.
 *
 * What lies no further behind the front of a ball than something stands on it, lies on it.
 */
function isBehind(
  extent: Extent,
  { at: [, , toward] }: ThingSeen,
  drawn: readonly [right: number, up: number],
  { at, radius }: ThingSeen,
): boolean {
  const [front, back] = throughBall(extent, drawn, at, radius) ?? [];
  if (front === undefined || back === undefined) return false;
  return front > toward + HIGHEST * radius && extent.perspective * back < extent.width;
}

/** How large the disc of a ball is drawn, in widths. An eye close by sees no more of it than up to its horizon. */
function radiusDrawn({ perspective }: Extent, { at: [, , toward], radius }: ThingSeen): number {
  const away = 1 - perspective * toward;
  const over = away * away - (perspective * radius) ** 2;
  return over > 0 ? radius / Math.sqrt(over) : Number.MAX_VALUE;
}
