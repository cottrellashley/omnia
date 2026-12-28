import { type Turn, turnsOf } from '../../contract/pictures-by-date.ts';
import { addSpan, compareDates, type ExactDate, type Stretch } from '../../contract/time/dates.ts';
import type { Key } from './keys.ts';

/*
 * What the tiles of a picture show through the years.
 *
 * Several sheets can hold one tile, each for some years. The tiles that the same sheets hold make one lot, because they
 * change on the same dates.
 */

/** Some tiles, and what they show from each key on. */
export interface Lot {
  /** Each in one word. */
  readonly tiles: readonly string[];
  readonly keys: readonly Pick<Key, 'from' | 'blends'>[];
  /** The sheet that they show at each key, by its place in the list of those of the picture. */
  readonly shows: readonly number[];
}

/** Puts the tiles together that the same sheets hold. `holders` tells for each tile, in one word, which sheets those are. */
export function lotsOf(
  holders: ReadonlyMap<string, readonly number[]>,
  sheets: Parameters<typeof turnsOf>[0],
  lasts: Stretch,
): Lot[] {
  const lots = Map.groupBy(holders.keys(), (tile) => holders.get(tile)?.join(' '));
  return [...lots.values()].map((tiles) => {
    const own = holders.get(tiles[0] as string) ?? [];
    const turns = turnsOf(own.map((at) => sheets[at] ?? {}));
    const steps = turns.flatMap((turn, at) => stepsOf(turn, turns[at - 1]));
    const kept = eachDateOnce(steps, lasts);
    return {
      tiles,
      keys: kept.map(({ from, blends }) => ({ from: from ?? lasts.from, blends })),
      shows: kept.map(({ sheet }) => own[sheet] as number),
    };
  });
}

interface Step extends Pick<Key, 'blends'> {
  readonly from?: ExactDate;
  readonly sheet: number;
}

/** The keys that a change needs: one where it is over at once, or else one where it begins and one where it is over. */
function stepsOf({ from, sheet = -1, takes }: Turn, before: Turn | undefined): Step[] {
  if (!from) return [{ sheet, blends: false }];
  if (!takes || before?.sheet === undefined) return [{ from, sheet, blends: false }];
  return [
    { from, sheet: before.sheet, blends: true },
    { from: addSpan(from, takes), sheet, blends: false },
  ];
}

/**
 * Leaves out what is over before the map begins, or begins once it is gone. Where one change begins as the last one ends,
 * two steps have one date, and the later one tells both.
 */
function eachDateOnce(steps: readonly Step[], { from, to }: Stretch): Step[] {
  const isBy = (step: Step, date: ExactDate) => !step.from || compareDates(step.from, date) <= 0;
  const once = steps.filter((step, at) => {
    const next = steps[at + 1]?.from;
    return !next || !step.from || compareDates(next, step.from) !== 0;
  });
  const there = once.slice(
    Math.max(
      0,
      once.findLastIndex((step) => isBy(step, from)),
    ),
  );
  const kept = there.filter((step, at) => {
    return at === 0 || there[at - 1]?.blends || (step.from && compareDates(step.from, to) < 0);
  });
  // What the last one would go over into comes only once the map is gone.
  return kept.map((step, at) => (at === kept.length - 1 ? { ...step, blends: false } : step));
}
