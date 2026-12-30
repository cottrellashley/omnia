import { withCommas } from '../../contract/checked.ts';
import { asTyped, type NameEntry, type Piece, type TimeEntry, wordsTyped } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { nameOn, type Thing } from '../../contract/things.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { type Block, inOrder } from '../block.ts';
import { CannotCook } from '../cannot.ts';
import { type TownsOnGlobes, townsNamedIn } from './towns.ts';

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

/** Every name that anything in a block has had, by the letters that a person would type, and the towns of its globes. */
export function namesIn(block: Block, onGlobes: TownsOnGlobes = new Map()): Piece<NameEntry, string>[] {
  const towns = townsNamedIn(block, onGlobes);
  const entries = [
    ...block.things.flatMap((id) => {
      const { parent, ...thing } = block.thing(id);
      const width = block.ground(id)?.arrival;
      const { place } = thing;
      const of =
        width !== undefined && parent && place && 'ground' in place && (place.plate ?? NO_PLATE) === NO_PLATE
          ? { thing: id, place: { on: parent, at: place.ground, width } }
          : { thing: id };
      const entries = called(block, { ...thing, of, at: id, around: parent });
      return entries.map((entry) => {
        const town = towns.of(id, entry.from, entry.until);
        return town ? { ...entry, of: { thing: id, town } } : entry;
      });
    }),
    ...block.happenings.flatMap(({ id, where, ...happening }) => {
      const at = where === 'everywhere' ? block.root : where.thing;
      const place = where !== 'everywhere' &&
        where.width !== undefined &&
        where.ground && {
          on: at,
          at: where.ground,
          width: where.width,
        };
      return called(block, {
        ...happening,
        of: {
          happening: id,
          from: happening.life.start.date,
          ...(place && { place, doubt: happening.life.start.doubt }),
        },
        at,
        around: at,
      });
    }),
    ...towns.entries,
  ];
  return inPieces(entries, ({ typed }) => typed, inOrder, underEachWord);
}

/** An entry once for each word of its name, turned so that this word comes first. */
export function underEachWord(entry: NameEntry): readonly NameEntry[] {
  const words = wordsTyped(entry.typed);
  const turned = words.map((_, at) => [...words.slice(at), ...words.slice(0, at)].join(' '));
  return turned.length > 0 ? [...new Set(turned)].map((typed) => ({ ...entry, typed })) : [entry];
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

/**
 * Cuts an index into pieces. Of two entries with one key or one rank, the one that is given first comes first. What does not
 * fit into the first piece can stand in the others more than once, each time under another key.
 */
export function inPieces<Entry extends { readonly rank: number }, Key>(
  given: readonly Entry[],
  keyOf: (entry: Entry) => Key,
  order: (a: Key, b: Key) => number,
  furtherOf: (entry: Entry) => readonly Entry[] = (entry) => [entry],
): Piece<Entry, Key>[] {
  const byKey = (a: Entry, b: Entry) => order(keyOf(a), keyOf(b));
  const entries = given.toSorted(byKey);
  const highest = new Set(entries.toSorted((a, b) => b.rank - a.rank).slice(0, MOST_ENTRIES));
  const others = entries
    .filter((entry) => !highest.has(entry))
    .flatMap(furtherOf)
    .toSorted(byKey);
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
