import { expect, test } from 'vitest';
import { FACES_A_PAGE, STAYS_A_PAGE } from '../../contract/lives.ts';
import { bandOf, type Cuttable, type Leaf, sharedOut } from '../../cook/lives/cut.ts';
import { randomWholes } from '../random.ts';

/*
 * How what is large is shared out over pages. All of it is kept under one level, from a house up to a bridge, and a wide
 * picture of a city has no room for all of its pages. So it takes those with the largest things, and leaves out the rest.
 */

const COARSEST = 4;
/** So many steps lie side by side across the whole face at that level. */
const ACROSS = 2 ** 24;
/** The town lies in one tile of that level, and so long is all that is known of it. */
const TILE = 2 ** 20;
const YEARS = 400;
const YEAR = 2n ** 45n;

interface Here extends Cuttable {
  readonly name: number;
}

function city(seed: bigint, many: number): Here[] {
  const random = randomWholes(seed);
  return Array.from({ length: many }, (_, name): Here => {
    const start = random(0, YEARS);
    const isThereStill = random(0, 3) === 0;
    const from = BigInt(start) * YEAR + BigInt(random(0, 1_000_000));
    const to = isThereStill ? BigInt(YEARS) * YEAR : from + BigInt(random(1, 80)) * YEAR;
    return {
      name,
      face: 0,
      level: COARSEST,
      across: 5 * TILE + random(0, TILE),
      up: 3 * TILE + random(0, TILE),
      from,
      to,
      band: bandOf({ from, to }),
      // Most are small, and a few are very large.
      size: 45 * 2 ** (-Math.log2(random(1, 1001) / 1000) / 2),
      shape: { bytes: new Uint8Array(random(8, 40)), faces: random(1, 24) },
    };
  });
}

/** A square of the city and a date, and whether something is there. */
interface Asked {
  readonly date: bigint;
  readonly west: number;
  readonly south: number;
  readonly side: number;
}

const isIn = ({ west, south, side }: Asked, { across, up }: Here) => {
  return across >= west && across < west + side && up >= south && up < south + side;
};

function reaches({ west, south, side }: Asked, { tile }: Leaf<Here>): boolean {
  const wide = ACROSS / 2 ** tile.level;
  const [left, low] = [tile.x * wide, tile.y * wide];
  return left < west + side && left + wide > west && low < south + side && low + wide > south;
}

function serve(leaves: readonly Leaf<Here>[], asked: Asked): Leaf<Here>[] {
  return leaves.filter((leaf) => {
    return leaf.during.from <= asked.date && asked.date < leaf.during.to && reaches(asked, leaf);
  });
}

const largestOf = ({ stays }: Leaf<Here>) => Math.max(...stays.map(({ size }) => size));

function asks(seed: bigint, side: number): Asked[] {
  const random = randomWholes(seed);
  return Array.from({ length: 40 }, () => ({
    date: BigInt(random(20, YEARS)) * YEAR + 1n,
    west: 5 * TILE + random(0, TILE - side + 1),
    south: 3 * TILE + random(0, TILE - side + 1),
    side,
  }));
}

test('whoever is there is on a page of its place and date, and no page is too full', () => {
  for (const many of [300, 3_000, 30_000]) {
    const all = city(BigInt(many), many);
    const { leaves, crowds } = sharedOut(all, COARSEST);
    expect(crowds).toEqual([]);
    for (const { stays } of leaves) {
      expect(stays.length).toBeLessThanOrEqual(STAYS_A_PAGE);
      expect(stays.reduce((sum, { shape }) => sum + (shape?.faces ?? 0), 0)).toBeLessThanOrEqual(
        FACES_A_PAGE,
      );
    }
    for (const asked of asks(7n, TILE / 8)) {
      const there = all.filter((one) => one.from <= asked.date && asked.date < one.to && isIn(asked, one));
      const found = new Set(serve(leaves, asked).flatMap(({ stays }) => stays.map(({ name }) => name)));
      for (const { name } of there) expect(found.has(name)).toBe(true);
    }
  }
});

test('a wide picture gets the largest things of a city out of the few pages that it has room for', () => {
  const all = city(1n, 60_000);
  const { leaves } = sharedOut(all, COARSEST);
  for (const asked of asks(8n, TILE)) {
    const pages = serve(leaves, asked).sort((a, b) => largestOf(b) - largestOf(a));
    const there = all.filter((one) => one.from <= asked.date && asked.date < one.to);
    const room = Math.ceil(pages.length / 3);
    const left = largestOf(pages[room] as Leaf<Here>);
    // Whatever is larger than what the first page without room holds is there in full.
    const shown = new Set(pages.slice(0, room).flatMap(({ stays }) => stays.map(({ name }) => name)));
    const larger = there.filter(({ size }) => size > left);
    for (const { name } of larger) expect(shown.has(name)).toBe(true);
    // A third of the pages show a tenth of all things or more. If each page held some of every size, they would show none.
    expect(larger.length).toBeGreaterThan(there.length / 10);
  }
});

test('a good part of a page is there on the date that somebody looks at', () => {
  const all = city(2n, 60_000);
  const { leaves } = sharedOut(all, COARSEST);
  let [there, held] = [0, 0];
  for (const asked of asks(9n, TILE)) {
    for (const { stays } of serve(leaves, asked)) {
      held += stays.length;
      there += stays.filter(({ from, to }) => from <= asked.date && asked.date < to).length;
    }
  }
  expect(there / held).toBeGreaterThan(0.35);
  // And nobody is written much more often than it takes for that.
  expect(leaves.reduce((sum, { stays }) => sum + stays.length, 0) / all.length).toBeLessThan(4);
});

test('the pages are the same in whatever order the things of a city come', () => {
  const all = city(3n, 5_000);
  const told = (stays: readonly Here[]) => {
    return sharedOut(stays, COARSEST)
      .leaves.map(({ tile, during, stays }) => {
        const names = stays.map(({ name }) => name).join(' ');
        return `${tile.level} ${tile.x} ${tile.y} ${during.from} ${during.to}: ${names}`;
      })
      .sort();
  };
  expect(told(all.toReversed())).toEqual(told(all));
});
