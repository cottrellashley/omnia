import { withCommas } from '../../contract/checked.ts';
import type { Id } from '../../contract/names.ts';
import type { Release } from '../../contract/release.ts';
import type { Theme } from '../../contract/theme.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import {
  compareSpans,
  type ExactDate,
  inNanoseconds,
  inSeconds,
  NANOSECONDS_A_SECOND,
  spanBetween,
} from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { AboutChip, AboutLine, Settled, StateOfChosen } from '../../engine/act/notices.ts';
import { unitsOf } from './paces.ts';

/* What the engine tells, in the words of the page. */

export const THEMES_IN_WORDS: Readonly<Record<Theme, string>> = {
  ink: 'Ink and colour',
  survey: 'Survey',
  sunbeam: 'Sunbeam',
  diorama: 'Diorama',
  nocturne: 'Nocturne',
};

/** A name for a place where many stand side by side, as in "Solar System" for "The Solar System". */
export function withoutArticle(name: string): string {
  return name.replace(/^(The|An?) /, '');
}

/** How far light goes in a year of 365.25 days, in metres. */
export const LIGHT_YEAR = 9_460_730_472_580_800;

/** What a length is told in, the longest first: how long it is in metres, and from how many of it on it is used. */
const LENGTHS = [
  ['billion light years', 1e9 * LIGHT_YEAR, 1],
  ['million light years', 1e6 * LIGHT_YEAR, 1],
  ['light years', LIGHT_YEAR, 0.1],
  ['billion km', 1e12, 1],
  ['million km', 1e9, 1],
  ['km', 1000, 1],
  ['m', 1, 1],
  ['cm', 0.01, 1],
  ['mm', 1e-3, 1],
  ['µm', 1e-6, 1],
  ['nm', 1e-9, 1],
  ['pm', 1e-12, 1],
  ['fm', 1e-15, 1],
] as const;

/** A length to three digits, as in 40,000 km, or 1.6 × 10⁻³⁵ m. */
export function lengthInWords(metres: number): string {
  for (const [unit, size, from] of LENGTHS) {
    const count = toThreeDigits(metres / size);
    if (count >= from)
      return `${withCommas(count)} ${count === 1 && size === LIGHT_YEAR ? 'light year' : unit}`;
  }
  return `${inPowersOfTen(toThreeDigits(metres))} m`;
}

/** The longest length that is round in the unit that it is told in, and no longer than another: 1, 2 or 5 and zeros. */
export function roundLength(atMost: number): number {
  const [, unit] = LENGTHS.find(([, size, from]) => atMost >= from * size) ?? ['m', 1];
  const count = atMost / unit;
  const ten = 10 ** Math.floor(Math.log10(count));
  const digit = [5, 2, 1].find((digit) => digit * ten <= count * (1 + 1e-9)) ?? 1;
  return digit * ten * unit;
}

function toThreeDigits(number: number): number {
  return Number(number.toPrecision(3));
}

function inPowersOfTen(number: number): string {
  const [digits, power = ''] = number.toExponential().split('e');
  const raised = [...String(Number(power))].map((sign) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(sign)] ?? '⁻');
  return `${digits === '1' ? '' : `${digits} × `}10${raised.join('')}`;
}

/** A date as the calendar writes it, to the second. */
export function dateInWords(date: ExactDate, calendar: Calendar): string {
  return calendar.inWords(date).replace(/\.\d+$/, '');
}

/** A moment as people say it: how long after the first instant it comes, how long ago it was, or the day or the year. */
export function whenInWords(
  date: ExactDate,
  { start, present }: Pick<Release, 'start' | 'present'>,
  calendar: Calendar,
  pace: Pace = STILL,
): string {
  const [since, ago] = [spanBetween(start, date), spanBetween(date, present)].map(inSeconds) as [
    number,
    number,
  ];
  if (since === 0) return `The ${BANG}`;
  if (since * EARLY < ago) return `${timeInWords(since, calendar)} after the ${BANG}`;
  if (ago >= LONG_AGO * yearIn(calendar)) return `${timeInWords(ago, calendar)} ago`;
  const [, year, month, day, time] = DATE_IN_WORDS.exec(calendar.inWords(date)) ?? [];
  if (year === undefined) return dateInWords(date, calendar);
  const [inYear, aSecond] = [yearInWords(Number(year)), Math.abs(inSeconds(pace))];
  if (aSecond > FAST_FOR_DAYS || (aSecond === 0 && Number(year) < DAYS_FROM)) return inYear;
  const inDay = `${Number(day)} ${MONTHS[Number(month) - 1]} ${inYear}`;
  return aSecond > FAST_FOR_HOURS ? inDay : `${inDay}, ${time} UTC`;
}

/** What the first instant of the block is called. */
export const BANG = 'Big Bang';
/** A date is told from the first instant on while so many times as long has still to go by until the present. */
const EARLY = 100;
/** From so many years on, a date is told by how long ago it was. */
const LONG_AGO = 20_000;
/** Before this year nobody asks for the day, and the calendar was another one. */
const DAYS_FROM = 1583;
/** Where time runs faster than this, in seconds for each second, no hour can be read, and then no day. */
const FAST_FOR_HOURS = 86_400;
const FAST_FOR_DAYS = 20 * 86_400;

const DATE_IN_WORDS = /^(-?\d+)-(\d\d)-(\d\d) (\d\d:\d\d)/;

const MONTHS = 'January February March April May June July August September October November December'.split(
  ' ',
);

/** The calendar has a year 0. People call that 1 BC. */
function yearInWords(year: number): string {
  if (year <= 0) return `${withCommas(1 - year)} BC`;
  return year < 1000 ? `AD ${year}` : `${year}`;
}

function yearIn(calendar: Calendar): number {
  return Number(unitsOf(calendar)[0]?.[1]) / NANOSECONDS_A_SECOND;
}

/**
 * How long something takes, in the longest unit that it fills: 3 minutes, or 13.8 billion years. What fills none is told in
 * seconds, as in 10⁻³⁶ seconds.
 */
export function timeInWords(seconds: number, calendar: Calendar): string {
  const units = unitsOf(calendar)
    .filter(([unit]) => unit !== 'week' && unit !== 'month')
    .map(([unit, length]) => [unit, Number(length) / NANOSECONDS_A_SECOND] as const);
  const [unit, size] = units.find(([, size]) => seconds >= size) ?? ['second', 1];
  const count = toThreeDigits(seconds / size);
  return `${countInWords(count)} ${unit}${count === 1 ? '' : 's'}`;
}

/** How time runs, to three digits and in the longest unit that it fills: 1 day on each second. */
export function paceInWords(pace: Pace, calendar: Calendar): string {
  if (compareSpans(pace, STILL) === 0) return 'It stands still';
  const { covered, isBack } = coveredBy(pace, calendar, 3);
  return `${covered} ${isBack ? 'back' : 'on'} each second`;
}

/** The same for the eye, shorter and to two digits: 1 day a second. */
export function speedInWords(pace: Pace, calendar: Calendar): string {
  if (compareSpans(pace, STILL) === 0) return 'Time stands still';
  const { covered, isBack } = coveredBy(pace, calendar, 2);
  return `${covered} ${isBack ? 'back ' : ''}a second`;
}

/** How much of the block's time goes by in a second of watching, to so many digits. */
function coveredBy(pace: Pace, calendar: Calendar, digits: number): { covered: string; isBack: boolean } {
  const covered = inNanoseconds(pace);
  const [isBack, size] = [covered < 0, Math.abs(covered)];
  const units = unitsOf(calendar).map(([unit, length]) => [unit, Number(length)] as const);
  const [unit, length] = units.find(([, length]) => size >= length) ?? ['second', NANOSECONDS_A_SECOND];
  const count = Number((size / length).toPrecision(digits));
  return { covered: `${countInWords(count)} ${unit}${count === 1 ? '' : 's'}`, isBack };
}

function countInWords(count: number): string {
  if (count < 0.001) return inPowersOfTen(count);
  if (count >= 1e9) return `${withCommas(toThreeDigits(count / 1e9))} billion`;
  if (count >= 1e6) return `${withCommas(toThreeDigits(count / 1e6))} million`;
  return withCommas(count);
}

export function stateInWords({ state, about }: StateOfChosen, chosen: Id): string {
  const isAbout = about === chosen;
  switch (state) {
    case 'there':
      return 'It is there.';
    case 'not there yet':
      return isAbout
        ? 'It is not there yet.'
        : `It is not there yet. The picture is about ${about} meanwhile.`;
    case 'gone':
      return isAbout ? 'It is gone.' : `It is gone. The picture is about ${about} instead.`;
    case 'became another':
      return `It has become another thing, ${about}.`;
  }
}

const SETTLED: Readonly<Record<Settled, string>> = {
  yes: 'It is settled.',
  'on its way': 'It is on its way.',
  'time runs': 'It is not settled, because time runs.',
  'still coarse': 'It is still coarse. Finer parts of it are on their way.',
  'not here yet': 'Nothing of it is here yet.',
};

/** Whether the picture is settled, and why not. */
export function settledInWords(settled: Settled): string {
  return SETTLED[settled];
}

/** What has become of the chip, where there is something to say of it. */
export function chipInWords(about: AboutChip): string | undefined {
  switch (about.chip) {
    case 'open':
      return undefined;
    case 'lost':
      return 'The graphics chip broke down. The picture comes back by itself.';
    case 'missing':
      return `This browser offers no graphics chip, so no picture can be drawn. Open this page in the newest Chrome or Edge, and see in its settings that graphics acceleration is on. The browser says: ${sentence(about.why)}`;
    case 'misused':
      return `The engine asked the graphics chip for something wrong. The mistake is in Omnia, and not in this machine. The browser says: ${sentence(about.why)}`;
  }
}

/** What has become of the line, where there is something to say of it. */
export function lineInWords(about: AboutLine): string | undefined {
  if (about.line === 'sound') return undefined;
  return `Nothing comes over the line at the moment, so parts of the picture may be missing. What is here can still be moved about in, and the rest comes by itself once the line is back. If it stays like this, load the page again. What went wrong: ${sentence(about.why)}`;
}

/** What a picture takes that is here already. */
export interface Here {
  readonly chip: boolean;
  /** The first page of the world. All others are asked for by what it says. */
  readonly world: boolean;
}

/** What the page still waits for, once its first picture takes long to come. */
export function waitInWords({ chip, world }: Here): string {
  const missing = [
    ...(chip ? [] : ['for the graphics chip of this machine']),
    ...(world ? [] : ['for the first page of the world']),
  ];
  const what = missing.length > 0 ? missing.join(' and ') : 'for what the first picture shows';
  return `This takes longer than it should. The page still waits ${what}. If it does not go on by itself, load the page again.`;
}

/** Some breaks end the engine, and after others it goes on. */
export const BROKEN = 'Something in Omnia itself broke. If the picture no longer moves, load the page again.';

/** Words that somebody else wrote, with one full stop at their end. */
function sentence(words: string): string {
  return `${words.trim().replace(/\.$/, '')}.`;
}

/** What came of an action that was refused. Its faults say why. */
export function refusalInWords(refused: Action, isShown: boolean): string {
  if ('open' in refused) return linkRefused(isShown);
  return 'choose' in refused ? 'That thing could not be chosen.' : 'That could not be done.';
}

/** What came of a link that is wrong. Where nothing was shown before it, the first view opens. */
export function linkRefused(isShown: boolean): string {
  return isShown
    ? 'The link could not be opened, so nothing has changed.'
    : 'The link could not be opened, so this is the first view.';
}
