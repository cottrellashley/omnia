import { describe, expect, test } from 'vitest';
import { asTyped, type NameEntry, type Piece } from '../../contract/directory.ts';
import { inOrder } from '../../cook/block.ts';
import { inPieces, MOST_ENTRIES, underEachWord } from '../../cook/directory/indexes.ts';
import { findByName } from '../../engine/brain/find.ts';
import type { Known } from '../../engine/plan/known.ts';
import { randomWholes } from '../random.ts';

/* A search for a name, held against a look at every name there is. */

const NOW = { day: 9000, nanoseconds: 0 };

function entry(name: string, rank: number, rest: Partial<NameEntry> = {}): NameEntry {
  const id = `block:made-up/${asTyped(name).replace(/[^a-z\d]+/g, '-')}`;
  const from = { day: -1000, nanoseconds: 0 };
  return { name, language: 'en', typed: asTyped(name), of: { thing: id }, at: id, from, rank, ...rest };
}

/** An index as the cook cuts it, of which only some pieces are here. */
function knownWith(names: readonly NameEntry[], isHere: (piece: number) => boolean = () => true) {
  const pieces = inPieces(names, ({ typed }) => typed, inOrder, underEachWord);
  const asked = new Set<number>();
  const held = (piece: number): Piece<NameEntry, string> | undefined => {
    asked.add(piece);
    return isHere(piece) ? pieces[piece] : undefined;
  };
  return { known: { names: held } as Known, asked, pieces };
}

function found(names: readonly NameEntry[], typed: string): string[] | undefined {
  return findByName(knownWith(names).known, typed).found?.map(({ name }) => name);
}

const SKY = [
  entry('The Milky Way', 97),
  entry('The Sun', 96),
  entry('The Large Magellanic Cloud', 74),
  entry('The Andromeda galaxy', 88),
  entry('Io', 60),
  entry('Ionia', 70),
  entry('New York', 60),
  entry('Mimas', 45),
  entry('Énée', 20),
];

describe('a search', () => {
  test.for([
    ['andromeda', ['The Andromeda galaxy']],
    ['ANDRO', ['The Andromeda galaxy']],
    ['  york ', ['New York']],
    ['new yo', ['New York']],
    ['cloud mag', ['The Large Magellanic Cloud']],
    ['enee', ['Énée']],
    // By rank, unless what was typed is a whole word of the name.
    ['mi', ['The Milky Way', 'Mimas']],
    ['i', ['Ionia', 'Io']],
    ['io', ['Io', 'Ionia']],
    // A word is found by its beginning, and not by what is in it.
    ['romeda', []],
    ['new milky', []],
  ] as const)('for "%s" finds what a person means by it', ([typed, names]) => {
    expect(found(SKY, typed)).toEqual(names);
  });

  test('for nothing names what ranks highest, and never more than a page can show', () => {
    expect(found(SKY, '')).toEqual(
      SKY.toSorted((one, other) => other.rank - one.rank || (one.typed < other.typed ? -1 : 1)).map(
        ({ name }) => name,
      ),
    );
    const many = Array.from({ length: 300 }, (_, at) => entry(`Town ${at}`, 1 + (at % 90)));
    expect(found(many, '')).toHaveLength(50);
    expect(found(many, 'town')).toHaveLength(50);
  });

  test('gives one of many that a person could not tell apart, and all that differ in what a list says of them', () => {
    const small = (at: number) => ({ of: { thing: `block:made-up/${at}` }, at: `block:made-up/${at}` });
    const names = [
      entry('A small world', 40, { ...small(1), within: 'The system' }),
      entry('A small world', 40, { ...small(2), within: 'The system' }),
      entry('A small world', 40, { ...small(3), within: 'Another system' }),
      entry('A cold time', 30, { of: { happening: 'block:made-up/cold-1', from: NOW }, from: NOW }),
      entry('A cold time', 30, {
        of: { happening: 'block:made-up/cold-2', from: { day: 0, nanoseconds: 0 } },
        from: { day: 0, nanoseconds: 0 },
      }),
    ];
    const { found = [] } = findByName(knownWith(names).known, 'a');
    expect(found.map(({ name, within, from }) => [name, within, from.day])).toEqual([
      ['A small world', 'The system', -1000],
      ['A small world', 'Another system', -1000],
      ['A cold time', undefined, 9000],
      ['A cold time', undefined, 0],
    ]);
  });
});

describe('in an index of several pieces, a search', () => {
  /** Names of one to three short words, so that many begin alike. */
  function randomNames(seed: bigint, count: number): NameEntry[] {
    const random = randomWholes(seed);
    const word = () => Array.from({ length: random(1, 5) }, () => 'abcdeo'[random(0, 6)]).join('');
    return Array.from({ length: count }, () => {
      return entry(Array.from({ length: random(1, 4) }, word).join(' '), random(1, 101));
    });
  }

  /** What a slow look at every name finds: each name whose words begin as the ones that were typed. */
  function slowly(names: readonly NameEntry[], typed: string): Set<string> {
    const words = typed.split(' ').filter((word) => word !== '');
    const fits = ({ typed: own }: NameEntry) => words.every((word) => ` ${own}`.includes(` ${word}`));
    return new Set(names.filter(fits).map(({ name }) => name));
  }

  test('finds all that there is where it is short enough to look through', () => {
    const names = randomNames(3n, 4 * MOST_ENTRIES);
    expect(knownWith(names).pieces.length).toBeLessThanOrEqual(9);
    const random = randomWholes(5n);
    for (let round = 0; round < 300; round += 1) {
      const own = names[random(0, names.length)]?.typed ?? '';
      const typed = own.slice(0, random(1, own.length + 1)).trim();
      const all = slowly(names, typed);
      const best = found(names, typed) ?? [];
      expect(best, typed).toHaveLength(Math.min(50, all.size));
      expect(best.every((name) => all.has(name))).toBe(true);
      const rank = (name: string) =>
        Math.max(...names.filter((one) => one.name === name).map(({ rank }) => rank));
      const isWhole = (name: string) => typed.split(' ').every((word) => name.split(' ').includes(word));
      const inTheirOrder = best.toSorted(
        (one, other) => Number(isWhole(other)) - Number(isWhole(one)) || rank(other) - rank(one),
      );
      expect(best.map(rank)).toEqual(inTheirOrder.map(rank));
    }
  });

  test('of a long one finds what ranks highest, and whatever was typed in full, in few pieces', () => {
    const names = randomNames(7n, 60 * MOST_ENTRIES);
    const [first] = inPieces(names, ({ typed }) => typed, inOrder, underEachWord);
    const highest = new Set(first?.entries.map(({ name }) => name));
    const random = randomWholes(11n);
    for (let round = 0; round < 200; round += 1) {
      const typed = names[random(0, names.length)]?.typed ?? '';
      const { known, asked } = knownWith(names);
      const best = findByName(known, typed).found?.map(({ name }) => name) ?? [];
      expect(asked.size, typed).toBeLessThanOrEqual(9);
      expect(best, typed).toContain(typed);
      const all = slowly(names, typed);
      expect(best.every((name) => all.has(name))).toBe(true);
      const missed = [...highest].filter((name) => all.has(name) && !best.includes(name));
      expect(best.length === 50 ? [] : missed).toEqual([]);
    }
  });

  test('of a long one finds a name by any of its words, as soon as few others begin like that', () => {
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    const random = randomWholes(17n);
    const word = () => Array.from({ length: random(3, 8) }, () => letters[random(0, 26)]).join('');
    const names = Array.from({ length: 40 * MOST_ENTRIES }, () => {
      return entry(Array.from({ length: random(1, 4) }, word).join(' '), random(1, 101));
    });
    for (let round = 0; round < 300; round += 1) {
      const { typed: own, name } = names[random(0, names.length)] as NameEntry;
      const words = own.split(' ');
      const some = words.filter(() => random(0, 2) === 0);
      const sought = (some.length > 0 ? some : words).toReversed().map((word) => word.slice(0, random(3, 9)));
      const typed = sought.join(' ');
      const { known, asked } = knownWith(names);
      const best = findByName(known, typed).found?.map(({ name }) => name) ?? [];
      expect(best, typed).toContain(name);
      expect(best.every((name) => slowly(names, typed).has(name))).toBe(true);
      expect(asked.size, typed).toBeLessThanOrEqual(3);
    }
  });

  test('says which pieces it needs before it can answer, and never leaves out what is not here yet', () => {
    const names = randomNames(13n, 3 * MOST_ENTRIES);
    expect(findByName(knownWith(names, () => false).known, 'a')).toEqual({ missing: [0] });
    const { known, pieces } = knownWith(names, (piece) => piece === 0);
    const { missing } = findByName(known, 'a');
    expect(missing).toEqual(pieces.map((_, piece) => piece).slice(1));
    expect(missing?.length).toBeGreaterThan(3);
    expect(findByName(knownWith(names, (piece) => piece !== 3).known, 'a')).toEqual({ missing: [3] });
    // What ranks highest stands in the first piece, so that is all it takes where nothing was typed.
    expect(findByName(knownWith(names, (piece) => piece === 0).known, ' ').found).toHaveLength(50);
  });
});
