import type { Id } from '../../contract/names.ts';
import type { Release } from '../../contract/release.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  type Span,
  STEPS_A_NANOSECOND,
  spanOf,
  spanOfSteps,
} from '../../contract/time/dates.ts';
import { dateAfter, secondsBetween } from '../../contract/time/flowing.ts';
import type { LineOfTime } from '../../engine/act/notices.ts';
import { whenInWords } from './words.ts';

/*
 * The line of time, by decision note D-0027. It goes over the life of what is in front, and gives each second of watching
 * the same room. So the first instant after the Bang and an age in which little happens both have a place on it, and the
 * line of a planet is another one than that of the whole.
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
  const all = secondsBetween(flow, from, to);
  return {
    of,
    shareOf(date) {
      if (compareDates(date, from) <= 0) return 0;
      return compareDates(date, to) >= 0 ? 1 : secondsBetween(flow, from, date) / all;
    },
    dateAt(share) {
      if (share <= 0) return from;
      if (share >= 1) return to;
      // Reckoned from the nearer end, because where time runs fast a small slip there would be a long one.
      const date = share < 0.5 ? dateAfter(flow, from, share * all) : dateAfter(flow, to, (share - 1) * all);
      return compareDates(date, from) < 0 ? from : compareDates(date, to) > 0 ? to : date;
    },
  };
}

/** A date that the line names. */
export interface Tick {
  readonly share: number;
  readonly words: string;
}

/**
 * The dates that a line names: its two ends, and round ones between them, the roundest first. Any two stand at least so
 * far apart, as a share of the line.
 */
export function ticksOn(
  { from, to }: Pick<LineOfTime, 'from' | 'to'>,
  ages: Ages,
  { release, calendar }: Dated,
  apart: number,
): readonly Tick[] {
  const { start, present } = release;
  const inWords = (date: ExactDate) =>
    compareDates(date, present) === 0 ? 'Now' : whenInWords(date, release, calendar);
  const ticks: Tick[] = [
    { share: 0, words: inWords(from) },
    { share: 1, words: inWords(to) },
  ];
  for (const date of roundDates(start, present, calendar)) {
    if (compareDates(date, from) <= 0 || compareDates(date, to) >= 0) continue;
    const share = ages.shareOf(date);
    if (ticks.some((tick) => Math.abs(tick.share - share) < apart)) continue;
    ticks.push({ share, words: inWords(date) });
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
