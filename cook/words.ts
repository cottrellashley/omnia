import { withCommas } from '../contract/checked.ts';
import type { Widths } from '../contract/directory.ts';
import type { Calendar } from '../contract/time/calendar.ts';
import { addSpan, compareDates, type Stretch } from '../contract/time/dates.ts';

/* Dates, lengths and counts as the messages of the cook write them. */

/** A stretch of dates, which ends just before the second of the two. */
export function datesInWords({ from, to }: Stretch, calendar: Calendar): string {
  const isOneTick = compareDates(addSpan(from, { days: 0, nanoseconds: 1 }), to) === 0;
  if (isOneTick) return `for the one nanosecond that begins on ${calendar.inWords(from)}`;
  return `from ${calendar.inWords(from)} until ${calendar.inWords(to)}`;
}

export function widthsInWords({ from, to }: Widths): string {
  if (to === undefined) return `where the view is ${lengthInWords(from)} wide or more`;
  return `where the view is from ${lengthInWords(from)} to ${lengthInWords(to)} wide`;
}

/** A length to four digits, in kilometres where that reads well: 879.6 km, 37 m, 8.8e26 m, 1.6e-35 m. */
export function lengthInWords(metres: number): string {
  const [short, kilometres] = [Number(metres.toPrecision(4)), Number((metres / 1000).toPrecision(4))];
  if (short >= 1e10) return `${short.toExponential().replace('+', '')} m`;
  if (short >= 1e4) return `${withCommas(kilometres)} km`;
  return `${short >= 1 ? withCommas(short) : short} m`;
}

/** What a page takes, where its limit is told in KiB as well. */
export function inKiB(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

export function bytesInWords(bytes: number): string {
  if (bytes < 1000) return `${bytes} bytes`;
  return bytes < 1e6 ? `${(bytes / 1000).toFixed(1)} KB` : `${(bytes / 1e6).toFixed(1)} MB`;
}

/** A cook that goes wrong goes wrong in many places alike, and nobody reads them all. */
export function inShort(faults: readonly string[]): string {
  const shown = faults.slice(0, 10).join('\n\n');
  return faults.length > 10 ? `${shown}\n\nThere are ${faults.length - 10} more like these.` : shown;
}
