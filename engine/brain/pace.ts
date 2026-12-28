import type { TileEntry } from '../../contract/directory.ts';
import { type ExactDate, inSeconds, spanBetween } from '../../contract/time/dates.ts';
import type { Pace } from '../../contract/time/pace.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { cutAt } from './cuts.ts';

/*
 * Which level in time each layer of a picture is read at.
 *
 * It is the finest whose keys last at least as long as one picture covers, and whose pages the line can bring at this
 * pace. All the tiles of a layer in one picture are read at the same one, so no seam shows between two of them. The line
 * is there for all the layers together. Decision note D-0161 says how they share it.
 */

/** How many bytes the line brings in a second of watching. All the layers in a picture share it. */
export const LINE = limits.line.travelling.perSecondMB * 1_000_000;

/** What the directory says of the tiles of one layer in a picture. */
export interface LayerSaid {
  readonly tiles: readonly (readonly TileEntry[])[];
  /** Whether the pages tell some of the dates of the map, and others are on pages of their own. */
  readonly isCutByDate: boolean;
}

/** A layer read at a level in time, and how many bytes a second it asks for there. */
interface Reading {
  readonly layer: number;
  readonly halved: number;
  readonly asks: number;
}

/**
 * The level in time of each layer. First each gets the level that asks for the least, as far as the line can bring them.
 * Then whatever asks for the least more comes next, as long as all of them together fit the line. What the line cannot
 * bring at any level is read at its coarsest, and takes nothing from the others.
 */
export function levelsInTime(
  layers: readonly LayerSaid[],
  date: ExactDate,
  pace: Pace,
  pictures: number,
): readonly number[] {
  const speed = inSeconds(pace);
  if (speed === 0) return layers.map(() => 0);
  // Above 60 pictures a second nothing finer is read. So a chip that gets more pictures, or loses them, loads nothing new.
  const covers = 1 / Math.min(pictures, limits.pictures.fastScreen.moreThan);
  const coarsest = layers.map(({ tiles }) =>
    Math.max(0, ...tiles.map((entries) => entries.at(-1)?.halved ?? 0)),
  );
  /** The levels from one on that the line could bring if the layer were alone. */
  function* readingsOf(said: LayerSaid, layer: number, from = 0): Generator<Reading> {
    const last = coarsest[layer] ?? 0;
    for (let halved = from; halved <= last; halved += 1) {
      const asks = bytesASecond(said, halved, date, speed, halved < last ? covers : 0);
      if (asks <= LINE) yield { layer, halved, asks };
    }
  }

  // Mostly the line can bring each of them at the finest that it could have alone. Then nobody looks at the others.
  const alone = layers.map((said, layer) => readingsOf(said, layer).next().value ?? undefined);
  if (sumOf(alone) <= LINE) return alone.map((reading, layer) => reading?.halved ?? coarsest[layer] ?? 0);

  const readings = layers
    .flatMap((said, layer) => {
      const finest = alone[layer];
      return finest ? [finest, ...readingsOf(said, layer, finest.halved + 1)] : [];
    })
    .sort((one, other) => one.asks - other.asks || one.halved - other.halved);
  const read = new Map<number, Reading>();
  let all = 0;
  for (const reading of readings) {
    if (read.has(reading.layer) || all + reading.asks > LINE) continue;
    read.set(reading.layer, reading);
    all += reading.asks;
  }
  for (const reading of readings) {
    const now = read.get(reading.layer);
    if (!now || reading.halved >= now.halved || all - now.asks + reading.asks > LINE) continue;
    read.set(reading.layer, reading);
    all += reading.asks - now.asks;
  }
  return layers.map((_, layer) => read.get(layer)?.halved ?? coarsest[layer] ?? 0);
}

/** The entry of a tile at a level in time. One that is left out is as the next finer one. */
export function atLevelInTime(entries: readonly TileEntry[], halved: number): TileEntry | undefined {
  return entries.findLast((entry) => entry.halved <= halved);
}

/**
 * How many bytes a second some tiles ask for at a level in time: the page that comes next for each, in the time that the
 * key of now lasts. There is no end to it where a key lasts for less than `atLeast` seconds of watching, or where it is
 * more than the line brings.
 *
 * Where a map is cut by date, what comes after the last date that a page tells is on another one. Until that is read, it
 * is taken to be as large as the page of now. Else all that ends there together would seem to ask for nothing.
 */
function bytesASecond(
  { tiles, isCutByDate }: LayerSaid,
  halved: number,
  date: ExactDate,
  speed: number,
  atLeast: number,
): number {
  let asked = 0;
  for (const entries of tiles) {
    const entry = atLevelInTime(entries, halved);
    const at = entry ? cutAt(entry, date) : -1;
    const cut = entry?.cuts[at];
    if (!entry || !cut) continue;
    const until = entry.cuts[at + 1]?.from ?? entry.end;
    const lasts = inSeconds(spanBetween(cut.from, until)) / Math.abs(speed);
    if (lasts < atLeast) return Number.POSITIVE_INFINITY;
    const coming = entry.cuts[speed > 0 ? at + 1 : at - 1] ?? (isCutByDate ? cut : undefined);
    if (coming && 'page' in coming) asked += coming.bytes / lasts;
    if (asked > LINE) return Number.POSITIVE_INFINITY;
  }
  return asked;
}

function sumOf(readings: readonly (Reading | undefined)[]): number {
  return readings.reduce((sum, reading) => sum + (reading?.asks ?? 0), 0);
}
