import { angleOfTangent } from '../../../contract/angles.ts';
import { dot } from '../../../contract/directions.ts';
import { acrossGrid, distanceOf } from '../../../contract/grids.ts';
import type { GridOver, LayerOver, Sheet, TileOver } from '../../../contract/made.ts';
import { CELL, STEPS_GONE } from '../../../contract/made.ts';
import type { PageName } from '../../../contract/pages.ts';
import type { Picture } from '../../../contract/pictures.ts';
import {
  type Direction,
  directionIn,
  FACES,
  type Face,
  pixelAt,
  TILE_PIXELS,
  type Tile,
} from '../../../contract/tiles.ts';
import { SURFACES, type TypicalGround } from '../../../contract/typical.ts';
import { pictureTold } from './pictured.ts';
import { FAR, liesOn, type OnFace, pixelIn, readIn } from './pixels.ts';
import { bendsOf } from './rough.ts';

/*
 * What the maps of a globe show at a place: land, sea or ice.
 *
 * An outline map leaves room for small bends between its points. A picture already tells the shore and the edge of the
 * ice at the date. Moving those lines on the ground alone would show two shores where it meets the globe. On fine pictures
 * even a small bend can put permanent ice in open water.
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

/**
 * How far a place lies inside of each surface, in metres, by the order of `SURFACES`. For the one that it has, that is more
 * than 0, and for every other it is less. Where nothing says how far, it is a very large number.
 */
export type InsideOf = (place: PlaceOnGlobe, into: Float64Array) => void;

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
    return is ? [{ is: SURFACES.indexOf(is), inside: layerTold(sheet, radius, pages), isOutline: true }] : [];
  });
  const bends = all.some((one) => one.isOutline) && bendsOf(seed + BENDING, LONGEST_BENDS, apart);
  return (place, into) => {
    into.fill(-FAR);
    let left = FAR;
    const [x, y, z] = place.way;
    const by = bends ? BENDS_BY * bends(radius * x, radius * y, radius * z) : 0;
    for (const { is, inside, isOutline } of all) {
      const told = inside(place);
      const far = isOutline && Math.abs(told) < FAR ? told + by : told;
      into[is] = Math.max(into[is] as number, Math.min(left, far));
      left = Math.min(left, -far);
      if (left <= -FAR) return;
    }
    into[last] = Math.max(into[last] as number, left);
  };
}

/** The longest bends of such a line take in so many metres, and in the mean they carry it so far from where its map has it. */
const LONGEST_BENDS = 900;
const BENDS_BY = 45;
/** It never strays further than this, in metres. */
export const STRAYS = 4 * BENDS_BY;
/** The seed of those bends lies apart from all others. */
const BENDING = 7_919;

/** One surface that a sheet tells of. */
export interface Told {
  readonly is: number;
  /** Only the lines of an outline map take extra bends. */
  readonly isOutline?: true;
  /** How far inside of it a place lies, in metres. */
  readonly inside: (place: PlaceOnGlobe) => number;
}

export function onFace(way: Direction): OnFace {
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
    const over = tiles.find(({ tile }) => liesOn(tile, on));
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
    const [from, to] = [now, told(over.next)].map((far) => Math.min(most, Math.max(-most, far))) as [
      number,
      number,
    ];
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
