import { type Id, id } from '../../contract/names.ts';
import { metres } from '../../contract/places.ts';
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
 *
 * Whatever is done at once stands in the next picture as a whole. A hand on a page asks for the same as a glide, so that
 * nothing jumps under it.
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
  | { readonly pace: Pace | ByFlow }
  /** Does a zoom, a turn or a change of the pace over the next few pictures. More of it adds to what is still to go. */
  | { readonly glide: Glided }
  /** Puts a ring round a thing, for the next step in to go to. The word "nothing" takes the ring away. */
  | { readonly pick: Id | 'nothing' }
  /** Takes the eye to a thing, or to a width in metres, while time runs on. Whatever a hand does next ends it. */
  | { readonly fly: Goal }
  /**
   * Asks what goes by a name, as far as somebody has typed it. Nothing in the picture changes. The answer comes as a notice
   * of its own, `Found`. Where nothing was typed, it names what ranks highest.
   */
  | { readonly find: string };

/** The one action that nothing in the picture follows from. */
export type Search = Extract<Action, { readonly find: string }>;
/** All the others. */
export type Move = Exclude<Action, Search>;

/** What can glide. Each means what the action of its name does. */
export type Glided = Extract<Action, { zoom: number } | { turn: Hand } | { pace: Pace | ByFlow }>;

/** Where a flight leads. */
export type Goal = { readonly to: Id } | { readonly width: number };

const hand: Reader<Hand> = (given) => {
  const [right, up, ...more] = Array.isArray(given.value) ? given.value : [];
  if (!Number.isFinite(right) || !Number.isFinite(up) || more.length > 0) {
    return refuse(given, 'Give two lengths [to the right, upward], in widths of the picture.');
  }
  return [right + 0, up + 0];
};

const glides = {
  zoom: record<{ zoom: number }>({
    zoom: number('how many times as wide the picture is to be, more than 0', (times) => times > 0),
  }),
  turn: record<{ turn: Hand }>({ turn: hand }),
  pace: record<{ pace: Pace | ByFlow }>({ pace: paceOrFlow(exactSpan) }),
};

const idOrNothing: Reader<Id | 'nothing'> = (given) => (given.value === 'nothing' ? given.value : id(given));

/** No name is longer than so many letters. */
const LONGEST = 200;

const typed: Reader<string> = ({ value, ...given }) => {
  if (typeof value === 'string' && value.length <= LONGEST) return value;
  return refuse({ value, ...given }, `Give what was typed, up to ${LONGEST} letters. It may be empty.`);
};

/** Reads an action that comes from outside, such as one out of a recorded session. */
export const action = oneForm<Action>({
  open: record<{ open: View }>({ open: view }),
  ...glides,
  choose: record<{ choose: Id }>({ choose: id }),
  date: record<{ date: ExactDate }>({ date: exactDate }),
  glide: record<{ glide: Glided }>({ glide: oneForm<Glided>(glides) }),
  pick: record<{ pick: Id | 'nothing' }>({ pick: idOrNothing }),
  fly: record<{ fly: Goal }>({
    fly: oneForm<Goal>({
      to: record<{ to: Id }>({ to: id }),
      width: record<{ width: number }>({ width: metres }),
    }),
  }),
  find: record<{ find: string }>({ find: typed }),
});
