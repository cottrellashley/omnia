import { type Id, id } from '../../contract/names.ts';
import { metres, type Pair, pair } from '../../contract/places.ts';
import { number, oneForm, oneOf, optional, type Reader, record, refuse } from '../../contract/reading.ts';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import { exactDate, exactSpan } from '../../contract/time/exact.ts';
import { type ByFlow, type Pace, paceOrFlow } from '../../contract/time/pace.ts';
import { type Intent, type View, view } from '../../contract/view.ts';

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
  | OpenView
  /** Makes the picture so many times as wide. Less than 1 goes in, and more than 1 goes out. */
  | Zoom
  /** Turns what is in front, as a hand on the picture does. */
  | { readonly turn: Hand }
  /** Makes another thing the one that the view is about. Nothing in the picture moves. */
  | { readonly choose: Id }
  /** Pin the ground under the eye to its moving land or to its current longitude and latitude. */
  | { readonly follow: Tracking }
  /**
   * Goes to another date at once. With a doubt it is only meant to within that, as on a line of time where one pixel is a
   * million years. Then the view goes to the date near by on which the light and the season are those of time at speed.
   */
  | ToDate
  /** Lets time run, on or back, or lets it stand still. The word "flow" lets it run at the pace of what is shown. */
  | { readonly pace: Pace | ByFlow }
  /** Does a zoom, a turn or a change of the pace over the next few pictures. More of it adds to what is still to go. */
  | { readonly glide: Glided }
  /** Puts a ring round a thing, for the next step in to go to. The word "nothing" takes the ring away. */
  | { readonly pick: Id | 'nothing' }
  /** Takes the eye somewhere while time runs on. Whatever a hand does next ends it. */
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

export type Tracking = NonNullable<Intent['tracking']>;

/** What can glide. Each means what the action of its name does. */
export type Glided = Extract<Action, { zoom: number } | { turn: Hand } | { pace: Pace | ByFlow }>;

export interface OpenView {
  readonly open: View;
  /** A previous choice while only its surroundings are open. */
  readonly intent?: Intent;
  /** Browser links can be redirected from an old destination to its enclosing system. */
  readonly source?: 'link';
  /** A shared visit can keep following its ground. A scripted view alone makes no such request. */
  readonly tracking?: Tracking;
}

export interface Zoom {
  readonly zoom: number;
  /**
   * The spot of the picture at which somebody zooms: so far to the right of its middle and so far up, in widths. Over a
   * ground, what lies there stays there. Without this, what lies in the middle does.
   */
  readonly at?: Hand;
}

export interface ToDate {
  readonly date: ExactDate;
  /** How far the date that is meant may lie from this one, either way. */
  readonly doubt?: Span;
  /** With a doubt: the place over which the light is to be so, if that is not the one under the eye. */
  readonly over?: PlaceToSee;
}

/**
 * Where a flight leads: to a thing, to a width in metres, to what lies at a spot in the picture, or to a place on the ground
 * of a body.
 */
export type Goal =
  ThingToSee | { readonly width: number } | { readonly spot: SpotToSee } | { readonly place: PlaceToSee };

export interface ThingToSee {
  readonly to: Id;
  /** How wide the view is to be that shows it, in metres. Without one, the thing fills a good part of the picture. */
  readonly width?: number;
}

/**
 * A spot in a picture of a ground, and how wide the view is to be that has it in the middle. Where no ground is in front,
 * the picture only comes to be so wide.
 */
export interface SpotToSee {
  /** So far to the right of the middle of the picture, and so far up, in widths of it. */
  readonly at: Hand;
  /** In metres. */
  readonly width: number;
}

/** A place on the ground of a body at which no thing has to lie, as a town of the past, and how wide to see it. */
export interface PlaceToSee {
  readonly on: Id;
  /** Its longitude and its latitude, in degrees. */
  readonly at: Pair;
  /** In metres. */
  readonly width: number;
}

const hand: Reader<Hand> = (given) => {
  const [right, up, ...more] = Array.isArray(given.value) ? given.value : [];
  if (!Number.isFinite(right) || !Number.isFinite(up) || more.length > 0) {
    return refuse(given, 'Give two lengths [to the right, upward], in widths of the picture.');
  }
  return [right + 0, up + 0];
};

const glides = {
  zoom: record<Zoom>({
    zoom: number('how many times as wide the picture is to be, more than 0', (times) => times > 0),
    at: optional(hand),
  }),
  turn: record<{ turn: Hand }>({ turn: hand }),
  pace: record<{ pace: Pace | ByFlow }>({ pace: paceOrFlow(exactSpan) }),
};

const idOrNothing: Reader<Id | 'nothing'> = (given) => (given.value === 'nothing' ? given.value : id(given));

const placeToSee = record<PlaceToSee>({ on: id, at: pair, width: metres });

/** No name is longer than so many letters. */
const LONGEST = 200;

const typed: Reader<string> = ({ value, ...given }) => {
  if (typeof value === 'string' && value.length <= LONGEST) return value;
  return refuse({ value, ...given }, `Give what was typed, up to ${LONGEST} letters. It may be empty.`);
};

/** Reads an action that comes from outside, such as one out of a recorded session. */
export const action = oneForm<Action>({
  open: record<OpenView>({
    open: view,
    intent: optional(
      record<Intent>({ view, full: optional(metres), tracking: optional(oneOf('land', 'coordinates')) }),
    ),
    source: optional(oneOf('link')),
    tracking: optional(oneOf('land', 'coordinates')),
  }),
  ...glides,
  follow: record<{ follow: Tracking }>({ follow: oneOf('land', 'coordinates') }),
  choose: record<{ choose: Id }>({ choose: id }),
  date: record<ToDate>({ date: exactDate, doubt: optional(exactSpan), over: optional(placeToSee) }),
  glide: record<{ glide: Glided }>({ glide: oneForm<Glided>(glides) }),
  pick: record<{ pick: Id | 'nothing' }>({ pick: idOrNothing }),
  fly: record<{ fly: Goal }>({
    fly: oneForm<Goal>({
      to: record<ThingToSee>({ to: id, width: optional(metres) }),
      width: record<{ width: number }>({ width: metres }),
      spot: record<{ spot: SpotToSee }>({ spot: record<SpotToSee>({ at: hand, width: metres }) }),
      place: record<{ place: PlaceToSee }>({ place: placeToSee }),
    }),
  }),
  find: record<{ find: string }>({ find: typed }),
});
