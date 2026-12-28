import { LOOK_PIXELS } from '../../contract/grids.ts';
import { TILE_PIXELS } from '../../contract/tiles.ts';
import type { Memory } from '../work/record.ts';
import type { DrawnLayer } from './entries.ts';
import { carriedBy, endOf, type Key, keysOf } from './keys.ts';
import { type MapToCut, plateOf, type Sheet } from './sheets.ts';
import { drawnInSteps } from './spread.ts';

/** A map with the keys of all its sheets. The finer the grid, the more keys a layer that grows has. */
export interface MapWithKeys extends MapToCut {
  /** For each sheet, the keys of the coarse look. */
  readonly looks: readonly (readonly Key[])[];
  /** For each level of the tiles and each sheet, the keys there. */
  readonly levels: readonly (readonly (readonly Key[])[])[];
}

export async function withKeys(map: MapToCut, memory: Memory): Promise<MapWithKeys> {
  const { sheets, lasts, finest } = map;
  const atSize = (pixels: number) => {
    return Promise.all(
      sheets.map(async (sheet) =>
        keysOf(sheet.layer, sheet.carrier, lasts, await stepsOf(sheet, pixels, memory)),
      ),
    );
  };
  const levels = Array.from({ length: finest + 1 }, (_, level) => atSize(TILE_PIXELS * 2 ** level));
  return { ...map, looks: await atSize(LOOK_PIXELS), levels: await Promise.all(levels) };
}

/** How many keys a sheet that grows needs from each key of the recipe to the next, on grids of so many pixels a face. */
function stepsOf({ layer, carrier }: Sheet, pixels: number, memory: Memory): Promise<number[]> {
  const outlines = layer.keys.map((key) => carriedBy(carrier, key));
  const growths = outlines.slice(1).map((to, at) => ({ from: outlines[at] ?? [], to, pixels }));
  return Promise.all(
    layer.change === 'grows' ? growths.map((growth) => memory.work('count keys', growth)) : [],
  );
}

/** Draws every sheet of a map at each of its keys, on the tiles of every level. */
export function drawn({ map, lasts, sheets, levels }: MapWithKeys, memory: Memory): Promise<DrawnLayer[][]> {
  const { of, name: part } = map;
  return Promise.all(
    levels.map((ofSheets, level) => {
      return Promise.all(
        ofSheets.map(async (keys, at): Promise<DrawnLayer> => {
          const sheet = sheets[at] as Sheet;
          const cutFrom = { layer: sheet.layer.name, ...plateOf(sheet) };
          const drawn = keys.map(({ shows }) => {
            const key = { of, part, ...cutFrom, shows, level };
            // What runs into one another is very much and very small, and is cut up into pieces that are drawn alone.
            return shows.borders
              ? drawnInSteps(key, (piece) => memory.work('draw a key', piece))
              : memory.work('draw a key', key);
          });
          return { ...cutFrom, keys, end: endOf(keys, lasts), drawn: await Promise.all(drawn) };
        }),
      );
    }),
  );
}
