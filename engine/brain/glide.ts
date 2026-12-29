import limits from '../../limits/limits.json' with { type: 'json' };
import type { Hand } from './hand.ts';

/*
 * How a zoom and a drag glide, by decision note D-0091. What a hand asks for is added to what is still to go, and each
 * picture does a part of that. The part follows from how long the picture lasts. So as much is done after a second however
 * many pictures that has.
 */

/** What is still to go of a zoom and of a turn. */
export interface Glide {
  /** How wide the view is once the zoom has come to its end. */
  readonly width?: number;
  /** The spot of the picture at which that is asked for, where it is not the middle. */
  readonly at?: Hand;
  /** So far a hand would still have to go for what is left of the turn. */
  readonly turn?: Hand;
}

/** What a picture does of a glide. */
export interface Gliding {
  /** How wide the view is after it. */
  readonly width?: number;
  readonly turn?: Hand;
  /** What is still to go from there on. */
  readonly rest?: Glide;
}

const { percent, afterSeconds, lastPercent } = limits.pictures.glide;

/** So little of the width goes at once, because nobody sees it go. */
const LAST = lastPercent / 100;

/** What a picture that lasts for so many seconds does of a glide, in a view of some width. */
export function glideOn({ width: to, at, turn }: Glide, width: number, seconds: number): Gliding {
  const left = (1 - percent / 100) ** (seconds / afterSeconds);
  const doneAt = to === undefined || Math.abs(Math.log(to / width)) * left <= LAST;
  const isTurned = !turn || Math.hypot(...turn) * left <= LAST;
  const rest: Glide = {
    ...(!doneAt && { width: to, ...(at && { at }) }),
    ...(!isTurned && { turn: [turn[0] * left, turn[1] * left] }),
  };
  return {
    ...(to !== undefined && { width: doneAt ? to : to * (width / to) ** left }),
    ...(turn && { turn: isTurned ? turn : [turn[0] * (1 - left), turn[1] * (1 - left)] }),
    ...((!doneAt || !isTurned) && { rest }),
  };
}

/**
 * A glide after a hand has asked for another zoom, which makes the picture so many times as wide. All that is still to go is
 * for the spot at which the last one was asked for.
 */
export function zoomOn({ width: to, at: _, ...rest }: Glide, width: number, times: number, at?: Hand): Glide {
  return { ...rest, width: (to ?? width) * times, ...(at && { at }) };
}

/** A glide after a hand has gone further over the picture. */
export function turnOn({ turn: [right, up] = [0, 0], ...rest }: Glide, hand: Hand): Glide {
  return { ...rest, turn: [right + hand[0], up + hand[1]] };
}

/**
 * The same glide once the width of the view is counted at another thing. The picture is to become as many times wider or
 * narrower as it was to before.
 */
export function countedAnew({ width: to, ...rest }: Glide, before: number, after: number): Glide {
  return to === undefined ? rest : { ...rest, width: after === before ? to : to * (after / before) };
}
