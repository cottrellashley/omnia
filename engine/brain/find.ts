import { asTyped, type NameEntry, type Piece } from '../../contract/directory.ts';
import type { Known } from '../plan/known.ts';

/* A search for a name, as somebody types it. It looks through the index of names, and shows nothing by itself. */

/** What was found, the best first. Or the pieces of the index that are not here yet, before which nobody can say. */
export type Search =
  | { readonly found: readonly NameEntry[]; readonly missing?: undefined }
  | { readonly found?: undefined; readonly missing: readonly number[] };

/** So many names are given at most. Whoever looks for another one types a letter more. */
const MOST_FOUND = 50;

/** And in so many further pieces of the index one search looks at most. */
const MOST_PIECES = 8;

/**
 * Finds what goes by a name. Each word that was typed has to begin a word of that name, in any order. So "andromeda" finds
 * "The Andromeda galaxy", and "cloud mag" the Large Magellanic Cloud. Where nothing was typed, it gives what ranks highest.
 *
 * What ranks highest of all stands in the first piece of the index, and so is found by any of its words. Where a block has
 * more names than a few pieces hold, all others are found by how they begin.
 */
export function findByName(known: Known, typed: string): Search {
  const first = known.names(0);
  if (!first) return { missing: [0] };
  const sought = asTyped(typed).trim();
  const pieces = furtherPieces(first, sought).map((piece) => ({ piece, held: known.names(piece) }));
  const missing = pieces.flatMap(({ piece, held }) => (held ? [] : [piece]));
  if (missing.length > 0) return { missing };
  return { found: bestIn([first, ...pieces.flatMap(({ held }) => held ?? [])], sought) };
}

/** Which of the further pieces to look in. They go by their first name, so one that is just what was typed is not missed. */
function furtherPieces({ further }: Piece<NameEntry, string>, sought: string): readonly number[] {
  // No name outside the first piece ranks higher than one in it.
  if (sought === '') return [];
  const all = further.map(({ from, piece }, at) => ({ from, piece, next: further[at + 1]?.from }));
  const mayHold = all.filter(({ from, next }) => {
    return from.slice(0, sought.length) <= sought && (next === undefined || next >= sought);
  });
  const read = all.length <= MOST_PIECES ? all : mayHold.slice(0, MOST_PIECES);
  return read.map(({ piece }) => piece);
}

function bestIn(pieces: readonly Piece<NameEntry, string>[], sought: string): readonly NameEntry[] {
  const words = wordsIn(sought);
  const matches = pieces
    .flatMap(({ entries }) => entries)
    .flatMap((entry) => {
      const own = wordsIn(entry.typed);
      if (!words.every((word) => own.some((other) => other.startsWith(word)))) return [];
      return [{ entry, isWhole: words.length > 0 && words.every((word) => own.includes(word)) }];
    })
    .sort((one, other) => {
      if (one.isWhole !== other.isWhole) return one.isWhole ? -1 : 1;
      return other.entry.rank - one.entry.rank || (one.entry.typed < other.entry.typed ? -1 : 1);
    });
  const best = new Map<string, NameEntry>();
  for (const { entry } of matches) {
    const told = asTold(entry);
    if (!best.has(told)) best.set(told, entry);
  }
  return [...best.values()].slice(0, MOST_FOUND);
}

/** What a person can tell two entries apart by. Of many that are told alike, such as the small worlds, one is enough. */
function asTold({ name, within, of, from }: NameEntry): string {
  return JSON.stringify([name, within, 'happening' in of ? from : 'a thing']);
}

function wordsIn(typed: string): readonly string[] {
  return typed.split(/[^\p{L}\p{M}\p{N}]+/u).filter((word) => word !== '');
}
