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
  /** The layer that takes the most of it, with all that its plates carry there. */
  readonly most: { readonly layer: string; readonly bytes: number };
}

/** The heaviest tile of a map, on the date on which it is heaviest. A map that needs no page of a tile has none. */
export function heaviestOf(entries: readonly TileEntry[]): Weight | undefined {
  // The coarser levels in time name the same pages again.
  const finest = entries.filter(({ halved }) => halved === 0);
  let heaviest: Weight | undefined;
  for (const told of Map.groupBy(finest, ({ tile }) => wordOf(tile)).values()) {
    for (const { tile, cuts } of told) {
      for (const { from: date } of cuts) {
        const bytes = bytesOn(told, date);
        if (bytes > (heaviest?.bytes ?? 0)) heaviest = { tile, date, bytes, most: heaviestLayer(told, date) };
      }
    }
  }
  return heaviest;
}

function heaviestLayer(entries: readonly TileEntry[], date: ExactDate): Weight['most'] {
  const layers = [...Map.groupBy(entries, ({ layer }) => layer)].map(([layer, entries]) => {
    return { layer, bytes: bytesOn(entries, date) };
  });
  return layers.reduce((most, layer) => (layer.bytes > most.bytes ? layer : most));
}

function bytesOn(entries: readonly TileEntry[], date: ExactDate): number {
  return entries.reduce((sum, entry) => sum + bytesOf(entry, date), 0);
}

/** What one entry needs on a date: one page, or two where one goes over into the next. */
function bytesOf({ cuts }: TileEntry, date: ExactDate): number {
  const at = notchAt(
    cuts.map(({ from }) => from),
    date,
  );
  const [cut, next] = [cuts[at], cuts[at + 1]];
  const ofPage = (cut: TileEntry['cuts'][number] | undefined) => (cut && 'page' in cut ? cut.bytes : 0);
  return ofPage(cut) + (cut?.blends ? ofPage(next) : 0);
}
