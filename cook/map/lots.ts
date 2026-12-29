import { type Change, changesOf } from '../../contract/pictures-by-date.ts';
import { addSpan, compareDates, type ExactDate, type Stretch } from '../../contract/time/dates.ts';
import type { Key } from './keys.ts';

/*
 * What the tiles of a picture show through the years.
 *
 * Several sheets can hold one tile, each for some years. The tiles that the same sheets hold make one lot, because they
 * change on the same dates.
 *
 * On a date on which a tile shows nothing, the tile over it shows in its place. That is so where none of its own sheets
 * has a life then. It is so as well where it has only its usual look, and the tile over it does not show that. An old look
 * may be told more coarsely than the usual one, and who comes closer would else see the ground of today.
 */

/** Some tiles, and what they show from each key on. */
export interface Lot {
  /** Each in one word. */
  readonly tiles: readonly string[];
  readonly keys: readonly Pick<Key, 'from' | 'blends'>[];
  /** The sheet that they show at each key, by its place in the list of those of the picture, or `NONE`. */
  readonly shows: readonly number[];
  /** Whether the ground has its usual look there from each key on, on these tiles or on those over them. */
  readonly isUsual: readonly boolean[];
}

/** What a lot shows where the tiles over it show in its place. */
export const NONE = -1;

/** Which sheets hold a tile, by their places in the list of those of the picture, and the lot of the tile over it. */
export interface Holder {
  readonly sheets: readonly number[];
  readonly over?: Lot;
}

/** Puts the tiles of one level together that change alike. `holders` tells of each tile, in one word, what it shows. */
export function lotsOf(
  holders: ReadonlyMap<string, Holder>,
  sheets: Parameters<typeof changesOf>[0],
  lasts: Stretch,
): Lot[] {
  const lots = new Map<Lot | undefined, Map<string, [Holder, string[]]>>();
  for (const [tile, holder] of holders) {
    const beside = lots.get(holder.over) ?? new Map<string, [Holder, string[]]>();
    lots.set(holder.over, beside);
    const alike = holder.sheets.join(' ');
    const [, tiles] = beside.get(alike) ?? [holder, []];
    beside.set(alike, [holder, [...tiles, tile]]);
  }
  return [...lots.values()].flatMap((beside) => {
    return [...beside.values()].map(([holder, tiles]) => ({ tiles, ...shownBy(holder, sheets, lasts) }));
  });
}

function shownBy(
  { sheets: own, over }: Holder,
  sheets: Parameters<typeof changesOf>[0],
  lasts: Stretch,
): Omit<Lot, 'tiles'> {
  const changes = changesOf(own.map((at) => sheets[at] ?? {}));
  const steps = changes.flatMap((change, at) => stepsOf(change, changes[at - 1]));
  const stretches = eachDateOnce(steps, lasts).map(({ from = lasts.from, sheet, blends }): Shows => {
    const at = own[sheet] ?? NONE;
    const isUsual = !blends && (at === NONE || !sheets[at]?.life);
    return { from, sheet: at, blends, isUsual };
  });
  const seen = over ? underOther(stretches, over) : stretches;
  return {
    keys: seen.map(({ from, blends }) => ({ from, blends })),
    shows: seen.map(({ sheet }) => sheet),
    isUsual: seen.map(({ isUsual }) => isUsual),
  };
}

/** What a tile shows from a date on. */
interface Shows {
  readonly from: ExactDate;
  readonly sheet: number;
  readonly blends: boolean;
  readonly isUsual: boolean;
}

/** Leaves the usual look of a tile out for as long as the tile over it shows another. */
function underOther(stretches: readonly Shows[], over: Lot): Shows[] {
  const cut = stretches.flatMap((own, at): Shows[] => {
    if (!own.isUsual) return [own];
    const next = stretches[at + 1]?.from;
    const begun = over.keys.findLastIndex(({ from }) => compareDates(from, own.from) <= 0);
    return over.keys.flatMap(({ from }, place): Shows[] => {
      if (place < begun || (next && compareDates(from, next) >= 0)) return [];
      const isUsual = over.isUsual[place] === true;
      return [
        { from: place <= begun ? own.from : from, sheet: isUsual ? own.sheet : NONE, blends: false, isUsual },
      ];
    });
  });
  return cut.filter(({ sheet, blends, isUsual }, at) => {
    const before = cut[at - 1];
    return !before || before.blends || blends || before.sheet !== sheet || before.isUsual !== isUsual;
  });
}

interface Step extends Pick<Key, 'blends'> {
  readonly from?: ExactDate;
  /** The place of the sheet in the list of those that hold the tile. */
  readonly sheet: number;
}

/** The keys that a change needs: one where it is over at once, or else one where it begins and one where it is over. */
function stepsOf({ from, sheet = NONE, takes }: Change, before: Change | undefined): Step[] {
  if (!from) return [{ sheet, blends: false }];
  // Nothing can go over into nothing, nor come out of it.
  if (!takes || sheet === NONE || before?.sheet === undefined) return [{ from, sheet, blends: false }];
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
