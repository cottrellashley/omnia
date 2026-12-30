import type { Id } from './names.ts';
import type { PageName } from './pages.ts';
import type { Carrier } from './places.ts';
import type { Direction, Tile } from './tiles.ts';
import { addSpan, type ExactDate, rightBefore, spanBetween, spanOf, toNanoseconds } from './time/dates.ts';
import { notchAt, shareGone } from './time/notches.ts';

/*
 * Pages that nobody cooks.
 *
 * Where no recipe tells of the ground, the visitor's own machine makes it: its heights, what covers it and what stands on
 * it. It goes by the rules of the globe (`typical.ts`), by its climate and by what its maps show at the date. Such a page
 * has the form of a cooked one, so whoever draws it cannot tell the two apart.
 *
 * Its name says all that it is made from. So one name is one page, on every machine and whichever way a visitor came, and
 * nobody has to look anything up to ask for it. The name of a cooked page is a hash, and never looks like that.
 *
 * It takes two steps. First comes a page of what is there, for a piece of the globe some tens of kilometres wide: which
 * surface its maps show in each part of it, and which kinds of ground the climate brings there. It is asked for again
 * whenever the date has gone a little further. What it says is a text, and that text is a part of the name of every page of
 * the ground itself. So as long as nothing changes at a place, no date gives its ground another name.
 */
export type Made = HereToMake | GroundToMake;

/** What is asked of a page that says what is there. */
export interface HereToMake {
  readonly holds: 'here';
  readonly of: Id;
  /** The page with the rules of the globe, the one with its climate, and the one with its known ground, where it has them. */
  readonly rules: PageName;
  readonly climate?: PageName;
  readonly known?: PageName;
  /** The date that stands for all dates in the same part of a step, by `whenAt`. */
  readonly when: ExactDate;
  /** The days that its towns are told for. Left out where no town ever came near, so no date gives such a piece another name. */
  readonly towns?: DaysOfTowns;
  /** What the maps show there, from the highest down. The first that covers a place says what it is. */
  readonly sheets: readonly Sheet[];
  /** A piece of the globe at the level `CELL`, cut along the axes of what carries the ground. */
  readonly tile: Tile;
}

/**
 * A circular survey owns the ground itself. A common (right and halfLength given)
 * rules out building lots and ordinary streets, leaving the natural ground.
 * Distances are in metres in the local tangent plane.
 */
export interface Reserve {
  readonly up: Direction;
  readonly halfWidth: number;
  readonly strip?: { readonly right: Direction; readonly halfLength: number };
}

/** What is asked of a page with a part of the ground itself. */
export interface GroundToMake {
  readonly reserves?: readonly Reserve[];
  /** Its heights, what covers it, what stands on it by the many, or the houses of its towns. */
  readonly holds: 'heights' | 'covers' | 'crowds' | 'houses';
  readonly of: Id;
  readonly rules: PageName;
  /** The plate that its places are counted along, or `none`. */
  readonly plate: Carrier;
  readonly tile: Tile;
  /** What is there, as a page of what is there says it. */
  readonly here: string;
  /** What people made of the land there, as that page says it. Left out where nobody works any, and for the heights. */
  readonly land?: string;
  /** The towns that reach there, in the same way. No town changes how high the ground lies, so its heights never say any. */
  readonly towns?: string;
}

/** The level of the pieces that a page of what is there is made for. On a body like the Earth one is some 40 km wide. */
export const CELL = 8;
/** It tells what is there for so many parts of its piece each way. */
export const PARTS_ACROSS = 16;

/** What such a page says. */
export interface HereMade {
  /** For each part, by rows from the bottom up, which of the texts tells what is there. */
  readonly parts: Uint8Array<ArrayBuffer>;
  /** The first goes for all of the piece at once. Each of the others goes for parts that have one surface alone. */
  readonly texts: readonly string[];
  /** Left out where nobody works any of the land there. */
  readonly land?: LandMade;
  /** The towns that reach into the piece, where any does. */
  readonly towns?: TownsMade;
  /**
   * What says where snow lies there, and ice on water. It is no part of any name, so they come and go with the season
   * without a new page. Left out where none ever does.
   */
  readonly winter?: WinterMade;
}

/** What a page of what is there says of the winter. */
export interface WinterMade {
  /** The number of snow, as `ground-by-date.ts` has it, for each corner between its parts, by rows from the bottom up. */
  readonly numbers: Uint8Array<ArrayBuffer>;
  /** The covers that the rules have for what never melts: on land, and on water. Whatever comes for a winter is the same. */
  readonly snow?: number;
  readonly ice?: number;
  /** The covers that are water. */
  readonly water: readonly number[];
}

/** So many corners lie between the parts of a piece each way, with those along its edges. */
export const CORNERS_ACROSS = PARTS_ACROSS + 1;

/** How much of the land of a piece people work, and what goes for it. */
export interface LandMade {
  /** The texts that tell of dry land, by their places. Whatever lies on another surface goes without all of this. */
  readonly on: readonly number[];
  /**
   * For all the years between two dates of the map of uses, for the page of what covers the ground. Each field says itself
   * from when to when it is there. So one page serves for all of those years.
   */
  readonly inYears: string;
  /** For the one date that stands for its part of a step, for the page of what stands on the ground: no tree is on a field. */
  readonly onDate: string;
}

/** What such a page says of towns. */
export interface TownsMade {
  /** For each part, in the same order, which of the texts tells of the towns that reach there, or 0 where none does. */
  readonly parts: Uint16Array<ArrayBuffer>;
  /**
   * The first tells of the towns of all of the piece. After it come those of the parts: first so many as `withTowns` says, in
   * which a town is, and then those in which only villages are. A village is told in no more than its parts.
   */
  readonly texts: readonly string[];
  readonly withTowns: number;
}

/** From one day up to another one and without it, as exact dates count them. Where both are the same, it is that day. */
export interface DaysOfTowns {
  readonly from: number;
  readonly to: number;
}

/** Towns are told for so many days at once, which is some 25 years. Whatever comes or goes in that time says when. */
const DAYS_AT_ONCE = 9_131;

/**
 * The days that towns are told for on a date, by how many days go by until they are told anew. Where that is longer, houses
 * come and go too fast for anybody to see. So then a town is told as it stands on one day.
 */
export function daysOfTowns({ day }: ExactDate, untilNext: number): DaysOfTowns {
  if (untilNext > DAYS_AT_ONCE) return { from: day, to: day };
  const from = DAYS_AT_ONCE * Math.floor(day / DAYS_AT_ONCE);
  return { from, to: from + DAYS_AT_ONCE };
}

/** One layer of a map, or the picture under all of them, over a piece of a globe. */
export type Sheet = LayerOver | PictureOver;

export interface LayerOver {
  readonly layer: string;
  /** How the places of the ground lie on the tiles of the layer, where the two are cut along other axes. */
  readonly turned?: Turned;
  readonly tiles: readonly TileOver[];
}

/** Three axes of the ground, each told along the axes of the layer. */
export type Turned = readonly [
  ...(readonly [number, number, number]),
  ...(readonly [number, number, number]),
  ...(readonly [number, number, number]),
];

/** What a tile of a layer shows: the grid of a page, or that all of it is covered, or nothing of it. */
export type GridOver = PageName | 'whole' | 'nothing';

export interface TileOver {
  readonly tile: Tile;
  readonly now: GridOver;
  /** What that goes over into, and how far it has gone, in parts of `STEPS_GONE`. */
  readonly next?: GridOver;
  readonly gone?: number;
}

export const STEPS_GONE = 16;

/** The picture of the ground, by its shore and by what of it changes with the date. */
export interface PictureOver {
  /** From the finest level up. The first tile that a place lies on tells of it. */
  readonly picture: readonly TileOfPicture[];
  /** How much of the most ice there ever was lies there, in parts of 255. */
  readonly ice: number;
  /** How high the sea stands over where the picture has it, in metres. */
  readonly sea: number;
  /**
   * The number for snow of a place where it lies until the lamp stands as high as it ever does, and no longer. A higher number
   * says that no summer melts it. Left out where no such place is near, and on a globe that goes round no lamp.
   */
  readonly snow?: number;
}

/** What a tile of a picture shows at the date. */
export interface TileOfPicture {
  readonly tile: Tile;
  /** Its usual look. That tells how deep its waters are and where old ice lies, on every date. */
  readonly page: PageName;
  /** How the ground was before it came to that, as long as some spot of it still is so. */
  readonly before?: BeforeOnTile;
}

/** The ground before, as `pictures.ts` has it. */
export interface BeforeOnTile {
  readonly page: PageName;
  /** Its page is that of a tile so many levels coarser, which lies over this one. */
  readonly coarser: number;
  /** The number that has been reached at the date. Each spot begins to change when that comes to its own number. */
  readonly reached: number;
}

/** So many covers a globe may have, and so many of them one kind of ground. So the number of a layer says which it is. */
export const MOST_COVERS = 64;
export const MOST_OF_A_KIND = 4;

/** So many strips may lie over each other along one side of a shore. */
export const MOST_ON_A_SHORE = MOST_OF_A_KIND;

/**
 * What lies over what: the covers of the kinds of ground lowest, over them the strips along a shore, then the fields, and over
 * those whatever covers the ground of a town. Each of the four has room for so many covers over each other, from this place on.
 */
export const LAYERS_FROM = {
  kinds: 0,
  shores: MOST_OF_A_KIND,
  fields: MOST_OF_A_KIND + MOST_ON_A_SHORE,
  towns: 2 * MOST_OF_A_KIND + MOST_ON_A_SHORE,
} as const;

/**
 * All that covers such a ground is told anew on every level of tiles. The layers of a finer level lie over those of a
 * coarser one, and each level has so many.
 */
export const LAYERS_A_LEVEL = MOST_COVERS * (3 * MOST_OF_A_KIND + MOST_ON_A_SHORE);

/** The cover that lies in a layer, by its place in the rules. */
export function coverOfLayer(layer: number): number {
  return layer % MOST_COVERS;
}

const MADE = 'made';

export function nameOfMade(made: Made): PageName {
  return `${MADE} ${JSON.stringify(made)}`;
}

export function isMade(name: PageName): boolean {
  return name.startsWith(MADE);
}

/** What a page is made from, by its name. */
export function madeFrom(name: PageName): Made {
  return JSON.parse(name.slice(MADE.length + 1));
}

/** The dates between two steps are cut into so many parts, and what is there is told anew for each. */
export const PARTS_OF_A_STEP = 4;

/**
 * The date that stands for all dates in one part of a step: its middle. The steps are the dates on which the climate or the
 * rules change, in order. All that comes before the first of them is one part, and so is all that comes after the last.
 */
export function whenAt(steps: readonly ExactDate[], date: ExactDate): ExactDate {
  const step = notchAt(steps, date);
  const [from, to] = [steps[step], steps[step + 1]];
  if (!from) return to ? rightBefore(to) : date;
  if (!to) return from;
  const part = Math.min(PARTS_OF_A_STEP - 1, Math.floor(PARTS_OF_A_STEP * shareGone(from, to, date)));
  const halves = BigInt(2 * part + 1);
  return addSpan(from, spanOf(toNanoseconds(spanBetween(from, to)) * halves, BigInt(2 * PARTS_OF_A_STEP)));
}
