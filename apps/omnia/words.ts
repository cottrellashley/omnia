import { withCommas } from '../../contract/checked.ts';
import type { Id } from '../../contract/names.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import {
  compareSpans,
  type ExactDate,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  type Span,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { AboutChip, Settled, StateOfChosen } from '../../engine/act/notices.ts';

/* What the engine tells, in the words of the page. */

/** What a length is told in, the longest first, in metres. */
const LENGTHS = [
  ['km', 1000],
  ['m', 1],
  ['cm', 0.01],
  ['mm', 0.001],
] as const;

/** From here on a length has more zeros than people read easily, in metres. */
const FAR = 1e10;

/** A length to three digits, as in 40,000 km, or 1.5 × 10^20 m. */
export function lengthInWords(metres: number): string {
  const rounded = toThreeDigits(metres);
  const [unit, size] = LENGTHS.find(([, size]) => rounded >= size) ?? [];
  if (unit === undefined || rounded >= FAR) return `${inPowersOfTen(rounded)} m`;
  return `${withCommas(toThreeDigits(rounded / size))} ${unit}`;
}

function toThreeDigits(number: number): number {
  return Number(number.toPrecision(3));
}

function inPowersOfTen(number: number): string {
  const [digits, power] = number.toExponential().split('e');
  return `${digits} × 10^${Number(power)}`;
}

/** A date as the calendar writes it, to the second. */
export function dateInWords(date: ExactDate, calendar: Calendar): string {
  return calendar.inWords(date).replace(/\.\d+$/, '');
}

/** How time runs, to three digits and in the longest unit that it fills: 1 day on each second. */
export function paceInWords(pace: Pace, calendar: Calendar): string {
  if (compareSpans(pace, STILL) === 0) return 'It stands still';
  const covered = Number(toNanoseconds(pace));
  const way = covered < 0 ? 'back' : 'on';
  const [unit, length] = unitsOf(calendar).find(([, length]) => Math.abs(covered) >= length) ?? [
    'second',
    NANOSECONDS_A_SECOND,
  ];
  const count = toThreeDigits(Math.abs(covered) / length);
  return `${countInWords(count)} ${unit}${count === 1 ? '' : 's'} ${way} each second`;
}

/** What a pace is told in, the longest first, in nanoseconds. */
function unitsOf(calendar: Calendar): readonly (readonly [unit: string, length: number])[] {
  return [
    ['year', Number(toNanoseconds(yearsOf(calendar, 1)))],
    ['day', SECONDS_A_DAY * NANOSECONDS_A_SECOND],
    ['hour', 3600 * NANOSECONDS_A_SECOND],
    ['minute', 60 * NANOSECONDS_A_SECOND],
  ];
}

function countInWords(count: number): string {
  if (count < 0.001) return inPowersOfTen(count);
  if (count >= 1e9) return `${withCommas(toThreeDigits(count / 1e9))} billion`;
  if (count >= 1e6) return `${withCommas(toThreeDigits(count / 1e6))} million`;
  return withCommas(count);
}

/** The paces that the page offers, from the fastest one back to the fastest one on. */
export function pacesOf(calendar: Calendar): readonly Pace[] {
  const on: Pace[] = [
    { days: 0, nanoseconds: NANOSECONDS_A_SECOND },
    { days: 0, nanoseconds: 3600 * NANOSECONDS_A_SECOND },
    { days: 1, nanoseconds: 0 },
    ...[1, 1000, 1_000_000].map((count) => yearsOf(calendar, count)),
  ];
  return [...on.map((pace) => spanOf(-toNanoseconds(pace))).reverse(), STILL, ...on];
}

function yearsOf(calendar: Calendar, count: number): Span {
  const { value, fault } = calendar.years(count);
  if (fault !== undefined) throw new Error(fault);
  return value;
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
