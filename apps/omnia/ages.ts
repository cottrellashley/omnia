import type { Id } from '../../contract/names.ts';
import type { Release } from '../../contract/release.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import {
  addSpan,
  compareDates,
  compareSpans,
  type ExactDate,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  type Span,
  STEPS_A_NANOSECOND,
  spanOf,
  spanOfSteps,
} from '../../contract/time/dates.ts';
import type { Flow } from '../../contract/time/flow.ts';
import { dateAfter, secondsBetween } from '../../contract/time/flowing.ts';
import type { LineOfTime } from '../../engine/act/notices.ts';
import { BANG, whenInWords } from './words.ts';

/*
 * The line of time, by decision note D-0027. It goes over the life of what is in front, and gives each second of watching
 * the same room. So the first instant after the Bang and an age in which little happens both have a place on it, and the
 * line of a planet is another one than that of the whole. Today alone may have less.
 */

/** What the page has to know of the release, to say when a date is. */
export interface Dated {
  readonly release: Pick<Release, 'start' | 'present'>;
  readonly calendar: Calendar;
}

/** Where the dates of a life stand on a line that goes from 0 to 1. */
export interface Ages {
  /** Whose life it is. */
  readonly of: Id;
  shareOf(date: ExactDate): number;
  dateAt(share: number): ExactDate;
}

export function agesOf({ of, from, to, flow }: LineOfTime): Ages {
  const stretches = stretchesOf(flow, from, to);
  const last = stretches[stretches.length - 1] as Stretch;
  return {
    of,
    shareOf(date) {
      if (compareDates(date, from) <= 0) return 0;
      if (compareDates(date, to) >= 0) return 1;
      const { begins, room, seconds, ...on } =
        stretches.find((one) => compareDates(date, one.to) <= 0) ?? last;
      return begins + (room * secondsBetween(flow, on.from, date)) / seconds;
    },
    dateAt(share) {
      if (share <= 0) return from;
      if (share >= 1) return to;
      const on = stretches.find(({ begins, room }) => share <= begins + room) ?? last;
      const gone = (share - on.begins) / on.room;
      // Reckoned from the nearer end, because where time runs fast a small slip there would be a long one.
      const date =
        gone < 0.5
          ? dateAfter(flow, on.from, gone * on.seconds)
          : dateAfter(flow, on.to, (gone - 1) * on.seconds);
      return compareDates(date, on.from) < 0 ? on.from : compareDates(date, on.to) > 0 ? on.to : date;
    },
  };
}

/** A part of a line on which each second of watching has the same room. */
interface Stretch {
  readonly from: ExactDate;
  readonly to: ExactDate;
  /** How long it takes to watch it. */
  readonly seconds: number;
  /** Where on the line it begins, and how much of that it takes. */
  readonly begins: number;
  readonly room: number;
}

/**
 * A flow that slows down to its last step comes to today there, and runs as slowly from then on. To watch a year hour by
 * hour takes far longer than all the ages before it, and those would lose their room. So today has no more than so much of
 * the line.
 */
const TODAY = 1 / 16;

function stretchesOf(flow: Flow, from: ExactDate, to: ExactDate): readonly Stretch[] {
  const all = secondsBetween(flow, from, to);
  const [before, last] = flow.slice(-2);
  const isSlower = before && last && compareSpans(last.pace, before.pace) < 0;
  const isOnIt = isSlower && compareDates(last.date, from) > 0 && compareDates(last.date, to) < 0;
  const today = isOnIt ? secondsBetween(flow, last.date, to) : 0;
  if (!last || today <= TODAY * all) return [{ from, to, seconds: all, begins: 0, room: 1 }];
  return [
    { from, to: last.date, seconds: all - today, begins: 0, room: 1 - TODAY },
    { from: last.date, to, seconds: today, begins: 1 - TODAY, room: TODAY },
  ];
}

/** A date that the line names. */
export interface Tick {
  readonly share: number;
  readonly words: string;
}

/** How much room dates need on a line, as shares of its length. */
export interface Room {
  /** From one date to the next, at the least. */
  readonly apart: number;
  /** For one letter of the words of a date. */
  readonly letter: number;
}

/** At the least so many letters would have room between the words of two dates. */
const BETWEEN = 3;

/**
 * The dates that a line names: its two ends, and round ones between them, the roundest first. No two stand closer than
 * they may, and no words lie over others.
 */
export function ticksOn(
  { from, to }: Pick<LineOfTime, 'from' | 'to'>,
  ages: Ages,
  { release, calendar }: Dated,
  { apart, letter }: Room,
): readonly Tick[] {
  const { start, present } = release;
  const inWords = (date: ExactDate) =>
    compareDates(date, present) === 0 ? 'Now' : whenInWords(date, release, calendar);
  /** How far the words of a tick reach on both sides of it. Those at the two ends lie wholly on the line. */
  const reachOf = ({ share, words }: Tick): readonly [before: number, after: number] => {
    const all = words.length * letter;
    return share === 0 ? [0, all] : share === 1 ? [all, 0] : [all / 2, all / 2];
  };
  const isFree = (one: Tick, other: Tick) => {
    const [first, next] = one.share < other.share ? [one, other] : [other, one];
    const words = reachOf(first)[1] + BETWEEN * letter + reachOf(next)[0];
    return next.share - first.share >= Math.max(apart, words);
  };
  const ticks: Tick[] = [
    { share: 0, words: inWords(from) },
    { share: 1, words: inWords(to) },
  ];
  for (const date of roundDates(start, present, calendar)) {
    if (compareDates(date, from) <= 0 || compareDates(date, to) >= 0) continue;
    // On a line that begins with the Bang, that is named once.
    const words = inWords(date).replace(compareDates(from, start) === 0 ? ` the ${BANG}` : '', '');
    const tick = { share: ages.shareOf(date), words };
    if (ticks.every((other) => isFree(tick, other))) ticks.push(tick);
  }
  return ticks.sort((one, other) => one.share - other.share);
}

/** So many years after the start, so many before the present, and years of the calendar. The roundest stand first. */
const AFTER = [1, 1e3, 1e6, 1e8, 1e2, 1e5];
/** And these parts of a second after the start, as powers of ten: 10⁻³⁰, 10⁻²⁰ and so on. */
const FIRST = [30n, 20n, 10n, 35n, 25n, 15n, 5n];
const STEPS_A_SECOND = STEPS_A_NANOSECOND * BigInt(NANOSECONDS_A_SECOND);
const AGO = [
  ...[1e10, 1e9, 1e8, 1e7, 1e6, 1e5],
  ...[5e9, 5e8, 5e7, 5e6, 5e5, 5e4],
  ...[2e9, 2e8, 2e7, 2e6, 2e5, 2e4],
];
/** The calendar counts the year 1 BC as 0, so 10,000 BC is -9999. */
const NAMED = [
  ...[-9999, -2999, -999, 1, 1500, 1900, 1000, 2000, 1800, 1950, 500, 1700],
  ...[2010, 1600, 2020, 1850, 1975, -4999],
];

/** Dates that are easily read, the roundest first. */
function roundDates(start: ExactDate, present: ExactDate, calendar: Calendar): readonly ExactDate[] {
  const inYears = (count: number) => calendar.years(count).value ?? NOTHING;
  const inSeconds = (count: number) => spanOf(BigInt(count) * BigInt(NANOSECONDS_A_SECOND));
  const first = FIRST.map((power) => spanOfSteps(STEPS_A_SECOND / 10n ** power));
  const dates = [
    ...[inSeconds(1), ...AFTER.map(inYears), inSeconds(SECONDS_A_DAY), ...first].map((span) =>
      addSpan(start, span),
    ),
    ...AGO.map((count) => addSpan(present, inYears(-count))),
    ...NAMED.flatMap((year) => calendar.read(`${year}`).value?.from ?? []),
  ];
  return dates.filter((date) => compareDates(date, start) > 0 && compareDates(date, present) < 0);
}

const NOTHING: Span = { days: 0, nanoseconds: 0 };
