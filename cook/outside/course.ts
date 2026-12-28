import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import { shareGone } from '../../contract/time/notches.ts';

/** So much light. The warmth is its kelvin times its watts, so that two lights are added up by adding both. */
export interface Glow {
  readonly watts: number;
  readonly warmth: number;
}

export const DARK: Glow = { watts: 0, warmth: 0 };

export interface Corner extends Glow {
  readonly at: ExactDate;
}

/**
 * Light by dates, in order. It goes evenly from each corner to the next, and jumps where two of them have one date.
 * Before the first it is as the first, and after the last as the last.
 */
export type Course = readonly Corner[];

/** What a course gives as a date comes, and what it gives from that instant on. The two differ where it jumps. */
function aroundDate(course: Course, date: ExactDate): readonly [before: Glow, from: Glow] {
  const first = course.findIndex(({ at }) => compareDates(at, date) >= 0);
  const next = course.findIndex(({ at }) => compareDates(at, date) > 0);
  const from = course.at(next < 0 ? -1 : Math.max(0, next - 1)) ?? DARK;
  if (first !== next) return [course[first] ?? DARK, from];
  const to = course[next];
  const between = to && next > 0 ? onTheLine(from as Corner, to, date) : from;
  return [between, between];
}

/** What there is at a date on the straight way from one corner to a later one. */
function onTheLine(from: Corner, to: Corner, date: ExactDate): Glow {
  const share = shareGone(from.at, to.at, date);
  return {
    watts: from.watts + share * (to.watts - from.watts),
    warmth: from.warmth + share * (to.warmth - from.warmth),
  };
}

/** The same light for as long as something is there. Before that and after it, all is dark. */
export function during(course: Course, { start, end }: Life): Course {
  const [, from] = aroundDate(course, start.date);
  const within = course.filter(({ at }) => {
    return compareDates(at, start.date) > 0 && (!end || compareDates(at, end.date) < 0);
  });
  const comes = [
    { at: start.date, ...DARK },
    { ...from, at: start.date },
  ];
  if (!end) return [...comes, ...within];
  const [before] = aroundDate(course, end.date);
  return [...comes, ...within, { ...before, at: end.date }, { at: end.date, ...DARK }];
}

/** The light of several courses together. */
export function together(courses: readonly Course[]): Course {
  const dates = courses.flatMap((course) => course.map(({ at }) => at)).sort(compareDates);
  return dates
    .filter((date, at) => at === 0 || compareDates(dates[at - 1] as ExactDate, date) < 0)
    .flatMap((at) => {
      const around = courses.map((course) => aroundDate(course, at));
      return [
        { at, ...sumOf(around.map(([before]) => before)) },
        { at, ...sumOf(around.map(([, from]) => from)) },
      ];
    });
}

function sumOf(glows: readonly Glow[]): Glow {
  return glows.reduce((sum, { watts, warmth }) => {
    return { watts: sum.watts + watts, warmth: sum.warmth + warmth };
  }, DARK);
}

/**
 * A course without the corners that hardly count. The one whose going changes the light least goes first, and so on, for
 * as long as none of the light is off by more than a share of what there is at its date. While a course is still too
 * long, corners go on leaving in the same order.
 */
export function simplified(course: Course, share: number, isTooLong: (course: Course) => boolean): Course {
  const brightest = Math.max(...course.map(({ watts }) => watts));
  let kept = course.map((corner, at) => ({ corner, at, cost: Number.POSITIVE_INFINITY }));
  /** How far off the light would be without one of the corners, from the kept one before it to the kept one after it. */
  const costAt = (place: number) => {
    const [before, after] = [kept[place - 1], kept[place + 1]];
    if (!before) return Number.POSITIVE_INFINITY;
    // Without the last one, the light stays as it is from the one before it on.
    const passed = course.slice(before.at + 1, after?.at);
    return Math.max(...passed.map((corner) => offBy(corner, before.corner, after?.corner, brightest)));
  };
  kept = kept.map((corner, place) => ({ ...corner, cost: costAt(place) }));
  while (kept.length > 1) {
    const cost = Math.min(...kept.map((corner) => corner.cost));
    if (cost > share && !isTooLong(kept.map(({ corner }) => corner))) break;
    const least = kept.findIndex((corner) => corner.cost === cost);
    kept.splice(least, 1);
    kept = kept.map((corner, place) => {
      return place === least - 1 || place === least ? { ...corner, cost: costAt(place) } : corner;
    });
  }
  return kept.map(({ corner }) => corner);
}

/**
 * How far a corner lies off the straight way from one to another, or off the one that stays, as a share of its own light. In the dark that is all of
 * it, and there a greater light still counts for more than a faint one.
 */
function offBy(corner: Corner, from: Corner, to: Corner | undefined, brightest: number): number {
  if (to && compareDates(from.at, to.at) === 0) return 0;
  const line = to ? onTheLine(from, to, corner.at) : from;
  const watts = Math.abs(line.watts - corner.watts);
  if (watts === 0 && line.warmth === corner.warmth) return 0;
  const warmth = Math.abs(line.warmth - corner.warmth);
  return Math.min(1, Math.max(watts / corner.watts, warmth / corner.warmth)) + watts / brightest;
}
