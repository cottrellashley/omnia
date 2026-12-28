import type { Id } from '../../contract/names.ts';
import type { NameByDate } from '../../contract/things.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import type { Plan, ThingSeen } from '../plan/plan.ts';
import { drawnAt, type Extent, throughBall } from './perspective.ts';

/* What the things in a picture are called, and where a page can write that. */

/** A thing in the picture with its name. The page is told the same as `Named` in `engine/act/notices.ts`. */
export interface Called {
  readonly thing: Id;
  readonly name: string;
  readonly at: readonly [right: number, up: number];
  readonly radius: number;
  readonly strength: number;
}

const { atMost } = limits.pictures.names;

/** So far behind the front of a ball something still lies on it, in radii. The rest is rounded off. */
const ON_IT = 1e-3;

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
    const { thing, drawn, sign, rank } = seen;
    const at = drawnAt(extent, seen.at);
    const strength = seen.strength * (drawn === 'contents' ? sign : 1);
    const name = nameOn(date, known.outside(thing)?.names ?? []);
    if (!at || strength === 0 || name === undefined) return [];
    if (balls.some((ball) => ball !== seen && isBehind(extent, seen, at, ball))) return [];
    const radius = drawn === 'ball' || drawn === 'globe' ? radiusDrawn(extent, seen) : 0;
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

/** What something is called on a date. Where no name of it holds then, it goes by the first that it has. */
function nameOn(date: ExactDate, names: readonly NameByDate[]): string | undefined {
  const holds = names.find(({ start, end }) => {
    return (!start || compareDates(start.date, date) <= 0) && (!end || compareDates(date, end.date) < 0);
  });
  return (holds ?? names[0])?.name;
}

/**
 * Whether the line of sight to the middle of something goes through a ball before it comes there. Of a ball that is vastly
 * larger than the picture nobody can say to a width whether the eye is still over it or in it, so that makes no difference.
 */
function isBehind(
  extent: Extent,
  { at: [, , toward] }: ThingSeen,
  drawn: readonly [right: number, up: number],
  { at, radius }: ThingSeen,
): boolean {
  const [front, back] = throughBall(extent, drawn, at, radius) ?? [];
  if (front === undefined || back === undefined) return false;
  return front > toward + ON_IT * radius && extent.perspective * back < extent.width;
}

/** How large the disc of a ball is drawn, in widths. An eye close by sees no more of it than up to its horizon. */
function radiusDrawn({ perspective }: Extent, { at: [, , toward], radius }: ThingSeen): number {
  const away = 1 - perspective * toward;
  const over = away * away - (perspective * radius) ** 2;
  return over > 0 ? radius / Math.sqrt(over) : Number.MAX_VALUE;
}
