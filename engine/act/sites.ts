import type { Id } from '../../contract/names.ts';
import { seedIn } from '../../contract/seeds.ts';

/** A site belongs to a stable plot and rule family. Use the same seed across
 * surveys and releases. Its rank identifies a place, never a surviving occupant.
 */
export interface Plot {
  readonly frame: Id;
  readonly plot: Id;
  readonly family: string;
  readonly seed: number;
}
export interface Patch {
  readonly plot: Plot;
  readonly count: number;
  /** Unit square inside the plot, in its own reference frame. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** Occupied ranks are first, first+stride, ... */
  readonly first: number;
  readonly stride: number;
}

export function wholePlot(plot: Plot, count: number): Patch {
  if (!Number.isInteger(count) || count < 0 || count > 2 ** 32)
    throw new RangeError('Give a whole count from zero through 2^32.');
  if (!Number.isInteger(plot.seed) || plot.seed < 0 || plot.seed >= 2 ** 32)
    throw new RangeError('Give an unsigned 32-bit plot seed.');
  return { plot, count, x: 0, y: 0, width: 1, first: 0, stride: 1 };
}

// Take low pairs of rank bits first. Each group of four places one site in each
// quadrant, in a stable local order. No list of individual positions is needed.
function quadrant(plot: Plot, first: number, stride: number, child: number) {
  return child ^ (seedIn(plot.seed, first + stride) & 3);
}

/** Four counts in constant work. Descend only into patches that matter to this picture. */
export function quarters({ plot, count, x, y, width, first, stride }: Patch): readonly Patch[] {
  if (stride === 2 ** 32) return [];
  const half = width / 2;
  return [0, 1, 2, 3].map((child) => {
    const at = quadrant(plot, first, stride, child);
    return {
      plot,
      first: first + stride * child,
      stride: stride * 4,
      count: Math.floor((count + 3 - child) / 4),
      x: x + (at & 1) * half,
      y: y + (at >> 1) * half,
      width: half,
    };
  });
}

/** A direct lookup from a visible patch. Its result is independent of which
 * ancestors were expanded and of the count at other dates. */
export function siteIn(patch: Patch, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= patch.count) return;
  const { plot } = patch;
  let { x, y, first, stride, width } = patch;
  const rank = first + stride * index;
  while (stride < 2 ** 32) {
    const child = Math.floor(rank / stride) % 4;
    const at = quadrant(plot, first, stride, child);
    width /= 2;
    x += (at & 1) * width;
    y += (at >> 1) * width;
    first += child * stride;
    stride *= 4;
  }
  return { plot, rank, x: x + width / 2, y: y + width / 2 };
}
