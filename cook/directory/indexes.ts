import { withCommas } from '../../contract/checked.ts';
import { asTyped, type NameEntry, type Piece, type TimeEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { NameByDate } from '../../contract/things.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { type Block, inOrder } from '../block.ts';
import { CannotCook } from '../cannot.ts';

/** How many entries a piece of an index holds at most. */
export const MOST_ENTRIES = 128;

/** How many further pieces the first one can name, so that it stays small as well. */
export const MOST_PIECES = 1024;

/** The happenings of a block, by the date on which each starts. */
export function timesIn(block: Block): Piece<TimeEntry, ExactDate>[] {
  const entries = block.happenings.map(({ id, names, life, where, rank, clock, begins, ends }): TimeEntry => {
    const way = where === 'everywhere' ? undefined : wayTo(block, where.thing);
    return { id, names, life, where, ...(way && { way }), rank, ...(clock && { clock }), begins, ends };
  });
  return inPieces(entries, ({ life }) => life.start.date, compareDates);
}

/** Every thing from the root of the tree down to one. */
function wayTo(block: Block, id: Id): readonly Id[] {
  const { parent } = block.thing(id);
  return [...(parent === undefined ? [] : wayTo(block, parent)), id];
}

/** Every name that anything in a block has had, by the letters that a person would type. */
export function namesIn(block: Block): Piece<NameEntry, string>[] {
  const called = (names: readonly NameByDate[], rest: Pick<NameEntry, 'of' | 'rank'>) => {
    return names.map((name): NameEntry => ({ ...name, typed: asTyped(name.name), ...rest }));
  };
  const entries = [
    ...block.things.flatMap((id) => {
      const { names, rank } = block.thing(id);
      return called(names, { of: { thing: id }, rank });
    }),
    ...block.happenings.flatMap(({ id, names, life, rank }) => {
      return called(names, { of: { happening: id, from: life.start.date }, rank });
    }),
  ];
  return inPieces(entries, ({ typed }) => typed, inOrder);
}

/** Cuts an index into pieces. Of two entries with one key or one rank, the one that is given first comes first. */
export function inPieces<Entry extends { readonly rank: number }, Key>(
  given: readonly Entry[],
  keyOf: (entry: Entry) => Key,
  order: (a: Key, b: Key) => number,
): Piece<Entry, Key>[] {
  const entries = given.toSorted((a, b) => order(keyOf(a), keyOf(b)));
  const highest = new Set(entries.toSorted((a, b) => b.rank - a.rank).slice(0, MOST_ENTRIES));
  const others = entries.filter((entry) => !highest.has(entry));
  const further = Array.from({ length: Math.ceil(others.length / MOST_ENTRIES) }, (_, at) => {
    return others.slice(at * MOST_ENTRIES, (at + 1) * MOST_ENTRIES);
  });
  if (further.length > MOST_PIECES) {
    throw new CannotCook(
      `An index of the directory would hold ${withCommas(entries.length)} entries, and with two requests no more than ${withCommas(MOST_ENTRIES * (MOST_PIECES + 1))} can be found. This is a limit of the cook and not a fault in the recipes: the way that it cuts an index has to change first.`,
    );
  }
  const first: Piece<Entry, Key> = {
    entries: entries.filter((entry) => highest.has(entry)),
    further: further.map(([entry], at) => ({ from: keyOf(entry as Entry), piece: at + 1 })),
  };
  return [first, ...further.map((entries) => ({ entries, further: [] }))];
}
