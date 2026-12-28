import type { TileEntry } from '../../contract/directory.ts';
import { type ExactDate, SECONDS_A_DAY, type Span, spanBetween } from '../../contract/time/dates.ts';
import type { Pace } from '../../contract/time/pace.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { cutAt } from './cuts.ts';

/*
 * Which level in time a layer is read at.
 *
 * It is the finest whose keys last at least as long as one picture covers, and whose pages the line can bring at this
 * pace. All the tiles of a layer in one picture are read at the same one, so no seam shows between two of them.
 */

/** How many bytes the line brings in a second of watching. All the layers in a picture share it. */
export const LINE = limits.line.travelling.perSecondMB * 1_000_000;

export function levelInTime(
  tiles: readonly (readonly TileEntry[])[],
  date: ExactDate,
  pace: Pace,
  pictures: number,
  line: number,
): number {
  const speed = secondsIn(pace);
  if (speed === 0) return 0;
  const coarsest = Math.max(0, ...tiles.map((entries) => entries.at(-1)?.halved ?? 0));
  for (let halved = 0; halved < coarsest; halved += 1) {
    if (canBeRead(tiles, halved, date, speed, pictures, line)) return halved;
  }
  return coarsest;
}

/** The entry of a tile at a level in time. One that is left out is as the next finer one. */
export function atLevelInTime(entries: readonly TileEntry[], halved: number): TileEntry | undefined {
  return entries.findLast((entry) => entry.halved <= halved);
}

function canBeRead(
  tiles: readonly (readonly TileEntry[])[],
  halved: number,
  date: ExactDate,
  speed: number,
  pictures: number,
  line: number,
): boolean {
  let asked = 0;
  for (const entries of tiles) {
    const entry = atLevelInTime(entries, halved);
    const at = entry ? cutAt(entry, date) : -1;
    const cut = entry?.cuts[at];
    if (!entry || !cut) continue;
    const until = entry.cuts[at + 1]?.from ?? entry.end;
    const lasts = secondsIn(spanBetween(cut.from, until)) / Math.abs(speed);
    if (lasts * pictures < 1) return false;
    const coming = entry.cuts[speed > 0 ? at + 1 : at - 1];
    if (coming && 'page' in coming) asked += coming.bytes / lasts;
  }
  return asked <= line;
}

/** A length of time in seconds. It is rounded, which is enough to choose a level by. */
function secondsIn({ days, nanoseconds }: Span): number {
  return days * SECONDS_A_DAY + nanoseconds / 1e9;
}
