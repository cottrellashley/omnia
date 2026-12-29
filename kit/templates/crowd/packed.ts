import type { Offset } from '../../../contract/plane.ts';
import { CROWD } from '../cover/packed.ts';
import { pushSigned, pushWhole, Wholes, wholeAt } from '../whole.ts';

/*
 * Some of a crowd as bytes, for a page: a few trees that stand close together, or a stretch of a line along which things
 * stand or go. It stands among the shapes of the buildings and of the cover of that page, and begins as they do, with how
 * many bytes follow. The two highest bits of the next byte are set, which no other shape has. Its lowest bit says which of
 * the two it is.
 *
 * Trees come one sort of number after the other, because numbers of one sort pack best together: how many there are, then
 * of each how far it stands to the right of the one before, how far ahead of that one, how much higher its ground lies, how
 * high it is, and how wide. All of it is told in steps of 1/4 m. Where the next bit is set, all of them are low plants, and
 * the steps are 1/64 m.
 *
 * A stretch says how long the whole line is, where on it the stretch begins, how long that is, and how much of its corners
 * comes before it. Then come how many rounds a day whoever goes there goes, and a number by chance for the whole line. Next
 * are the files: how many there are, and of each how far to the right it goes and how many go in it. Last are the corners:
 * how many, and of each how far it lies to the right of the one before, how far ahead of it, and how much higher. Every
 * length is in steps of 1/16 m.
 *
 * Whole numbers are written as `../whole.ts` has them. The first of the five bytes that the table of a page leaves to
 * whoever draws a stay says what they are, by its place in the list of crowds. The second byte says who is left out of
 * a file and is 0 for plants. On generated ground the third is 1 to 255 for a closed canopy, from the lowest stands to
 * the tallest. It is 0 on all cooked pages and for plants that stand apart. The last two are 0.
 */

/** A tree, in metres from its place on the page: to the right of the way that this faces, ahead, and up. */
export interface TreeStood {
  readonly at: Offset;
  readonly up: number;
  readonly high: number;
  readonly wide: number;
}

/** Some that stand or go along a stretch of a line. */
export interface Stretch {
  /** How long the whole line is, how far along it this stretch begins, and how long the stretch is, in metres. */
  readonly long: number;
  readonly begins: number;
  readonly own: number;
  /**
   * How far along its corners the stretch begins. What lies before that, and what lies past its end, says how the line runs
   * on there. A boat that has just come onto the stretch has its stern on the one before.
   */
  readonly lead: number;
  /** How many rounds a day each of them goes. With 0 they stand. */
  readonly rounds: number;
  /** Whether the line comes back to its start. If not, they come out at the one end and go in at the other. */
  readonly isRound: boolean;
  /** From 0 to 255. It is the same for every stretch of a line. */
  readonly chance: number;
  readonly files: readonly FileOnStretch[];
  /** The corners of the line there, and how much higher the ground lies there than at the place on the page. */
  readonly corners: readonly { readonly at: Offset; readonly up: number }[];
}

export interface FileOnStretch {
  /** How far to the right of the line they go, in metres. */
  readonly aside: number;
  /** How many go in it on the whole line. */
  readonly many: number;
}

const FILE = 1;
/** Of a line this says that it is a round, and of plants that they are low. */
const ROUND = 2;
const LOW = 2;
/** The steps of trees, those of plants that are lower than so many metres, and those of lines. All are in metres. */
const TREE_STEP = 1 / 4;
const LOW_STEP = 1 / 64;
export const LOWER_THAN = 2;
export const LINE_STEP = 1 / 16;

/** Writes trees. Each lies on a step after that, and so the way from one to the next adds up without an error. */
export function bytesOfTrees(trees: readonly TreeStood[]): Uint8Array {
  const isLow = trees.every(({ high }) => high < LOWER_THAN);
  const long = isLow ? LOW_STEP : TREE_STEP;
  const steps = trees.map(({ at: [right, ahead], up, high, wide }) => {
    return [right, ahead, up, high, wide].map((length) => Math.round(length / long));
  });
  const bytes = [CROWD + (isLow ? LOW : 0)];
  pushWhole(bytes, trees.length);
  for (const sort of [0, 1, 2]) {
    let before = 0;
    for (const tree of steps) {
      const step = tree[sort] as number;
      pushSigned(bytes, step - before);
      before = step;
    }
  }
  for (const sort of [3, 4]) for (const tree of steps) pushWhole(bytes, Math.max(1, tree[sort] as number));
  return withLength(bytes);
}

export function bytesOfStretch(stretch: Stretch): Uint8Array {
  const { long, begins, own, lead, rounds, isRound, chance, files, corners } = stretch;
  const steps = (length: number) => Math.round(length / LINE_STEP);
  const bytes = [CROWD + FILE + (isRound ? ROUND : 0)];
  for (const length of [long, begins, own, lead]) pushWhole(bytes, steps(length));
  for (const number of [rounds, chance, files.length]) pushWhole(bytes, number);
  for (const { aside, many } of files) {
    pushSigned(bytes, steps(aside));
    pushWhole(bytes, many);
  }
  pushWhole(bytes, corners.length);
  let before = [0, 0, 0];
  for (const { at, up } of corners) {
    const here = [...at, up].map(steps);
    for (const [axis, step] of here.entries()) pushSigned(bytes, step - (before[axis] as number));
    before = here;
  }
  return withLength(bytes);
}

function withLength(bytes: readonly number[]): Uint8Array {
  const head: number[] = [];
  pushWhole(head, bytes.length);
  return Uint8Array.from([...head, ...bytes]);
}

/** What of a crowd begins at a place in some bytes. */
export function someOfCrowdAt(bytes: Uint8Array, at: number): readonly TreeStood[] | Stretch {
  const [, from] = wholeAt(bytes, at);
  const told = new Wholes(bytes, from);
  const head = told.byte();
  if (head % 2 !== FILE) return treesIn(told, Math.floor(head / LOW) % 2 === 1 ? LOW_STEP : TREE_STEP);
  const metres = () => told.whole() * LINE_STEP;
  const [long, begins, own, lead] = [metres(), metres(), metres(), metres()];
  const [rounds, chance] = [told.whole(), told.whole()];
  const files = Array.from({ length: told.whole() }, () => {
    return { aside: told.signed() * LINE_STEP, many: told.whole() };
  });
  const here: [number, number, number] = [0, 0, 0];
  const corners = Array.from({ length: told.whole() }, () => {
    for (const axis of [0, 1, 2] as const) here[axis] += told.signed() * LINE_STEP;
    return { at: [here[0], here[1]] as const, up: here[2] };
  });
  const isRound = Math.floor(head / ROUND) % 2 === 1;
  return { long, begins, own, lead, rounds, isRound, chance, files, corners };
}

function treesIn(told: Wholes, step: number): readonly TreeStood[] {
  const count = told.whole();
  const added = () => {
    let sum = 0;
    return Array.from({ length: count }, () => {
      sum += told.signed();
      return sum * step;
    });
  };
  const sizes = () => Array.from({ length: count }, () => told.whole() * step);
  const [right, ahead, up, high, wide] = [added(), added(), added(), sizes(), sizes()];
  return right.map((east, at) => ({
    at: [east, ahead[at] as number],
    up: up[at] as number,
    high: high[at] as number,
    wide: wide[at] as number,
  }));
}
