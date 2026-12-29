import { distanceOf, GUTTER } from '../../../contract/grids.ts';
import { depthOf, ICE_FLOATS_FROM, LAKES_DRY_UP, tellsDepth } from '../../../contract/ground-by-date.ts';
import type { PictureOver, TileOfPicture } from '../../../contract/made.ts';
import {
  ACROSS_COLOUR,
  ACROSS_GROUND,
  changedAt,
  type Picture,
  reachedBy,
} from '../../../contract/pictures.ts';
import { pixelAt, type Tile } from '../../../contract/tiles.ts';
import { SURFACES, type Surface } from '../../../contract/typical.ts';
import { FAR, liesOn, type OnFace, pixelIn, readIn } from './pixels.ts';
import type { PagesOfMaps, Told } from './surfaces.ts';

/*
 * What the picture of the ground tells of a place: land, sea or ice.
 *
 * The globe is drawn from the same numbers (`engine/stages/surface/from-above.wgsl` and `dated.wgsl`), and this goes by the
 * same rules. So the ground that comes out over the globe has the shores of the globe, and lies under the same ice.
 */

/** So many metres along the ground go to one metre of depth, where the floor of a sea comes up to its shore. */
const SHELF = 300;
/** And so many to all the ice that there ever was: from the edge of an ice sheet to its middle. */
const SHEET = 2e6;
/** A place with a number of old ice this small never lies under any. Up to the second, less and less of that holds. */
const NEVER_UNDER_ICE = [0, 0.04] as const;

/** The surfaces of a picture, from the highest down. */
export function pictureTold(sheet: PictureOver, radius: number, pages: PagesOfMaps): Told[] {
  const tiles = sheet.picture.map((one) => ({ tile: one.tile, read: readerOf(one, sheet, radius, pages) }));
  // Each of them is asked about the same place, one after the other.
  let last: { readonly place: OnFace; readonly said: Said } | undefined;
  const at = (place: OnFace): Said => {
    if (last?.place !== place) {
      last = { place, said: tiles.find(({ tile }) => liesOn(tile, place))?.read(place) ?? NOWHERE };
    }
    return last.said;
  };
  const told = (is: Surface, inside: Told['inside']): Told => ({ is: SURFACES.indexOf(is), inside });
  const land = told('land', (place) => at(place).land);
  if (sheet.ice === 0) return [land];
  return [
    told('ice on land', (place) => Math.min(at(place).ice, -at(place).deep)),
    told('ice on the sea', (place) => at(place).ice),
    land,
  ];
}

/** How far a place lies inside of something at the date, in metres. Outside of it that is less than 0. */
interface Said {
  readonly land: number;
  /** What no summer melts, on land and on water. */
  readonly ice: number;
  /** Water so deep that such ice floats on it. */
  readonly deep: number;
}

const NOWHERE: Said = { land: -FAR, ice: -FAR, deep: -FAR };

function readerOf(
  { tile, page, before }: TileOfPicture,
  { ice, sea }: Pick<PictureOver, 'ice' | 'sea'>,
  radius: number,
  pages: PagesOfMaps,
): (place: OnFace) => Said {
  const usual = readFrom(pages.pictureOf(page), tile, radius);
  const old = before && readFrom(pages.pictureOf(before.page), over(tile, before.coarser), radius);
  const dry = smoothly(LAKES_DRY_UP, ice / 255);
  return (place) => {
    const shore = usual.shore(place);
    let land = shore;
    if (before && old) {
      const was = old.shore(place);
      const left = 1 - changedAt(before.reached, old.number('ground', 2, place) as number);
      // No lake lies in an ice age on what is land now.
      land += left * (shore > 0 && was < 0 ? 1 - dry : 1) * (was - shore);
    }
    const [deep, icy] = [usual.number('times', 2, place), usual.number('times', 3, place)];
    const depth = deep !== undefined && tellsDepth(deep) ? depthOf(deep) : undefined;
    // Where the sea stands lower, what was its floor is land.
    if (sea < 0 && depth !== undefined) land = Math.max(land, SHELF * (-sea - depth));
    return {
      land,
      ice: icy === undefined ? -FAR : SHEET * ((icy + ice) / 255 - 2 + smoothly(NEVER_UNDER_ICE, icy / 255)),
      deep: depth === undefined ? -FAR : Math.min(-shore, SHELF * (depth - ICE_FLOATS_FROM)),
    };
  };
}

/** A page of a picture, as somebody reads it who asks about places. */
interface ReadFrom {
  /** How far a place lies inside its shore, in metres. */
  shore(place: OnFace): number;
  /** One of the four numbers of a part that is told for every second pixel each way. A page may lack that part. */
  number(part: 'ground' | 'times', which: number, place: OnFace): number | undefined;
}

function readFrom(picture: Picture, tile: Tile, radius: number): ReadFrom {
  const pixel = pixelAt(radius, tile.level);
  return {
    shore(place) {
      return pixel * distanceOf(readIn(picture.colour, ACROSS_COLOUR, 4, 3, ...pixelIn(tile, place)));
    },
    number(part, which, place) {
      const numbers = picture[part];
      const [right, down] = pixelIn(tile, place).map((at) => (at - GUTTER) / 2) as [number, number];
      return numbers && readIn(numbers, ACROSS_GROUND, 4, which, right, down);
    },
  };
}

/** The tile so many levels coarser that lies over a tile. */
function over({ face, level, x, y }: Tile, coarser: number): Tile {
  const wider = 2 ** coarser;
  return { face, level: level - coarser, x: Math.floor(x / wider), y: Math.floor(y / wider) };
}

function smoothly([from, to]: readonly [number, number], at: number): number {
  const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

/**
 * A picture over a piece of a globe, in words that stay the same for as long as nothing changes on that piece. They are a
 * part of the names of its pages. So the ground before is left out once no spot of the piece is as it was, and so is ice
 * that lies far from it.
 */
export function inFewWords(sheet: PictureOver, piece: Tile, pages: PagesOfMaps): PictureOver {
  const picture = sheet.picture.map(({ before, ...usual }): TileOfPicture => {
    if (!before) return usual;
    const { ground } = pages.pictureOf(before.page);
    const [first, last] = numbersOn(ground, 2, over(usual.tile, before.coarser), piece);
    if (changedAt(before.reached, last) === 1) return usual;
    const isNoneYet = changedAt(before.reached, first) === 0;
    return { ...usual, before: isNoneYet ? { ...before, reached: Math.round(reachedBy(0)) } : before };
  });
  const isIcy = picture.some(({ tile, page, before }) => {
    const { times } = pages.pictureOf(page);
    return before || (times && numbersOn(times, 3, tile, piece)[1] + sheet.ice >= 255);
  });
  return { ...sheet, picture, ice: isIcy ? sheet.ice : 0 };
}

/** The least and the most of one of the four numbers, over all that a piece can read of a tile. */
function numbersOn(
  numbers: Uint8Array,
  which: number,
  tile: Tile,
  { face, level, x, y }: Tile,
): readonly [least: number, most: number] {
  const many = 2 ** level;
  const corners = [0, 1].map((at) => pixelIn(tile, { face, across: (x + at) / many, up: (y + at) / many }));
  const [[left, bottom], [right, top]] = corners as [[number, number], [number, number]];
  const pixel = (at: number, further: number) => {
    const from = Math.floor((at + GUTTER) / 2 - 0.5) + further;
    return Math.min(ACROSS_GROUND - 1, Math.max(0, from));
  };
  let [least, most] = [255, 0];
  for (let row = pixel(top, 0); row <= pixel(bottom, 1); row += 1) {
    for (let column = pixel(left, 0); column <= pixel(right, 1); column += 1) {
      const number = numbers[4 * (row * ACROSS_GROUND + column) + which] as number;
      [least, most] = [Math.min(least, number), Math.max(most, number)];
    }
  }
  return [least, most];
}
