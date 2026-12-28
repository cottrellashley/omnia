import { type Id, id } from '../../contract/names.ts';
import { number, oneForm, type Reader, record, refuse } from '../../contract/reading.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { exactDate, exactSpan } from '../../contract/time/exact.ts';
import { type ByFlow, type Pace, paceOrFlow } from '../../contract/time/pace.ts';
import { type View, view } from '../../contract/view.ts';

/** How far a hand has gone over the picture: to the right and upward, in widths of the picture. */
export type Hand = readonly [right: number, up: number];

/**
 * What a person can do, as plain data. A page, a test and an agent all use the same ones, and nothing else changes what
 * is shown. A zoom and a date stop at the ends of the release.
 */
export type Action =
  /** Shows a whole view at once, as a link does. */
  | { readonly open: View }
  /** Makes the picture so many times as wide. Less than 1 goes in, and more than 1 goes out. */
  | { readonly zoom: number }
  /** Turns what is in front, as a hand on the picture does. */
  | { readonly turn: Hand }
  /** Makes another thing the one that the view is about. Nothing in the picture moves. */
  | { readonly choose: Id }
  /** Goes to another date at once. */
  | { readonly date: ExactDate }
  /** Lets time run, on or back, or lets it stand still. The word "flow" lets it run at the pace of what is shown. */
  | { readonly pace: Pace | ByFlow };

const hand: Reader<Hand> = (given) => {
  const [right, up, ...more] = Array.isArray(given.value) ? given.value : [];
  if (!Number.isFinite(right) || !Number.isFinite(up) || more.length > 0) {
    return refuse(given, 'Give two lengths [to the right, upward], in widths of the picture.');
  }
  return [right + 0, up + 0];
};

/** Reads an action that comes from outside, such as one out of a recorded session. */
export const action = oneForm<Action>({
  open: record<{ open: View }>({ open: view }),
  zoom: record<{ zoom: number }>({
    zoom: number('how many times as wide the picture is to be, more than 0', (times) => times > 0),
  }),
  turn: record<{ turn: Hand }>({ turn: hand }),
  choose: record<{ choose: Id }>({ choose: id }),
  date: record<{ date: ExactDate }>({ date: exactDate }),
  pace: record<{ pace: Pace | ByFlow }>({ pace: paceOrFlow(exactSpan) }),
});
