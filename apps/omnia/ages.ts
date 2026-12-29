import type { TimeEntry } from '../../contract/directory.ts';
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
import { paceAt } from '../../contract/time/flow.ts';
import { dateAfter, secondsBetween } from '../../contract/time/flowing.ts';
import type { Pace } from '../../contract/time/pace.ts';
import type { LineOfTime } from '../../engine/act/notices.ts';
import { BANG, whenInWords } from './words.ts';

/*
 * The line of time, by decision note D-0027. It goes over the life of what is in front, and gives each second of watching
 * the same room. So the first instant after the Bang and an age in which little happens both have a place on it, and the
 * line of a planet is another one than that of the whole.
 *
 * It names what took place in that life, by decision note D-0220, the most important first. Round dates fill the room that
 * is left.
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
  /** How long it takes to watch, in seconds. */
  readonly seconds: number;
  shareOf(date: ExactDate): number;
  dateAt(share: number): ExactDate;
}

export function agesOf({ of, from, to, flow }: LineOfTime): Ages {
  const all = secondsBetween(flow, from, to);
  return {
    of,
    seconds: all,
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

/** Something that took place in the life that a line goes over. */
export interface Moment {
  readonly name: string;
  /** Where it stands on the line. What took a while stands in the middle of its room, and not where it began. */
  readonly share: number;
  /** The date that lies there. */
  readonly date: ExactDate;
  /** From where to where on the line the page names it beside the date. */
  readonly from: number;
  readonly to: number;
}

/** A date that the line names, or something that took place on it. */
export interface Tick {
  readonly share: number;
  readonly words: string;
  /** What took place there, where the words are the name of that. */
  readonly moment?: Moment;
}

/** What stands on a line. */
export interface OnLine {
  readonly ticks: readonly Tick[];
  /** Whatever else took place on it, and has no room for its name. */
  readonly marks: readonly Moment[];
}

/** How much room is needed on a line, as shares of its length. */
export interface Room {
  /** From a round date to whatever is named next to it, at the least. All else needs room for its words alone. */
  readonly apart: number;
  /** For one letter of the words. */
  readonly letter: number;
  /** From one mark to the next, at the least. */
  readonly mark: number;
}

/** The round dates of the calendar are years. They are told without a day, as where so much time goes by in a second. */
const YEARS: Pace = { days: 365, nanoseconds: 0 };
/** At the least so many letters would have room between the words of two ticks. */
const BETWEEN = 4;

/** What takes up less of a line than this is a point on it. */
const A_POINT = 1e-4;
/** For so many seconds of watching the page goes on naming what is over. */
const STAYS = 3;
/** The contract tells a moment as a life of so long. */
const A_MOMENT: Span = { days: 0, nanoseconds: 1 };

/**
 * What took place in the life that a line goes over. First comes what took place in the thing itself or in something that
 * lies in it, and then what took place round it: everywhere, or at something that it lies in. Of each, the most important
 * comes first. Only what began in that life counts.
 */
export function momentsOn(
  { of, within, from, to }: LineOfTime,
  ages: Ages,
  happened: readonly TimeEntry[],
): readonly Moment[] {
  const isInIt = ({ way }: TimeEntry) => (way ? way.includes(of) : within.length === 0);
  const isRoundIt = ({ way }: TimeEntry) => way === undefined || within.includes(way.at(-1) as Id);
  const isInItsLife = ({ life: { start } }: TimeEntry) => {
    return compareDates(from, start.date) <= 0 && compareDates(start.date, to) < 0;
  };
  return happened
    .filter((one) => (isInIt(one) || isRoundIt(one)) && isInItsLife(one))
    .toSorted((one, other) => Number(isInIt(other)) - Number(isInIt(one)) || other.rank - one.rank)
    .flatMap(({ names: [name], life }): Moment[] => {
      if (!name) return [];
      const [start, end] = [life.start.date, life.end?.date ?? to];
      const first = ages.shareOf(start);
      const isMoment = compareDates(end, addSpan(start, A_MOMENT)) === 0;
      const last = isMoment ? first : ages.shareOf(end);
      // At the end of the line time stands still, so what is over there would be named for ever.
      const until = { from: first, to: Math.min(1, Math.max(last, first + STAYS / ages.seconds)) };
      // What takes no room stands at its own date, to the last digit.
      if (last - first < A_POINT) return [{ name: name.name, share: first, date: start, ...until }];
      const share = (first + last) / 2;
      return [{ name: name.name, share, date: ages.dateAt(share), ...until }];
    });
}

/**
 * What goes on at a place on a line, or has just passed: the last that began there. Of two that began together it is the
 * one that goes on for longer.
 */
export function momentAt(moments: readonly Moment[], share: number): Moment | undefined {
  return moments
    .filter(({ from, to }) => from <= share && share < to)
    .toSorted((one, other) => one.from - other.from || one.to - other.to)
    .at(-1);
}

/**
 * What a line names: its two ends, then what took place on it, the most important first, and then round dates, the roundest
 * first. No two stand closer than they may, and no words lie over others. What took place where a line begins stands there
 * in place of the date. An end is told as finely as time runs there: by its year over a town, and by its day over a week.
 */
export function ticksOn(
  { from, to, flow }: Pick<LineOfTime, 'from' | 'to' | 'flow'>,
  ages: Ages,
  { release, calendar }: Dated,
  { apart, letter, mark }: Room,
  moments: readonly Moment[] = [],
): OnLine {
  const { start, present } = release;
  const inWords = (date: ExactDate, pace: Pace) =>
    compareDates(date, present) === 0 ? 'Now' : whenInWords(date, release, calendar, pace);
  /** How far the words of a tick reach on both sides of it. Those at the two ends lie wholly on the line. */
  const reachOf = ({ share, words }: Tick): readonly [before: number, after: number] => {
    const all = words.length * letter;
    return share === 0 ? [0, all] : share === 1 ? [all, 0] : [all / 2, all / 2];
  };
  const isFree = (one: Tick, other: Tick, least = 0) => {
    const [first, next] = one.share < other.share ? [one, other] : [other, one];
    const words = reachOf(first)[1] + BETWEEN * letter + reachOf(next)[0];
    return next.share - first.share >= Math.max(least, words);
  };
  const asTick = (moment: Moment): Tick => ({ share: moment.share, words: moment.name, moment });
  const beginning = moments.find(({ share }) => share === 0);
  const ticks: Tick[] = [
    beginning ? asTick(beginning) : { share: 0, words: inWords(from, paceAt(flow, from)) },
    { share: 1, words: inWords(to, paceAt(flow, to)) },
  ];
  const marks: Moment[] = [];
  const isBeside = (share: number, others: readonly { readonly share: number }[]) =>
    others.every((other) => Math.abs(other.share - share) >= mark);
  for (const moment of moments) {
    if (moment === beginning) continue;
    const tick = asTick(moment);
    if (ticks.every((other) => isFree(tick, other)) && isBeside(tick.share, marks)) ticks.push(tick);
    else if (isBeside(tick.share, [...ticks, ...marks])) marks.push(moment);
  }
  for (const date of roundDates(start, present, calendar)) {
    if (compareDates(date, from) <= 0 || compareDates(date, to) >= 0) continue;
    // On a line that begins with the Bang, that is named once.
    const words = inWords(date, YEARS).replace(compareDates(from, start) === 0 ? ` the ${BANG}` : '', '');
    const tick = { share: ages.shareOf(date), words };
    if (ticks.every((other) => isFree(tick, other, apart)) && isBeside(tick.share, marks)) ticks.push(tick);
  }
  return { ticks: ticks.sort((one, other) => one.share - other.share), marks };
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
