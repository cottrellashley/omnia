import type { Substance } from './outside.ts';
import {
  andThen,
  type Given,
  inside,
  list,
  name,
  optional,
  type Reader,
  record,
  say,
  under,
} from './reading.ts';
import type { DateWithDoubt } from './time/given.ts';
import type { Dating } from './time/life.ts';
import { dateOf, eachIsLater, eachSaysWhen, type When, whenIn } from './time/when.ts';

/**
 * What fills a thing from a date on, wherever nothing else in it lies: a glow of plasma at first, and thin gas later. A zoom
 * into the middle of such a thing leads down into that. Without a date it does from the start.
 */
export interface FillsFrom extends Substance {
  readonly date?: DateWithDoubt;
}

/** The same as a recipe gives it. An entry may say how long after the start of the thing it comes. */
export type FillsInRecipe = readonly (When & Substance)[];

export function fillsInRecipe(dating: Dating): Reader<FillsInRecipe> {
  const entry = record<FillsInRecipe[number]>({
    ...whenIn(dating),
    material: name,
    state: optional(name),
  });
  return andThen(list(entry), eachSaysWhen);
}

/** What fills a thing with this start, as its recipe gives it. */
export function fillsOf(start: DateWithDoubt, fills: FillsInRecipe, given: Given): readonly FillsFrom[] {
  const dated = fills.map(({ material, state, ...when }): FillsFrom => {
    const date = dateOf(when, start);
    return { ...(date && { date }), material, ...(state !== undefined && { state }) };
  });
  const [first] = dated;
  if (first && dated.length === 1 && !first.date) {
    const said =
      'With one entry nothing changes. Give its "material" and its "state" by themselves, and leave this out.';
    say(given, said);
  }
  const same = dated.findIndex(({ material, state }, at) => {
    const before = dated[at - 1];
    return before?.material === material && before.state === state;
  });
  if (same > 0)
    say(inside(given, same), 'It is filled with the same before this. Take this out, or correct it.');
  return eachIsLater(dated, start, given);
}

/** Refuses a thing that says twice what it is made of. */
export function madeOfOnce(
  { material, filledWith }: { readonly material?: string; readonly filledWith?: unknown },
  given: Given,
): void {
  if (material === undefined || filledWith === undefined) return;
  const said =
    'This has a "material" and a "filled with". The first says what a thing is made of for as long as it is there, and the second goes by the date. Keep one of the two.';
  say(under(given, 'filled with'), said);
}
