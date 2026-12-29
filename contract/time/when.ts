import { type Given, inside, optional, say } from '../reading.ts';
import { addSpan, compareDates, type Span } from './dates.ts';
import type { DateWithDoubt } from './given.ts';
import { type Dating, date, duration } from './life.ts';

/**
 * When something about a thing changes, as its recipe tells it: on a date, or so long after the start of the thing. Of the
 * first instants nobody would write the date, because it has more than 30 digits after the point of its seconds.
 */
export interface When {
  readonly date?: DateWithDoubt;
  readonly after?: Span;
}

/** The two fields that say when. */
export function whenIn(dating: Dating) {
  return { date: optional(date(dating)), after: optional(duration(dating)) };
}

/** Refuses an entry that says both, and one that says neither. Only the first of a list may do that. */
export function eachSaysWhen<Entry extends When>(entries: readonly Entry[], given: Given): readonly Entry[] {
  for (const [at, { date, after }] of entries.entries()) {
    if (date && after) {
      say(inside(given, at, 'after'), 'This has a "date" and an "after". Keep one of the two.');
    }
    if (at > 0 && !date && !after) {
      const said = 'This has no "date" and no "after". Only the first of a list can leave out both.';
      say(inside(given, at), said);
    }
  }
  return entries;
}

/** The date of an entry, for a thing with this start. What is told by how long after that it comes is known no better. */
export function dateOf({ date, after }: When, start: DateWithDoubt): DateWithDoubt | undefined {
  return after ? { date: addSpan(start.date, after), doubt: start.doubt } : date;
}

/** Refuses a list that is not in order of date. An entry without a date has that of the start. */
export function eachIsLater<Entry extends { readonly date?: DateWithDoubt }>(
  entries: readonly Entry[],
  start: DateWithDoubt,
  given: Given,
): readonly Entry[] {
  const late = entries.findIndex(({ date = start }, at) => {
    const before = entries[at - 1];
    return before !== undefined && compareDates((before.date ?? start).date, date.date) >= 0;
  });
  if (late < 0) return entries;
  return say(inside(given, late), 'This is no later than the one before it. Put the list in order of date.');
}
