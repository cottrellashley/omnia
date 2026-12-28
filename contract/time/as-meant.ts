import { digitsMeant } from '../as-meant.ts';

/*
 * Dates and lengths of time as people and books write them, and how a recipe writes the same. None of these ways is let
 * in. They are known here so that a message can say what to write instead.
 */

const MILLION = 1_000_000;

/** What to say to somebody who gave a date in other words. The months come with their names, in order. */
export function dateMeant(given: string, months: readonly string[]): string | undefined {
  const words = given.trim().replace(/[−–]/g, '-').replace(/\s+/g, ' ');
  if (/^(?:the )?(?:present|now|today|still|ongoing)$/i.test(words)) {
    return 'No word stands for the present here. A release gives its day, and what is there still has no "end".';
  }
  const [, before] = /^([\d,]+) ?(?:bce?|b\.c\.)$/i.exec(words) ?? [];
  if (before !== undefined && Number(digitsOf(before)) > 0) {
    return `There is a year 0 here, and 1 BC is that year. So write ${1 - Number(digitsOf(before))}.`;
  }
  const [, first, last] = /^(?:ad |a\.d\. )?([\d,]+)( ?(?:ad|ce|a\.d\.))?$/i.exec(words) ?? [];
  if (first !== undefined && (last !== undefined || /^a/i.test(words))) return `Write ${digitsOf(first)}.`;
  if (/^-?\d{1,3}(?:,\d{3})+$/.test(words)) return `A number has no commas. Write ${digitsOf(words)}.`;
  return agoMeant(words) ?? looselyMeant(words) ?? dayMeant(words, months);
}

function digitsOf(words: string): string {
  return words.replaceAll(',', '');
}

function agoMeant(words: string): string | undefined {
  const found =
    /^-?(?<count>[\d.,]+) ?(?<unit>ma|mya|ga|bya|(?:million|billion)(?: years)?(?: ago| bp)?)$/i.exec(words);
  const { count = '', unit = '' } = found?.groups ?? {};
  const years = Number(digitsMeant(count)[0]) * (/^[gb]/i.test(unit) ? 1_000 : 1) * MILLION;
  if (found && Number.isSafeInteger(Math.round(years))) {
    return `Years are counted from year 0, and those before it are less than 0. Write -${Math.round(years)}, or with its doubt, as in { year: -${Math.round(years)}, doubt: ${MILLION} }.`;
  }
  if (!/^[\d.,]+ ?(?:ka|kya|bp|(?:thousand )?years (?:ago|bp))$/i.test(words)) return undefined;
  return 'Years are counted from year 0, and not back from today. Those before it are less than 0, as in -9700.';
}

/** A span or a doubt that was put into words. */
function looselyMeant(words: string): string | undefined {
  const [, from, to] = /^(-?\d+) ?(?:-|to|\.\.+) ?(-?\d{3,})$/.exec(words) ?? [];
  if (from !== undefined) return `For a span, write { from: ${from}, to: ${to} }.`;
  const [, century] = /^(\d{1,2})(?:st|nd|rd|th) (?:century|c\.?)$/i.exec(words) ?? [];
  if (century !== undefined && Number(century) > 0) {
    const last = Number(century) * 100;
    return `For a span, write { from: ${last - 99}, to: ${last} }.`;
  }
  const [, about] = /^(?:c\.?|ca\.?|circa|about|around|~|≈) ?(-?\d+)$/i.exec(words) ?? [];
  if (about === undefined) return undefined;
  return `Say how far off it may be, in years, as in { year: ${about}, doubt: 10 }.`;
}

/** A day in another order, or with its month in words. */
function dayMeant(words: string, months: readonly string[]): string | undefined {
  if (/^-?\d+-\d\d?-\d\d?\D/.test(words)) {
    return 'The time after a day is that of a clock of 24 hours, with no zone, as in 14:30 or 14:30:05.';
  }
  const [, one, other, year] = /^(\d\d?)[./](\d\d?)[./](\d{3,})$/.exec(words) ?? [];
  if (year !== undefined) {
    // With points the day always comes first. With strokes it does so in some countries, and in others the month.
    const orders = words.includes('/')
      ? [
          [other, one],
          [one, other],
        ]
      : [[other, one]];
    const days = orders.filter(([month]) => Number(month) >= 1 && Number(month) <= months.length);
    const written = [...new Set(days.map(([month, day]) => dayWritten(year, Number(month), day)))];
    return written.length > 0 ? `Write ${written.join(' or ')}.` : undefined;
  }
  const named =
    /^(?:(?<before>\d\d?)(?:st|nd|rd|th)? )?(?<name>[a-z]{3,})\.?(?: (?<after>\d\d?)(?:st|nd|rd|th)?)?,? (?<year>\d{3,})$/i;
  const { before, name = '', after, year: inYear = '' } = named.exec(words)?.groups ?? {};
  const month = months.findIndex((month) => month.toLowerCase().startsWith(name.toLowerCase()));
  return name === '' || month < 0 ? undefined : `Write ${dayWritten(inYear, month + 1, before ?? after)}.`;
}

function dayWritten(year: string, month: number, day: string | undefined): string {
  const two = (number: number) => String(number).padStart(2, '0');
  return `${year}-${two(month)}${day === undefined ? '' : `-${two(Number(day))}`}`;
}

/** The units of a length of time, and how else people write each. */
const UNITS: readonly (readonly [RegExp, string, number])[] = [
  [/^(?:s|secs?|seconds?)$/, 'seconds', 1],
  [/^(?:mins?|minutes?)$/, 'minutes', 1],
  [/^(?:h|hrs?|hours?)$/, 'hours', 1],
  [/^(?:d|days?)$/, 'days', 1],
  [/^weeks?$/, 'days', 7],
  [/^(?:y|yrs?|years?)$/, 'years', 1],
  [/^centur(?:y|ies)$/, 'years', 100],
  [/^(?:thousand|k) ?(?:years|yrs?)$/, 'years', 1_000],
  [/^(?:million|m) ?(?:years|yrs?)$/, 'years', MILLION],
  [/^(?:billion|g) ?(?:years|yrs?)$/, 'years', 1_000 * MILLION],
];

/** What to say to somebody who gave a length of time in other words. */
export function lengthOfTimeMeant(given: unknown): string | undefined {
  if (typeof given !== 'string') return undefined;
  const words = given.trim().toLowerCase();
  const { hours, minutes, seconds } =
    /^(?<hours>\d+)(?::| ?h(?:ours?)? ?)(?<minutes>\d\d?)(?::(?<seconds>\d\d)| ?m(?:in(?:utes)?)?)?$/.exec(
      words,
    )?.groups ?? {};
  if (hours !== undefined) {
    const whole = Number(hours) * 60 + Number(minutes);
    return `One number and one unit are enough. Write ${seconds === undefined ? `${whole} minutes` : `${whole * 60 + Number(seconds)} seconds`}.`;
  }
  if (/ ?months?$/.test(words)) return 'Months are not all of one length. Give days, as in 30 days.';
  const withPower = words.replace(/^10\^/, '1e').replace(/ ?[x×*] ?10\^/, 'e');
  const { count = '', unit = '' } =
    /^(?<count>[\d.,' ]*\d(?:e[+-]?\d+)?) ?(?<unit>[a-z ]+)$/.exec(withPower)?.groups ?? {};
  const [, called, times = 1] = UNITS.find(([pattern]) => pattern.test(unit)) ?? [];
  const [digits] = digitsMeant(count.replace(/e.*$/, ''));
  if (called === undefined || digits === undefined) return undefined;
  const power = Number(/e([+-]?\d+)$/.exec(count)?.[1] ?? 0);
  if (power < 0) return times === 1 ? `Write ${digits} x 10^${power} ${called}.` : undefined;
  const amount = Number((Number(`${digits}e${power}`) * times).toPrecision(15));
  // A larger number would come out as a power of ten again.
  return amount < 1e15 ? `Write ${amount} ${called}.` : undefined;
}
