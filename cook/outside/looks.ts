import { acrossGrid, asDifferences, LOOK_PIXELS } from '../../contract/grids.ts';
import type { LookEntry } from '../../contract/outside.ts';
import { FACES } from '../../contract/tiles.ts';
import { type FaceRings, makeDrawer, seenFrom } from '../globe/grid.ts';
import { ringsOnTheWay } from '../globe/growth.ts';
import { squareOf } from '../globe/square.ts';
import { cutsOf, type Shown } from '../map/cuts.ts';
import { endOf, type Key } from '../map/keys.ts';
import { type MapToCut, plateOf, type Sheet } from '../map/sheets.ts';

/** The grids of a page of outsides, in order. One that is there already is not put there twice. */
export interface Grids {
  /** The place of a grid in the page. */
  add(grid: Uint8Array): number;
  readonly all: readonly Uint8Array[];
}

export function emptyGrids(): Grids {
  const all: Uint8Array[] = [];
  const places = new Map<string, number>();
  return {
    all,
    add(grid) {
      const word = Buffer.from(grid).toString('latin1');
      const place = places.get(word) ?? all.length;
      if (place === all.length) all.push(grid);
      places.set(word, place);
      return place;
    },
  };
}

const draw = makeDrawer(acrossGrid(LOOK_PIXELS));
const WHOLE_FACE = squareOf({ level: 0, x: 0, y: 0 }, LOOK_PIXELS);

/** The coarse look of a sheet of a map: each face of its globe, at all the keys that the sheet has at this size. */
export function looksOf(
  { map, lasts }: MapToCut,
  sheet: Sheet,
  keys: readonly Key[],
  grids: Grids,
): LookEntry[] {
  const rings = keys.map(({ shows }) => ringsOnTheWay(shows));
  const kept = keys.map(({ blends }, at) => ({ at, blends }));
  return [...FACES.keys()].map((face) => ({
    map: map.name,
    layer: sheet.layer.name,
    ...plateOf(sheet),
    face,
    cuts: cutsOf(
      keys,
      kept,
      rings.map((ring) => shownOn(seenFrom(face, ring), grids)),
    ),
    end: endOf(keys, lasts),
  }));
}

function shownOn(rings: FaceRings, grids: Grids): Shown<{ readonly grid: number }> {
  const drawn = draw(WHOLE_FACE, rings);
  if (drawn === 'whole') return { whole: true };
  if (drawn === 'nothing') return { nothing: true };
  return { grid: grids.add(asDifferences(drawn, acrossGrid(LOOK_PIXELS))) };
}
