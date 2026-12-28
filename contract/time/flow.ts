import { andThen, type Given, inside, list, optional, type Reader, record, say } from '../reading.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  type Span,
  spanBetween,
  spanOf,
  toNanoseconds,
} from './dates.ts';
import type { DateWithDoubt } from './given.ts';
import { type Dating, date, duration } from './life.ts';
import type { Pace } from './pace.ts';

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
}

/** The pace of a flow at a date. */
export function paceAt(flow: Flow, date: ExactDate): Pace {
  const { before, after } = stepsRound(flow, date, 1);
  if (!before || !after) return onlyStep(before, after).pace;
  const [whole, gone] = [after.date, date].map((to) => toNanoseconds(spanBetween(before.date, to)));
  const [from, to] = [toNanoseconds(before.pace), toNanoseconds(after.pace)];
  return spanOf(from * (whole ?? 1n) + (to - from) * (gone ?? 0n), whole);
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
export interface StepInRecipe {
  readonly date?: DateWithDoubt;
  readonly after?: Span;
  readonly pace: Pace;
}

export function stepsInRecipe(dating: Dating): Reader<readonly StepInRecipe[]> {
  const step = record<StepInRecipe>({
    date: optional(date(dating)),
    after: optional(duration(dating)),
    pace: duration(dating),
  });
  return andThen(list(step), (steps, given) => {
    for (const [at, { date, after }] of steps.entries()) {
      if (date && after) {
        say(inside(given, at, 'after'), 'This has a "date" and an "after". Keep one of the two.');
      }
      if (at > 0 && !date && !after) {
        say(
          inside(given, at),
          'This has no "date" and no "after". Only the first of a list can leave out both.',
        );
      }
    }
    return steps;
  });
}

/** The flow of a thing that starts at some date, from its steps as its recipe gives them. */
export function flowOf(start: ExactDate, steps: readonly StepInRecipe[], given: Given): Flow {
  const flow = steps.map(({ date, after, pace }): FlowStep => {
    return { date: after ? addSpan(start, after) : (date?.date ?? start), pace };
  });
  const late = flow.findIndex(({ date }, at) => {
    const before = flow[at - 1];
    return before !== undefined && compareDates(before.date, date) >= 0;
  });
  if (late < 0) return flow;
  return say(inside(given, late), 'This is no later than the one before it. Put the list in order of date.');
}
