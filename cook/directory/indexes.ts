import { withCommas } from '../../contract/checked.ts';
import { asTyped, type NameEntry, type Piece, type TimeEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import { nameOn, type Thing } from '../../contract/things.ts';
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
  const entries = [
    ...block.things.flatMap((id) => {
      const { parent, ...thing } = block.thing(id);
      return called(block, { ...thing, of: { thing: id }, at: id, around: parent });
    }),
    ...block.happenings.flatMap(({ id, where, ...happening }) => {
      const at = where === 'everywhere' ? block.root : where.thing;
      return called(block, {
        ...happening,
        of: { happening: id, from: happening.life.start.date },
        at,
        around: at,
      });
    }),
  ];
  return inPieces(entries, ({ typed }) => typed, inOrder);
}

/** The entries of something, one for each name that it has had. */
function called(
  block: Block,
  {
    names,
    life,
    around,
    of,
    at,
    rank,
  }: Pick<Thing, 'names' | 'life' | 'rank'> &
    Pick<NameEntry, 'of' | 'at'> & { readonly around: Id | undefined },
): NameEntry[] {
  return names.map(({ name, language, start, end }) => {
    const from = [life.start, ...(start ? [start] : [])].map(({ date }) => date).reduce(later);
    const until = [life.end, end].flatMap((end) => (end ? [end.date] : [])).toSorted(compareDates)[0];
    const within = nameRound(block, around, from);
    return {
      name,
      language,
      typed: asTyped(name),
      of,
      at,
      from,
      ...(until && { until }),
      ...(within !== undefined && { within }),
      rank,
    };
  });
}

/** What the nearest thing is called that has a name on a date, from some thing on outward. */
function nameRound(block: Block, id: Id | undefined, date: ExactDate): string | undefined {
  if (id === undefined) return undefined;
  const { names, parent } = block.thing(id);
  return nameOn(date, names) ?? nameRound(block, parent, date);
}

function later(one: ExactDate, other: ExactDate): ExactDate {
  return compareDates(one, other) < 0 ? other : one;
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
