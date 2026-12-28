import type { TileEntry } from '../../contract/directory.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { wordOf } from '../map/entries.ts';

/**
 * What comes over the line for one tile on one date, all the layers of its map together. What lies on a plate counts
 * where it lies when that plate has turned by 0.
 */
export interface Weight {
  readonly tile: Tile;
  readonly date: ExactDate;
  readonly bytes: number;
}

/** The heaviest tile of a map, on the date on which it is heaviest. A map that needs no page of a tile has none. */
export function heaviestOf(entries: readonly TileEntry[]): Weight | undefined {
  // The coarser levels in time name the same pages again.
  const finest = entries.filter(({ halved }) => halved === 0);
  let heaviest: Weight | undefined;
  for (const layers of Map.groupBy(finest, ({ tile }) => wordOf(tile)).values()) {
    for (const { tile, cuts } of layers) {
      for (const { from: date } of cuts) {
        const bytes = layers.reduce((sum, layer) => sum + bytesOn(layer, date), 0);
        if (bytes > (heaviest?.bytes ?? 0)) heaviest = { tile, date, bytes };
      }
    }
  }
  return heaviest;
}

/** What a layer of a tile needs on a date: one page, or two where one goes over into the next. */
function bytesOn({ cuts }: TileEntry, date: ExactDate): number {
  const at = notchAt(
    cuts.map(({ from }) => from),
    date,
  );
  const [cut, next] = [cuts[at], cuts[at + 1]];
  const bytesOf = (cut: TileEntry['cuts'][number] | undefined) => (cut && 'page' in cut ? cut.bytes : 0);
  return bytesOf(cut) + (cut?.blends ? bytesOf(next) : 0);
}
