import type { ShareByDate } from '../../contract/amounts.ts';
import {
  addSpan,
  compareDates,
  compareSpans,
  type ExactDate,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import type { Life } from '../../contract/time/life.ts';

/*
 * A crowd that is there by shares, as something that comes and goes.
 *
 * A stay never changes. So where more and more of a crowd is there, it comes in quarters, and each quarter on a date of its
 * own. Every line and every grove has another date for the same quarter, by a number that it has by chance. So no street
 * fills in one night, and all of a city together has the share that the recipe gives, on every date.
 */

export const QUARTERS = 4;

/** For how long just so many quarters are there, from 1 up to 4. */
export interface QuartersThere {
  readonly many: number;
  readonly life: Life;
}

/** From one date on so many quarters are there. Without a date, that is from the start. */
interface Change {
  readonly from?: DateWithDoubt;
  readonly many: number;
}

/** How many quarters are there, one stretch of dates after the other. `chance` is from 0 up to less than 1. */
export function quartersThere(
  there: readonly ShareByDate[] | undefined,
  life: Life,
  chance: number,
): readonly QuartersThere[] {
  if (!there) return [{ many: QUARTERS, life }];
  const changes = there.flatMap((key, at) => {
    const before = there[at - 1];
    return before ? onTheWay(before, key, chance) : [{ many: manyBy(key.share, chance) }];
  });
  return changes.flatMap(({ from, many }, at) => {
    const until = changes[at + 1]?.from;
    const start = from && isLater(from, life.start) ? from : life.start;
    const end = until && (!life.end || isLater(life.end, until)) ? until : life.end;
    if (many === 0 || (end && !isLater(end, start))) return [];
    return [{ many, life: { start, ...(end && { end }) } }];
  });
}

/** For how long one of the quarters is there, which has so many others come before it: 0 for the first, 3 for the last. */
export function quarterThere(all: readonly QuartersThere[], before: number): readonly Life[] {
  const lives: Life[] = [];
  for (const { many, life } of all) {
    if (many <= before) continue;
    const last = lives.at(-1);
    const goesOn = last?.end && compareDates(last.end.date, life.start.date) === 0;
    if (goesOn) lives[lives.length - 1] = { ...life, start: last.start };
    else lives.push(life);
  }
  return lives;
}

/** How many quarters are there with a share: each comes once the share has gone past it. */
function manyBy(share: number, chance: number): number {
  return Math.max(0, Math.ceil(QUARTERS * share - chance));
}

/** What changes on the way from one share to the next. The share goes evenly, unless nobody says from when on. */
function onTheWay(before: ShareByDate, next: ShareByDate, chance: number): Change[] {
  const [from, to] = [manyBy(before.share, chance), manyBy(next.share, chance)];
  if (from === to || !next.date) return [];
  const [first, last] = [before.date, next.date];
  if (!first) return [{ from: last, many: to }];
  const step = from < to ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) }, (_, at): Change => {
    const many = from + step * (at + 1);
    // Going up, a quarter comes as the share goes past it. Going down, it goes there.
    const passed = (Math.min(many, many - step) + chance) / QUARTERS;
    const gone = (passed - before.share) / (next.share - before.share);
    return { from: dateBetween(first, last, gone), many };
  });
}

/** Where the way from one date to another is longer than this, what changes on it changes at midnight. */
const LONG = { days: 1000, nanoseconds: 0 };
/** A share is taken in so many steps, all of which a number tells exactly. */
const STEPS = 2 ** 40;

/** The date on which so much of the way from one to another is gone. It is as uncertain as the less certain of the two. */
function dateBetween(first: DateWithDoubt, last: DateWithDoubt, gone: number): DateWithDoubt {
  const whole = spanBetween(first.date, last.date);
  const steps = BigInt(Math.floor(gone * STEPS));
  const date = addSpan(first.date, spanOf((toNanoseconds(whole) * steps) / BigInt(STEPS)));
  const midnight: ExactDate = { day: date.day, nanoseconds: 0 };
  const isRounded = compareSpans(whole, LONG) > 0 && compareDates(midnight, first.date) >= 0;
  const doubt = compareSpans(first.doubt, last.doubt) > 0 ? first.doubt : last.doubt;
  return { date: isRounded ? midnight : date, doubt };
}

function isLater(one: DateWithDoubt, other: DateWithDoubt): boolean {
  return compareDates(one.date, other.date) > 0;
}

/** In this order the quarters come, so that as many as are there lie evenly between the others. */
const ORDER = [0, 2, 1, 3] as const;

/**
 * Which of every four in a file are not there, as four bits. Whoever is number n in the file goes by the bit of n, counted
 * on from a number that the file has by chance. So nobody has to move when others come.
 */
export function leftOut(many: number): number {
  return ORDER.slice(many).reduce<number>((bits, place) => bits + 2 ** place, 0);
}
