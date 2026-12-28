import { expect, test } from 'vitest';
import type { Piece } from '../../contract/directory.ts';
import { inOrder } from '../../cook/block.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { inPieces, MOST_ENTRIES, MOST_PIECES } from '../../cook/directory/indexes.ts';
import { randomWholes } from '../random.ts';

interface Entry {
  readonly key: string;
  readonly rank: number;
  readonly at: number;
}

const cut = (entries: readonly Entry[]) => inPieces(entries, ({ key }) => key, inOrder);

/** Random entries, of which some share a key and many share a rank. */
function randomEntries(seed: bigint, count: number): Entry[] {
  const random = randomWholes(seed);
  return Array.from({ length: count }, (_, at) => {
    return { key: random(0, 3 * count).toString(36), rank: random(1, 101), at };
  });
}

/** All that has some key, from the first piece and every further one that may hold it. */
function lookedUp([first, ...further]: readonly Piece<Entry, string>[], key: string): Entry[] {
  const named = first?.further ?? [];
  const mayHold = named.filter(({ from }, at) => {
    const next = named[at + 1]?.from;
    return from <= key && (next === undefined || key <= next);
  });
  const read = mayHold.map(({ piece }) => further[piece - 1]);
  return [first, ...read].flatMap((piece) => piece?.entries.filter((entry) => entry.key === key) ?? []);
}

test('every entry is found by its key, in the first piece or in one that this names', () => {
  for (const [seed, count] of [
    [1n, 0],
    [2n, 1],
    [3n, MOST_ENTRIES],
    [4n, MOST_ENTRIES + 1],
    [5n, 5000],
  ] as const) {
    const entries = randomEntries(seed, count);
    const pieces = cut(entries);
    expect(pieces.flatMap(({ entries }) => entries).toSorted((a, b) => a.at - b.at)).toEqual(entries);
    for (const { key } of entries.slice(0, 200)) {
      const found = lookedUp(pieces, key).toSorted((a, b) => a.at - b.at);
      expect(found).toEqual(entries.filter((entry) => entry.key === key));
    }
  }
});

test('no piece grows with the block, and the first holds what matters most', () => {
  const entries = randomEntries(7n, 5000);
  const [first, ...further] = cut(entries);
  expect(first?.entries).toHaveLength(MOST_ENTRIES);
  expect(further).toHaveLength(Math.ceil((5000 - MOST_ENTRIES) / MOST_ENTRIES));
  const least = Math.min(...(first?.entries ?? []).map(({ rank }) => rank));
  for (const { entries, further: named } of further) {
    expect(entries.length).toBeLessThanOrEqual(MOST_ENTRIES);
    expect(named).toEqual([]);
    for (const { rank } of entries) expect(rank).toBeLessThanOrEqual(least);
    expect(entries).toEqual(entries.toSorted((a, b) => inOrder(a.key, b.key)));
  }
});

test('an index that two requests cannot reach is refused, and says what has to change', () => {
  const alike = (count: number) => Array.from({ length: count }, (_, at) => ({ key: 'a', rank: 1, at }));
  const most = MOST_ENTRIES * (MOST_PIECES + 1);
  expect(cut(alike(most))).toHaveLength(MOST_PIECES + 1);
  const tooMany = () => cut(alike(most + 1));
  expect(tooMany).toThrow(CannotCook);
  expect(tooMany).toThrow(
    'would hold 131,201 entries, and with two requests no more than 131,200 can be found',
  );
});
