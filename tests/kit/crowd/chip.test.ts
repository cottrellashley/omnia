import { describe, expect, test } from 'vitest';
import { NO_MODEL, STAY_BYTES } from '../../../contract/lives.ts';
import {
  A_BLOCK,
  BYTES_A_ROW,
  type CrowdsForChip,
  crowdsForChip,
  rowsOfStretch,
} from '../../../kit/templates/crowd/chip.ts';
import {
  bytesOfStretch,
  bytesOfTrees,
  type Stretch,
  type TreeStood,
} from '../../../kit/templates/crowd/packed.ts';
import { randomWholes } from '../../random.ts';
import { lengthOf, someStretch, someTrees } from './some.ts';

/*
 * The rows that the chip gets for the crowds of a page. They are read back here straight from the words above the code
 * that writes them.
 */

const [CAR, FERRY] = [2, 6];

interface OnPage {
  readonly look: number;
  /** In metres over the height that the page counts from. */
  readonly ground: number;
  readonly some: readonly TreeStood[] | Stretch;
}

/** A page as `contract/lives.ts` has it, as far as the shapes of crowds rest on it. */
function pageOf(all: readonly OnPage[]) {
  const table = new Uint8Array(all.length * STAY_BYTES);
  const into = new DataView(table.buffer);
  for (const [row, { look, ground }] of all.entries()) {
    table[row * STAY_BYTES + 7] = NO_MODEL;
    into.setUint32(row * STAY_BYTES + 24, Math.round(ground * 512) + look * 2 ** 24, true);
  }
  const shapes = all.flatMap(({ some }) => [
    ...('files' in some ? bytesOfStretch(some) : bytesOfTrees(some)),
  ]);
  return { table, shapes: Uint8Array.from(shapes) };
}

const random = randomWholes(23n);
const pages = Array.from({ length: 60 }, () => {
  return Array.from({ length: random(1, 40) }, (): OnPage => {
    const ground = random(0, 4000) / 8;
    if (random(0, 3) === 0) return { look: 0, ground, some: someTrees(random) };
    return { look: random(0, 2) ? CAR : FERRY, ground, some: someStretch(random) };
  });
});

const highOf = (look: number) => (look === CAR ? 1.5 : 7);

function reader({ rows }: CrowdsForChip) {
  const view = new DataView(rows.buffer, rows.byteOffset, rows.byteLength);
  return {
    word: (row: number, at: number) => view.getUint32(row * BYTES_A_ROW + 4 * at, true),
    small: (row: number, at: number) => view.getInt16(row * BYTES_A_ROW + 2 * at, true),
    length: (row: number, at: number) => view.getFloat32(row * BYTES_A_ROW + 4 * at, true),
  };
}

describe.each(pages.map((all, at) => ({ at, all })))('page $at', ({ all }) => {
  const made = crowdsForChip(pageOf(all), highOf);
  const { word, small, length } = reader(made);

  test('has a row for each tree, in the order of its table', () => {
    const trees = all.flatMap(({ some, ...stay }, row) => {
      return 'files' in some ? [] : some.map((tree) => ({ row, ...stay, tree }));
    });
    expect(made.trees).toBe(trees.length);
    for (const [at, { row, look, tree }] of trees.entries()) {
      expect([small(at, 0) / 16, small(at, 1) / 16]).toEqual([...tree.at]);
      expect(word(at, 1) % 512).toBe(row);
      expect(Math.floor(word(at, 1) / 512) % 128).toBe(look);
      expect(small(at, 3) / 16).toBe(tree.up);
      expect([(word(at, 2) % 65_536) / 64, Math.floor(word(at, 2) / 65_536) / 64]).toEqual([
        tree.high,
        tree.wide,
      ]);
    }
  });

  test('has blocks for every file, those of one sort together', () => {
    const own = new Map<string, number>();
    let after = made.trees;
    for (const { look, first, many } of made.blocks) {
      expect(first % 2).toBe(0);
      expect(first - after).toBeGreaterThanOrEqual(0);
      expect(first - after).toBeLessThan(2);
      after = first + 2 * many;
      for (let block = first; block < after; block += 2) {
        const about = word(block, 0);
        const row = about % 512;
        const { some, look: is } = all[row] as OnPage;
        if (!('files' in some)) throw new Error('A block belongs to trees.');
        expect([is, Math.floor(about / 512) % 128]).toEqual([look, look]);
        expect(Math.floor(about / 2 ** 16) % 256).toBe(some.corners.length);
        expect(Math.floor(about / 2 ** 24) % 2).toBe(some.isRound ? 1 : 0);
        expect(word(block, 3)).toBe(some.rounds);
        const line = some.corners.map(({ at }) => at);
        expect(length(block + 1, 0)).toBe(some.long);
        expect(length(block + 1, 1)).toBe(some.begins);
        expect(length(block + 1, 2)).toBeCloseTo(lengthOf(line), 2);
        const file = some.files.findIndex(({ aside, many }) => {
          return aside === length(block + 1, 3) && many === word(block, 2) % 65_536;
        });
        expect(file).toBeGreaterThanOrEqual(0);
        const key = `${row} ${file}`;
        // The blocks of a file are numbered one after the other.
        expect(Math.floor(about / 2 ** 25)).toBe(own.get(key) ?? 0);
        own.set(key, (own.get(key) ?? 0) + 1);

        const corners = word(block, 1);
        for (const [at, { at: place, up }] of some.corners.entries()) {
          const here = (at % 2) * 4;
          const cornerRow = corners + Math.floor(at / 2);
          expect([small(cornerRow, here) / 16, small(cornerRow, here + 1) / 16]).toEqual([...place]);
          expect(small(cornerRow, here + 2) / 16).toBe(up);
          const along = (word(cornerRow, at % 2 === 0 ? 1 : 3) >>> 16) / 64;
          expect(along).toBeCloseTo(lengthOf(line.slice(0, at + 1)), 1);
        }
      }
    }
    // Every file has as many blocks as may be needed at any moment.
    for (const [row, { some }] of all.entries()) {
      if (!('files' in some)) continue;
      for (const [file, { many }] of some.files.entries()) {
        const share = lengthOf(some.corners.map(({ at }) => at)) / some.long;
        const most = (own.get(`${row} ${file}`) ?? 0) * A_BLOCK;
        expect(most).toBeGreaterThanOrEqual(Math.min(many, share * many + 1));
      }
    }
  });

  test('takes no more rows than the cook has counted, and tells how high it reaches', () => {
    const counted = all.reduce((sum, { some }) => {
      return sum + ('files' in some ? rowsOfStretch(some) : some.length);
    }, 1);
    expect(made.rows.length / BYTES_A_ROW).toBeLessThanOrEqual(counted);
    const highest = all.flatMap(({ some, ground, look }) => {
      if (!('files' in some)) return some.map(({ up, high }) => ground + up + high);
      return some.corners.map(({ up }) => ground + up + highOf(look));
    });
    expect(made.high).toBeGreaterThanOrEqual(Math.max(...highest) - 0.01);
    expect(made.high).toBeLessThanOrEqual(Math.max(...highest) + 6);
  });
});
