import { NO_MODEL, STAY_BYTES, type Stays } from '../../../contract/lives.ts';
import { crownsFor } from '../../looks/plants.ts';
import { shapeAt } from '../cover/packed.ts';
import { type Stretch, someOfCrowdAt, type TreeStood } from './packed.ts';

/*
 * What the chip gets for the crowds on a page, in rows of 16 bytes: four numbers of 32 bits, the lowest byte first.
 * `kit/shaders/crowds.wgsl` reads them on the chip.
 *
 * First come the trees, one row for each:
 *
 *   one number     how far it stands to the right of the place of its stay, and how far ahead, each in 16 bits and in steps
 *                  of 1/16 m
 *   one number     from the lowest bit: in 9 the row of its stay in the table of the page, in 7 what it is by its place in
 *                  CROWDS, and in 16 how much higher its ground lies, in steps of 1/16 m
 *   one number     how high it is and how wide, each in 16 bits and in steps of 1/64 m
 *   one number     a number that it has by chance
 *
 * Then come the files, in blocks of 8 that may stand or go in one. A block takes two rows, and begins at an even one:
 *
 *   one number     in 9 bits the row of its stay, in 7 what they are, in 8 how many corners its stretch has, in 1 whether
 *                  the line is a round, and in 7 which block of its file it is
 *   one number     how many rows further on its corners begin, and how far along them the stretch does, in steps of 1/64 m,
 *                  each in 16 bits
 *   one number     how many go in the file on the whole line, and a number by chance for the file, each in 16 bits
 *   one number     how many rounds a day each of them goes
 *   four lengths   in metres, as small numbers: the whole line, where on it the stretch begins, how long the stretch is, and
 *                  how far to the right of it the file goes
 *
 * Last are the corners of the stretches, two in a row. Each takes 8 bytes: how far it lies to the right of the place of the
 * stay, how far ahead and how much higher, each in 16 bits and in steps of 1/16 m, and then how far along the corners of its
 * stretch it lies, in steps of 1/64 m.
 */

export const BYTES_A_ROW = 16;
/** So many of a file stand in one block. */
export const A_BLOCK = 8;
/** The steps of places, and those of sizes and of ways along a line. */
export const PLACE = 1 / 16;
const SIZE = 1 / 64;
/** Chance shifts nobody by more than this share of the way to the next one. */
export const SHIFTED = 0.35;

/** Some blocks of one sort that stand together on a page. */
export interface BlocksOnPage {
  /** What they are, by their place in CROWDS. */
  readonly look: number;
  readonly first: number;
  readonly many: number;
}

/** What a page holds of crowds. Everything is counted in rows from the first row of its crowds. */
export interface CrowdsOnPage {
  readonly trees: number;
  /** So many pictures of crowns have to be there, from the first on, before its trees can be drawn. */
  readonly crowns: number;
  readonly blocks: readonly BlocksOnPage[];
  /** How far the highest of them reaches over the height that the page counts from, in metres. */
  readonly high: number;
}

export interface CrowdsForChip extends CrowdsOnPage {
  readonly rows: Uint8Array<ArrayBuffer>;
}

/** So many rows a stretch takes at most, with one to make its blocks begin at an even row. */
export function rowsOfStretch(stretch: Stretch): number {
  return 1 + 2 * blocksOf(stretch).length + Math.ceil(stretch.corners.length / 2);
}

/** The files of a stretch, in blocks. */
function blocksOf({ long, own, files }: Stretch): { readonly file: number; readonly block: number }[] {
  return files.flatMap(({ many }, file) => {
    // Chance shifts them, and they go on, so one more at each end may come in.
    const most = Math.min(many, Math.ceil((own / long) * many + 2 * SHIFTED) + 1);
    return Array.from({ length: Math.ceil(most / A_BLOCK) }, (_, block) => ({ file, block }));
  });
}

/** How far along the line through them each corner lies, in metres. */
function waysAlong(corners: Stretch['corners']): number[] {
  let along = 0;
  return corners.map(({ at: [right, ahead] }, place) => {
    const [x, y] = corners[place - 1]?.at ?? [right, ahead];
    along += Math.sqrt((right - x) * (right - x) + (ahead - y) * (ahead - y));
    return along;
  });
}

interface OnPage<Some> {
  readonly row: number;
  readonly look: number;
  /** How high its ground lies over the height that the page counts from, in metres. */
  readonly ground: number;
  readonly some: Some;
}

/** Makes all that the chip needs to draw the crowds of a page. `highOf` says how high they are, by their place in CROWDS. */
export function crowdsForChip(
  { table, shapes }: Pick<Stays, 'table' | 'shapes'>,
  highOf: (look: number) => number,
): CrowdsForChip {
  const [trees, stretches]: [OnPage<TreeStood>[], OnPage<Stretch>[]] = [[], []];
  let [high, crowns] = [0, 0];
  for (const { some, ...stay } of crowdsIn(table, shapes)) {
    if ('files' in some) {
      stretches.push({ ...stay, some });
      const rise = some.corners.reduce((most, { up }) => Math.max(most, up), 0);
      high = Math.max(high, stay.ground + rise + highOf(stay.look));
    } else {
      crowns = Math.max(crowns, crownsFor(stay.look));
      for (const tree of some) {
        trees.push({ ...stay, some: tree });
        high = Math.max(high, stay.ground + tree.up + tree.high);
      }
    }
  }
  const into = new Rows(trees.length + stretches.reduce((sum, { some }) => sum + rowsOfStretch(some), 1));
  for (const tree of trees) into.addTree(tree);
  if (stretches.length > 0 && into.count % 2 === 1) into.count += 1;
  const blocks = [...Map.groupBy(stretches, ({ look }) => look)]
    .sort(([one], [other]) => one - other)
    .map(([look, own]): BlocksOnPage => {
      const first = into.count;
      for (const stretch of own) into.addBlocks(stretch);
      return { look, first, many: (into.count - first) / 2 };
    });
  into.addCorners();
  return { rows: into.written, trees: trees.length, crowns, blocks, high };
}

/** What of crowds stands on a page. Their shapes stand among all others, in the order of the table. */
function* crowdsIn(
  table: Uint8Array<ArrayBuffer>,
  shapes: Uint8Array,
): Generator<OnPage<readonly TreeStood[] | Stretch>> {
  const told = new DataView(table.buffer, table.byteOffset, table.byteLength);
  let at = 0;
  for (let row = 0; row * STAY_BYTES < table.length; row += 1) {
    const from = row * STAY_BYTES;
    if (table[from + 7] !== NO_MODEL) continue;
    const { isCrowd, next } = shapeAt(shapes, at);
    if (isCrowd) {
      const ground = (told.getUint32(from + 24, true) % 2 ** 24) / 512;
      yield { row, look: table[from + 27] as number, ground, some: someOfCrowdAt(shapes, at) };
    }
    at = next;
  }
}

/** Writes rows, one after the other. */
class Rows {
  count = 0;
  readonly #bytes: Uint8Array<ArrayBuffer>;
  readonly #into: DataView;
  /** The stretches whose corners are still to be written, and the blocks that ask where those stand. */
  readonly #waiting: { readonly stretch: Stretch; readonly blocks: readonly number[] }[] = [];

  constructor(most: number) {
    this.#bytes = new Uint8Array(most * BYTES_A_ROW);
    this.#into = new DataView(this.#bytes.buffer);
  }

  get written(): Uint8Array<ArrayBuffer> {
    return this.#bytes.slice(0, this.count * BYTES_A_ROW);
  }

  addTree({ row, look, some: tree }: OnPage<TreeStood>): void {
    const { at, up, high, wide } = tree;
    this.#add(
      pair(at[0] / PLACE, at[1] / PLACE),
      row + look * 2 ** 9 + half(up / PLACE) * 2 ** 16,
      pair(high / SIZE, wide / SIZE),
      chanceOfTree(row, tree),
    );
  }

  addBlocks({ row, look, some }: OnPage<Stretch>): void {
    const { long, begins, own, lead, rounds, isRound, chance, files, corners } = some;
    const blocks = blocksOf(some).map(({ file, block }) => {
      const at = this.count;
      const { aside, many } = files[file] as Stretch['files'][number];
      const about =
        row + look * 2 ** 9 + corners.length * 2 ** 16 + (isRound ? 2 ** 24 : 0) + block * 2 ** 25;
      this.#add(about, pair(0, lead / SIZE), many + numberOfFile(chance, file, many) * 2 ** 16, rounds);
      for (const [place, length] of [long, begins, own, aside].entries()) {
        this.#into.setFloat32(this.count * BYTES_A_ROW + 4 * place, length, true);
      }
      this.count += 1;
      return at;
    });
    this.#waiting.push({ stretch: some, blocks });
  }

  addCorners(): void {
    for (const { stretch, blocks } of this.#waiting) {
      for (const at of blocks) this.#into.setUint16(at * BYTES_A_ROW + 4, this.count - at, true);
      const along = waysAlong(stretch.corners);
      for (const [place, { at, up }] of stretch.corners.entries()) {
        const here = this.count * BYTES_A_ROW + 8 * place;
        this.#into.setUint32(here, pair(at[0] / PLACE, at[1] / PLACE), true);
        this.#into.setUint32(here + 4, pair(up / PLACE, (along[place] as number) / SIZE), true);
      }
      this.count += Math.ceil(stretch.corners.length / 2);
    }
    this.#waiting.length = 0;
  }

  #add(...numbers: readonly [number, number, number, number]): void {
    for (const [place, number] of numbers.entries()) {
      this.#into.setUint32(this.count * BYTES_A_ROW + 4 * place, number, true);
    }
    this.count += 1;
  }
}

/** A number of 32 bits that a tree has by chance. It goes by the row of its stay on the page, and by where it stands. */
export function chanceOfTree(row: number, { at }: Pick<TreeStood, 'at'>): number {
  return mixed(row, at[0] / PLACE, at[1] / PLACE);
}

/** A number of 16 bits that a file of a line has by chance. Whoever goes in it has a number of its own from that one. */
export function numberOfFile(chance: number, file: number, many: number): number {
  return mixed(chance, file, many) % 2 ** 16;
}

/** Two numbers of 16 bits in one of 32. The first has the lower half. */
function pair(one: number, other: number): number {
  return half(one) + half(other) * 65_536;
}

/** A number in 16 bits. One that is less than 0 goes on from the top, as chips have it. */
function half(number: number): number {
  const whole = Math.round(number);
  if (whole < 0) return Math.max(whole, -32_768) + 65_536;
  return Math.min(whole, 65_535);
}

/** A number of 32 bits by chance, from three whole ones. */
function mixed(one: number, other: number, third: number): number {
  let mixed = 2_166_136_261;
  for (const part of [one, other, third]) {
    mixed = Math.imul(mixed ^ Math.round(part), 16_777_619);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 2_246_822_519);
  }
  return (mixed ^ (mixed >>> 13)) >>> 0;
}
