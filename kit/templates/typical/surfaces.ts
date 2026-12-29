import { angleOfTangent } from '../../../contract/angles.ts';
import { dot } from '../../../contract/directions.ts';
import { acrossGrid, distanceOf, GUTTER } from '../../../contract/grids.ts';
import { depthOf } from '../../../contract/ground-by-date.ts';
import type { GridOver, LayerOver, PictureOver, Sheet, TileOver } from '../../../contract/made.ts';
import { CELL, STEPS_GONE } from '../../../contract/made.ts';
import type { PageName } from '../../../contract/pages.ts';
import { ACROSS_COLOUR, ACROSS_GROUND, type Picture } from '../../../contract/pictures.ts';
import {
  type Direction,
  directionIn,
  FACES,
  type Face,
  pixelAt,
  TILE_PIXELS,
  type Tile,
} from '../../../contract/tiles.ts';
import { SURFACES, type Surface, type TypicalGround } from '../../../contract/typical.ts';
import { type NumberAt, roughOf } from './rough.ts';

/*
 * What the maps of a globe show at a place: land, sea or ice.
 *
 * A map tells how far a place lies inside of what it shows, and so where the line round that runs. Between two of its
 * numbers such a line is straight. Real coasts are not. So close by, a line strays from where the map has it by some tens
 * of metres, and strays of its own upon those.
 */

/** The opened pages of the maps that somebody has at hand. */
export interface PagesOfMaps {
  gridOf(page: PageName): Uint8Array;
  pictureOf(page: PageName): Picture;
}

/** A place of a tile: the way to it from the middle of the globe, and where it lies on the cube round that. */
export interface PlaceOnGlobe extends OnFace {
  readonly way: Direction;
  /** Where it lies in the piece of the level `CELL` that the tile lies in, from 0 to 1 both ways. */
  readonly inCell: readonly [across: number, up: number];
}

/** So little further in than the edge of its piece a place lies that lies on it. */
const JUST_IN = 1e-9;

/**
 * A place of a tile. It may lie a little beside that. Whatever is told of one piece alone is then told of the nearest place
 * in that piece.
 */
export function placeIn(tile: Tile, across: number, up: number): PlaceOnGlobe {
  const many = 2 ** (tile.level - CELL);
  const [left, bottom] = [Math.floor(tile.x / many), Math.floor(tile.y / many)];
  const within = (at: number) => Math.min(1 - JUST_IN, Math.max(0, at));
  const [x, y] = [within((tile.x + across) / many - left), within((tile.y + up) / many - bottom)];
  return {
    way: directionIn(tile, across, up),
    face: tile.face,
    across: (left + x) / 2 ** CELL,
    up: (bottom + y) / 2 ** CELL,
    inCell: [x, y],
  };
}

/** Where a place lies on the tiles of one level: the face, and how far across and up on it, from 0 to 1. */
export interface OnFace {
  readonly face: number;
  readonly across: number;
  readonly up: number;
}

/**
 * How far a place lies inside of each surface, in metres, by the order of `SURFACES`. For the one that it has, that is more
 * than 0, and for every other it is less. Where nothing says how far, it is a very large number.
 */
export type InsideOf = (place: PlaceOnGlobe, into: Float64Array) => void;

export const FAR = 1e9;

/** What the maps say of every place of a piece of a globe, for whoever looks at places that lie so far apart, in metres. */
export function surfacesIn(
  sheets: readonly Sheet[],
  { under, otherwise, seed }: Pick<TypicalGround, 'under' | 'otherwise' | 'seed'>,
  { radius, pages, apart }: { readonly radius: number; readonly pages: PagesOfMaps; readonly apart: number },
): InsideOf {
  const last = SURFACES.indexOf(otherwise);
  const all = sheets.flatMap((sheet): Told[] => {
    if ('picture' in sheet) return pictureTold(sheet, radius, pages);
    const is = under.find(({ layers }) => layers.includes(sheet.layer))?.is;
    return is ? [{ is: SURFACES.indexOf(is), inside: layerTold(sheet, radius, pages) }] : [];
  });
  // Only a line that a map draws can stray.
  const strays: NumberAt | undefined = all.length > 0 ? roughOf(seed + STRAYING, BENDS, apart) : undefined;
  return (place, into) => {
    into.fill(-FAR);
    let left = FAR;
    const [x, y, z] = place.way;
    const by = strays ? BENDS_BY * strays(radius * x, radius * y, radius * z) : 0;
    for (const { is, inside } of all) {
      const told = inside(place);
      const far = Math.abs(told) < FAR ? told + by : told;
      into[is] = Math.max(into[is] as number, Math.min(left, far));
      left = Math.min(left, -far);
      if (left <= -FAR) return;
    }
    into[last] = Math.max(into[last] as number, left);
  };
}

/** The longest bends of such a line take in so many metres, and it strays so far for each 1 of their noise. */
const BENDS = 700;
const BENDS_BY = 130;
/** So it is never further from where its map has it than this, in metres. */
export const STRAYS = 1.35 * BENDS_BY;
/** The seed of those bends lies apart from all others. */
const STRAYING = 7_919;

/** One surface that a sheet tells of. */
interface Told {
  readonly is: number;
  /** How far inside of it a place lies, in metres. */
  readonly inside: (place: PlaceOnGlobe) => number;
}

function onFace(way: Direction): OnFace {
  let [face, most] = [0, -2];
  for (const [at, { middle }] of FACES.entries()) {
    const along = dot(way, middle);
    if (along > most) [face, most] = [at, along];
  }
  const { right, up } = FACES[face] as Face;
  return { face, across: shareOf(dot(way, right), most), up: shareOf(dot(way, up), most) };
}

function shareOf(aside: number, ahead: number): number {
  return angleOfTangent(aside / ahead) / 90 + 0.5;
}

/** Where on a tile a place lies, in pixels from its left and its top. */
function pixelIn({ level, x, y }: Tile, { across, up }: OnFace): readonly [right: number, down: number] {
  const many = 2 ** level;
  return [(across * many - x) * TILE_PIXELS, (1 - (up * many - y)) * TILE_PIXELS];
}

function layerTold(
  { turned, tiles }: LayerOver,
  radius: number,
  pages: PagesOfMaps,
): (place: PlaceOnGlobe) => number {
  // What no tile speaks of is empty, and where all of them are alike nobody has to look at any.
  const [first] = tiles;
  if (!first) return () => -FAR;
  if (!turned && tiles.length === 1 && isEven(first.now) && isEven(first.next ?? first.now)) {
    return () => evenly(first);
  }
  const grids = new Map<GridOver, Uint8Array>();
  const gridOf = (page: PageName) => {
    const grid = grids.get(page) ?? pages.gridOf(page);
    grids.set(page, grid);
    return grid;
  };
  return (globe) => {
    const on = turned ? onFace(turnedOn(turned, globe.way)) : globe;
    const over = tiles.find(({ tile: { face, level, x, y } }) => {
      if (face !== on.face) return false;
      return Math.floor(on.across * 2 ** level) === x && Math.floor(on.up * 2 ** level) === y;
    });
    if (!over) return -FAR;
    const place = pixelIn(over.tile, on);
    const pixel = pixelAt(radius, over.tile.level);
    const told = (grid: GridOver) => {
      if (grid === 'whole') return FAR;
      if (grid === 'nothing') return -FAR;
      return pixel * distanceOf(readIn(gridOf(grid), acrossGrid(TILE_PIXELS), 1, 0, ...place));
    };
    const now = told(over.now);
    if (over.next === undefined || !over.gone) return now;
    // The largest that a grid can tell stands for whatever is all covered, just as it does on the chip.
    const most = pixel * distanceOf(255);
    const [from, to] = [now, told(over.next)].map((far) => Math.min(most, Math.max(-most, far))) as [number, number];
    return from + (over.gone / STEPS_GONE) * (to - from);
  };
}

function isEven(grid: GridOver): boolean {
  return grid === 'whole' || grid === 'nothing';
}

/** What a tile says of every place alike. */
function evenly({ now, next, gone = 0 }: TileOver): number {
  const [from, to] = [now, next ?? now].map((grid) => (grid === 'whole' ? 1 : -1)) as [number, number];
  return from + (gone / STEPS_GONE) * (to - from) > 0 ? FAR : -FAR;
}

function turnedOn(turned: readonly number[], [x, y, z]: Direction): Direction {
  const along = (axis: number) => {
    return x * (turned[axis] as number) + y * (turned[3 + axis] as number) + z * (turned[6 + axis] as number);
  };
  return [along(0), along(1), along(2)];
}

/** What stands between four numbers of a grid. Its rows run from the top down. */
function readIn(
  numbers: Uint8Array,
  across: number,
  each: number,
  which: number,
  right: number,
  down: number,
): number {
  const [x, y] = [right + GUTTER - 0.5, down + GUTTER - 0.5].map((at) => {
    return Math.min(across - 1.001, Math.max(0, at));
  }) as [number, number];
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - left, y - top];
  const at = (each * (top * across + left) + which) as number;
  const [a, b] = [numbers[at] as number, numbers[at + each] as number];
  const [c, d] = [numbers[at + each * across] as number, numbers[at + each * (across + 1)] as number];
  const above = a + u * (b - a);
  return above + v * (c + u * (d - c) - above);
}

/** So many metres along the ground go to one metre of depth, where the floor of a sea comes up to its shore. */
const SHELF = 300;
/** And so many to all the ice that there ever was: from the edge of an ice sheet to its middle. */
const SHEET = 2e6;
/** Ice hides the ground from this share on, as the picture has it. */
const HIDES = 0.013;

/** The surfaces of the picture of the ground, from the highest down. */
function pictureTold({ picture, ice, sea }: PictureOver, radius: number, pages: PagesOfMaps): Told[] {
  const tiles = picture.map(({ tile, page }) => ({ tile, page, opened: pages.pictureOf(page) }));
  const at = (on: PlaceOnGlobe) => {
    const over = tiles.find(({ tile: { face, level, x, y } }) => {
      if (face !== on.face) return false;
      return Math.floor(on.across * 2 ** level) === x && Math.floor(on.up * 2 ** level) === y;
    });
    return over && { ...over, place: pixelIn(over.tile, on) };
  };
  const byDate = (opened: Picture, which: number, [right, down]: readonly [number, number]) => {
    if (!opened.times) return undefined;
    const half = ACROSS_GROUND;
    // What changes with the date is told for every second pixel each way.
    return readIn(opened.times, half, 4, which, right / 2 - GUTTER / 2, down / 2 - GUTTER / 2);
  };
  const told: Told[] = [];
  if (ice > 0) {
    told.push({
      is: SURFACES.indexOf('ice on land' satisfies Surface),
      inside(place) {
        const found = at(place);
        const number = found && byDate(found.opened, 3, found.place);
        return number === undefined ? -FAR : SHEET * ((number + ice) / 255 - 1 - HIDES);
      },
    });
  }
  told.push({
    is: SURFACES.indexOf('land' satisfies Surface),
    inside(globe) {
      const found = at(globe);
      if (!found) return -FAR;
      const { opened, place, tile } = found;
      const shore = pixelAt(radius, tile.level) * distanceOf(readIn(opened.colour, ACROSS_COLOUR, 4, 3, ...place));
      if (sea >= 0) return shore;
      const deep = byDate(opened, 2, place);
      return deep === undefined ? shore : Math.max(shore, SHELF * (-sea - depthOf(deep)));
    },
  });
  return told;
}
