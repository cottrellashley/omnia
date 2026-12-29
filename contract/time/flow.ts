import { metres } from '../places.ts';
import { andThen, type Given, list, optional, type Reader, record } from '../reading.ts';
import { compareDates, type ExactDate, inSteps, spanBetween, spanOfSteps } from './dates.ts';
import type { DateWithDoubt } from './given.ts';
import { type Dating, duration } from './life.ts';
import type { Pace } from './pace.ts';
import { dateOf, eachIsLater, eachSaysWhen, type When, whenIn } from './when.ts';

/**
 * How fast time runs for a thing at each date of its life: slowly where much happens in it, and fast where little does.
 * The date runs by it for as long as nobody sets a pace. Decision note D-0027 gives the rule.
 *
 * Its steps stand in order of date. On the way from one to the next the pace changes evenly with the date. So in each
 * second of watching it grows, or shrinks, by the same share of itself, and two steps are enough for a run through many
 * powers of ten. Before the first step and after the last the pace stays as it is there.
 */
export type Flow = readonly FlowStep[];

/** The pace at one date. It is always more than nothing. */
export interface FlowStep {
  readonly date: ExactDate;
  readonly pace: Pace;
  /** How slowly time runs for whoever is close. Without this, it runs as fast from close by as from afar. */
  readonly close?: CloseBy;
}

/**
 * How time runs in a picture that has come close, by decision note D-0231. From afar a day may pass in some seconds. In a
 * street whoever goes by would be gone before anybody saw it. So the closer a picture is, the slower time runs in it.
 */
export interface CloseBy {
  /** The widest picture that is close, in metres. */
  readonly within: number;
  /** The pace in a picture as wide as that. In a narrower one time runs as many times slower as that is narrower. */
  readonly pace: Pace;
}

/** The pace of a flow at a date. */
export function paceAt(flow: Flow, date: ExactDate): Pace {
  const { before, after } = stepsRound(flow, date, 1);
  if (!before || !after) return onlyStep(before, after).pace;
  const [whole, gone] = [after.date, date].map((to) => inSteps(spanBetween(before.date, to)));
  const [from, to] = [inSteps(before.pace), inSteps(after.pace)];
  return spanOfSteps(from * (whole ?? 1n) + (to - from) * (gone ?? 0n), whole);
}

/** The two steps that a date lies between. One that falls on a step lies in the piece that it goes through next. */
export function stepsRound(
  flow: Flow,
  date: ExactDate,
  way: number,
): { before?: FlowStep; after?: FlowStep } {
  const next = flow.findIndex((step) => {
    const apart = compareDates(step.date, date);
    return way > 0 ? apart > 0 : apart >= 0;
  });
  const at = next < 0 ? flow.length : next;
  const [before, after] = [flow[at - 1], flow[at]];
  return { ...(before && { before }), ...(after && { after }) };
}

/** Before the first step of a flow only the one after it counts, and after the last only the one before it. */
export function onlyStep(before: FlowStep | undefined, after: FlowStep | undefined): FlowStep {
  const step = before ?? after;
  if (!step) throw new RangeError('A flow has at least one step.');
  return step;
}

/** A step as a recipe gives it: at a date, or so long after the start of the thing. Only the first may leave out both. */
export interface StepInRecipe extends When, Omit<FlowStep, 'date'> {}

export function stepsInRecipe(dating: Dating): Reader<readonly StepInRecipe[]> {
  const pace = duration(dating);
  const close = optional(record<CloseBy>({ within: metres, pace }));
  const step = record<StepInRecipe>({ ...whenIn(dating), pace, close });
  return andThen(list(step), eachSaysWhen);
}

/** The flow of a thing with this start, from its steps as its recipe gives them. */
export function flowOf(start: DateWithDoubt, steps: readonly StepInRecipe[], given: Given): Flow {
  const dated = steps.map(({ pace, close, ...when }) => {
    return { date: dateOf(when, start) ?? start, pace, ...(close && { close }) };
  });
  return eachIsLater(dated, start, given).map(({ date, ...step }) => ({ date: date.date, ...step }));
}
