import { FACES } from '../../contract/tiles.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { numbersOfDate } from '../plan/dated.ts';
import { seenBy } from '../plan/lives.ts';
import type { Plan } from '../plan/plan.ts';
import { Rows } from '../plan/rows.ts';
import { winterOf } from '../plan/winter.ts';

/*
 * The winter on a ground close by. Whoever draws what covers the ground, or lights what stands on it, asks here how much snow
 * and ice lies at a place. The answer is that of the globe over it, because both follow the same numbers and the same rule.
 */

/** The words of 4 bytes in `Winter` of the kit. */
const WORDS = 72;

export interface WinterOnChip {
  readonly numbers: GPUBufferBinding;
  /** Takes the winter of a plan in the place of that of the last one. */
  take(plan: Plan): void;
}

export function holdWinter(chip: Chip): WinterOnChip {
  const usage = GPUBufferUsage.UNIFORM;
  const pool = makeBufferPool(chip, 'winter on the ground', { slots: 1, bytes: 4 * WORDS, usage });
  return {
    numbers: pool.at(0),
    take: (plan) => pool.write(0, winterIn(plan)),
  };
}

/** The numbers of the winter in a picture, as `Winter` of the kit holds them. All of them are 0 where nothing can be white. */
export function winterIn(plan: Parameters<typeof winterOf>[0]): Uint32Array<ArrayBuffer> {
  const rows = new Rows(1, WORDS);
  const row = rows.add() as number;
  const winter = winterOf(plan);
  const face = FACES[winter?.snow.face ?? 0];
  if (!winter || !face) return rows.written;
  const { which, at, axes, snow, dated } = winter;
  rows.axes(row, axes);
  rows.axes(row + 12, [seenBy(axes, face.right), seenBy(axes, face.up), seenBy(axes, face.middle)]);
  rows.broken(row + 24, ...at);
  rows.whole(row + 27, which + 1);
  rows.broken(row + 28, ...numbersOfDate(dated));
  rows.broken(row + 40, ...snow.first, snow.squares, snow.highest ?? NEVER_MELTS_ALL);
  rows.broken(row + 44, ...snow.numbers.map((number) => number / 255));
  return rows.written;
}

/** No lamp stands so high. So where nobody knows how high one does, no snow counts as that of every year. */
const NEVER_MELTS_ALL = 4;
