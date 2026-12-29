import type { TileEntry } from '../../contract/directory.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { MapPiece } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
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

/** What one entry needs on a date. */
function bytesOf({ cuts }: TileEntry, date: ExactDate): number {
  const at = notchAt(
    cuts.map(({ from }) => from),
    date,
  );
  return bytesAt(cuts, at);
}

/**
 * What serves from a cut up to the next: one page, or two where the one goes over into the other. Where the first of two is
 * told more coarsely, one page of it serves many tiles, and each counts its share.
 */
function bytesAt(cuts: TileEntry['cuts'], at: number): number {
  const [cut, next] = [cuts[at], cuts[at + 1]];
  const ofPage = (cut: TileEntry['cuts'][number] | undefined) => (cut && 'page' in cut ? cut.bytes : 0);
  const across = 2 ** (cut?.bySpot?.coarser ?? 0);
  return Math.ceil(ofPage(cut) / across ** 2) + (cut?.blends ? ofPage(next) : 0);
}

/** What one picture needs of a map at one level and on one date, if it shows the heaviest tiles that there are. */
export interface Sight {
  readonly level: number;
  readonly date: ExactDate;
  readonly bytes: number;
  /** How many tiles that is: as many as a picture shows, or all of the level where it has fewer that need a page. */
  readonly tiles: number;
}

/** Some pages of the directory for the tiles of a map, each with the dates that it speaks of. */
type TilesOnDates = Pick<MapPiece, 'from' | 'to'> & { readonly entries?: readonly TileEntry[] | undefined };

/** The heaviest sight of a map, where a picture shows so many tiles. No picture of it needs more of any level. */
export function heaviestSight(pages: readonly TilesOnDates[], inView: number): Sight | undefined {
  const changes = pages.flatMap(({ entries = [], from, to }) => {
    return entries.flatMap((entry) => (entry.halved === 0 ? changesIn(entry, from, to) : []));
  });
  let heaviest: Sight | undefined;
  for (const [level, ofLevel] of Map.groupBy(changes, ({ tile }) => tile.level)) {
    const now = new Map<string, number>();
    const inOrder = ofLevel.sort((a, b) => compareDates(a.date, b.date));
    for (const [at, { tile, date, bytes }] of inOrder.entries()) {
      const word = wordOf(tile);
      now.set(word, (now.get(word) ?? 0) + bytes);
      const next = inOrder[at + 1];
      if (next && compareDates(next.date, date) === 0) continue;
      const shown = [...now.values()].filter((bytes) => bytes > 0).sort((a, b) => b - a);
      const most = shown.slice(0, inView);
      const together = most.reduce((sum, bytes) => sum + bytes, 0);
      if (together > (heaviest?.bytes ?? 0)) heaviest = { level, date, bytes: together, tiles: most.length };
    }
  }
  return heaviest;
}

/** By how many bytes more or less a tile weighs from some dates on. */
interface Change extends Pick<Weight, 'tile' | 'date' | 'bytes'> {}

/** When an entry begins to need some bytes, and when it no longer does, within the dates that its page speaks of. */
function changesIn({ tile, cuts, end }: TileEntry, from?: ExactDate, to?: ExactDate): Change[] {
  return cuts.flatMap((cut, at): Change[] => {
    const bytes = bytesAt(cuts, at);
    const start = from && compareDates(cut.from, from) < 0 ? from : cut.from;
    const next = cuts[at + 1]?.from ?? end;
    const stop = to && compareDates(to, next) < 0 ? to : next;
    if (bytes === 0 || compareDates(start, stop) >= 0) return [];
    return [
      { tile, date: start, bytes },
      { tile, date: stop, bytes: -bytes },
    ];
  });
}
