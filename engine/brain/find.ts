import { asTyped, type NameEntry, type Piece, wordsTyped } from '../../contract/directory.ts';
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
 * What ranks highest of all stands in the first piece of the index. Where a block has more names than a few pieces hold, the
 * others are looked for by the longest word that was typed, because each of them stands there under every word that it has.
 */
export function findByName(known: Known, typed: string): Search {
  const first = known.names(0);
  if (!first) return { missing: [0] };
  const sought = wordsTyped(asTyped(typed));
  const pieces = furtherPieces(first, sought).map((piece) => ({ piece, held: known.names(piece) }));
  const missing = pieces.flatMap(({ piece, held }) => (held ? [] : [piece]));
  if (missing.length > 0) return { missing };
  return { found: bestIn([first, ...pieces.flatMap(({ held }) => held ?? [])], sought) };
}

/**
 * Which of the further pieces to look in. First come those with the names that begin with all that was typed, the longest
 * word of it first. So a name that was typed in full is never missed, however many others begin like it.
 */
function furtherPieces({ further }: Piece<NameEntry, string>, sought: readonly string[]): readonly number[] {
  const all = further.map(({ from, piece }, at) => ({ from, piece, next: further[at + 1]?.from }));
  const [longest] = sought.toSorted((one, other) => other.length - one.length);
  // No name outside the first piece ranks higher than one in it.
  if (longest === undefined) return [];
  if (all.length <= MOST_PIECES) return all.map(({ piece }) => piece);
  const mayHold = (beginning: string) =>
    all.flatMap(({ from, piece, next }) => {
      const isIn = from.slice(0, beginning.length) <= beginning && (next === undefined || next >= beginning);
      return isIn ? [piece] : [];
    });
  const at = sought.indexOf(longest);
  const inFull = [...sought.slice(at), ...sought.slice(0, at)].join(' ');
  return [...new Set([...mayHold(inFull), ...mayHold(longest)])].slice(0, MOST_PIECES);
}

function bestIn(pieces: readonly Piece<NameEntry, string>[], words: readonly string[]): readonly NameEntry[] {
  const matches = pieces
    .flatMap(({ entries }) => entries)
    .flatMap((entry) => {
      const own = wordsTyped(entry.typed);
      if (!words.every((word) => own.some((other) => other.startsWith(word)))) return [];
      // A named town takes precedence over a district that merely includes its name.
      const exact =
        ('town' in entry.of || 'place' in entry.of) &&
        words.length > 0 &&
        asTyped(entry.name) === words.join(' ');
      return [{ entry, exact, isWhole: words.length > 0 && words.every((word) => own.includes(word)) }];
    })
    .sort((one, other) => {
      if (one.exact !== other.exact) return one.exact ? -1 : 1;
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

/**
 * What a person can tell two entries apart by. Of many that are told alike one is enough, as of the small worlds, or of the
 * towns of one name in one part of the world. A town that was left stands there with a date.
 */
function asTold({ name, within, of, from, until }: NameEntry): string {
  const when = 'happening' in of ? from : 'thing' in of ? undefined : until;
  return JSON.stringify([name, within, when]);
}
