import {
  compareDates,
  type ExactDate,
  goneOn,
  inSeconds,
  NANOSECONDS_A_SECOND,
  type Span,
  STEPS_A_NANOSECOND,
  spanBetween,
  spanOf,
  spanOfSteps,
} from './dates.ts';
import { type Flow, type FlowStep, onlyStep, stepsRound } from './flow.ts';

/*
 * How a date runs by a flow. It takes logarithms, which two machines may round in two ways. So nothing here goes into a
 * page, and the cook never comes to this file.
 */

/** The date after so many seconds of watching. Fewer than 0 of them run it back. */
export function dateAfter(flow: Flow, date: ExactDate, seconds: number): ExactDate {
  if (seconds === 0) return date;
  const way = Math.sign(seconds);
  const { piece, end } = pieceAhead(flow, date, way);
  const left = end ? Math.abs(seconds) - secondsIn(piece, date, end) : -1;
  if (end && left >= 0) return dateAfter(flow, end, way * left);
  const { slow, side, growth } = piece;
  const watched = secondsIn(piece, slow.date, date) + side * seconds;
  const fromStep = distanceIn(watched, inSeconds(slow.pace), growth);
  const fromHere = distanceIn(Math.abs(seconds), paceIn(piece, date), way * side * growth);
  // Both lead to the same date. The shorter of the two ways is rounded less.
  return fromHere < fromStep ? moved(date, way * fromHere) : moved(slow.date, side * fromStep);
}

/** How many seconds of watching lie between two dates, whichever comes first. */
export function secondsBetween(flow: Flow, from: ExactDate, to: ExactDate): number {
  const way = Math.sign(compareDates(to, from));
  if (way === 0) return 0;
  const { piece, end } = pieceAhead(flow, from, way);
  if (!end || way * compareDates(to, end) <= 0) return secondsIn(piece, from, to);
  return secondsIn(piece, from, end) + secondsBetween(flow, end, to);
}

/**
 * What lies between two steps of a flow, or beyond its last on either side. All in it is reckoned from the step at which
 * the pace is slower, because there a small slip would show.
 */
interface Piece {
  readonly slow: FlowStep;
  /** 1 where the piece comes after that step, and -1 where it comes before. */
  readonly side: number;
  /** How much the pace grows for each second of the block that lies between a date and that step. */
  readonly growth: number;
}

/** The piece that a date goes through next, one way or the other, and the date at which that ends. */
function pieceAhead(flow: Flow, date: ExactDate, way: number): { piece: Piece; end?: ExactDate } {
  const { before, after } = stepsRound(flow, date, way);
  const end = way > 0 ? after : before;
  return { piece: pieceBetween(before, after), ...(end && { end: end.date }) };
}

function pieceBetween(before: FlowStep | undefined, after: FlowStep | undefined): Piece {
  if (!before || !after) return { slow: onlyStep(before, after), side: before ? 1 : -1, growth: 0 };
  const [from, to] = [inSeconds(before.pace), inSeconds(after.pace)];
  const growth = Math.abs(to - from) / inSeconds(spanBetween(before.date, after.date));
  return from <= to ? { slow: before, side: 1, growth } : { slow: after, side: -1, growth };
}

/** The pace at a date of a piece, in seconds for each second of watching. */
function paceIn({ slow, growth }: Piece, date: ExactDate): number {
  return inSeconds(slow.pace) + growth * distanceBetween(slow.date, date);
}

/** How many seconds of watching lie between two dates of a piece. They are reckoned from the one with the slower pace. */
function secondsIn(piece: Piece, from: ExactDate, to: ExactDate): number {
  const [distance, pace] = [distanceBetween(from, to), Math.min(paceIn(piece, from), paceIn(piece, to))];
  const { growth } = piece;
  return growth === 0 ? distance / pace : Math.log1p((growth * distance) / pace) / growth;
}

/** How far the date comes in so many seconds of watching, where the pace grows evenly with the way that it goes. */
function distanceIn(seconds: number, pace: number, growth: number): number {
  return growth === 0 ? pace * seconds : (pace * Math.expm1(growth * seconds)) / growth;
}

/** How many seconds of the block lie between two dates. */
function distanceBetween(from: ExactDate, to: ExactDate): number {
  return Math.abs(inSeconds(spanBetween(from, to)));
}

function moved(date: ExactDate, seconds: number): ExactDate {
  return goneOn(date, spanIn(seconds));
}

/** Some seconds as an exact span. They are known to 16 digits or so. What is finer than a nanosecond gets 15 of them. */
function spanIn(seconds: number): Span {
  if (Math.abs(seconds) >= 0.001) return spanOf(BigInt(Math.round(seconds * NANOSECONDS_A_SECOND)));
  const [digits = '0', power = '0'] = seconds.toExponential(14).replace('.', '').split('e');
  const steps = BigInt(digits) * BigInt(NANOSECONDS_A_SECOND) * STEPS_A_NANOSECOND;
  return spanOfSteps(steps, 10n ** BigInt(14 - Number(power)));
}
