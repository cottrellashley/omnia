import { type HeightsOverTime, heightsOverTime, type SharesOverTime, sharesOverTime } from './amounts.ts';
import { type Fields, optional } from './reading.ts';
import type { Dating } from './time/life.ts';

/*
 * What of the ground in a picture changes with its date: the snow and the leaves with the season, the lamps by night, and
 * the ice and the sea over many thousands of years.
 *
 * A picture shows its ground at its best: by day, with every leaf green and no snow. A second part of it, `times`, says
 * for every second pixel each way how the ground differs from that, in four numbers of a byte:
 *
 * | Number | What it tells |
 * |---|---|
 * | `snow` | From where on the lamp stands too low, so that snow lies there, or ice on water |
 * | `leaves` | On land in which half of the year it is green, and how much of that it loses in the other half. On water how much of the floor is seen through it, or how much mud is in it |
 * | `deep` | Under water how deep that is, and on land how much light its lamps give by night |
 * | `ice` | How much of the most ice there ever was has to lie on the world before some of it lies there |
 *
 * So one picture serves every date. Nothing is drawn beforehand for a month, and whatever changes does so evenly.
 *
 * A season is told by the way to the lamp alone. Each number of it is the sine of how high the lamp stands over the
 * equator, counted toward the pole on the side of the place. It is less than 0 in winter, on either side of the equator.
 * Snow, ice and leaves follow the lamp some time later, and `SEASON` says how much.
 */

/** The four numbers where nothing is known, and nothing changes: no snow, deep water without lamps, and no old ice. */
export const UNCHANGING = [0, 128, 1, 0] as const;

/**
 * How far what lies on the ground is behind the lamp, as a share of the time in which its season comes round once. On the
 * Earth the middle of the snow lies some 40 days after the shortest day, and that of the ice on the sea some 76.
 */
export const SEASON = { snow: 1 / 9, leaves: 1 / 12, ice: 5 / 24 } as const;

/** The number that says that snow lies while the lamp stands lower than this. From -1, never, up to 1, always. */
export function numberOfSnow(sine: number): number {
  return Math.round((255 * (bounded(sine, -1, 1) + 1)) / 2);
}

export function snowOf(number: number): number {
  return (2 * number) / 255 - 1;
}

/**
 * A world with old ice on it is colder. So snow comes sooner there and goes later, and a sea freezes that never does so now.
 * With the most ice on that world, this much is added to the number of a place, for snow on land and for ice on water.
 */
export const COLDER = { snow: 0.25, ice: 0.35 } as const;

/** How cold a globe is at a date. */
export interface ColdAtDate {
  /**
   * The sine of how high its lamp stands over the equator, to the north, and that of a quarter of its round before. How it
   * stood at any time before follows from the two.
   */
  readonly season: readonly [now: number, before: number];
  /** How far the rounds pass too fast to be followed, from 0 to 1. At 1 no season counts any more. */
  readonly evened: number;
  /** How much of the most ice there ever was lies on it, as a share. */
  readonly ice: number;
}

/**
 * How far snow on land, or ice on water, is from lying at a place: more than 0 where it lies there at that date. `number`:
 * that of the place, and `north`: the sine of its latitude. `kit/shaders/by-date.wgsl` has the same rule, and breaks up the
 * edge between the two.
 */
export function liesBy(
  what: keyof typeof COLDER,
  number: number,
  north: number,
  { season: [now, before], evened, ice }: ColdAtDate,
): number {
  const lags = 2 * Math.PI * SEASON[what];
  const stood = (1 - evened) * (now * Math.cos(lags) + before * Math.sin(lags));
  return snowOf(number) + COLDER[what] * ice - stood * bounded(SIDES * north, -1, 1);
}

/**
 * How high the lamp stands at most toward the pole on the side of a place, by the highest that it ever stands over the
 * equator. Close to the equator the one side goes over into the other. `north`: the sine of the latitude of the place.
 */
export function highestAt(north: number, highest: number): number {
  return highest * Math.min(1, SIDES * Math.abs(north));
}
const SIDES = 12;

/**
 * How far snow on land, or ice on water, is from lying at a place all year: more than 0 where no summer melts it. `highest`
 * is the sine of the highest that the lamp ever stands over the equator, and `ice` how much of the most old ice lies there.
 */
export function staysBy(
  what: keyof typeof COLDER,
  number: number,
  north: number,
  { highest, ice }: { readonly highest: number; readonly ice: number },
): number {
  return snowOf(number) + COLDER[what] * ice - highestAt(north, highest);
}

/**
 * The number of how much green a place loses in its other half of the year, from 0 to 1. It is more than 0 where the ground
 * is green while the lamp stands in the north, and less where that is so while it stands in the south.
 */
export function numberOfLeaves(loses: number): number {
  return Math.round(MIDDLE + 127 * bounded(loses, -1, 1));
}

/** The deepest water that is told, in metres. No sea has fallen so far. */
const DEEPEST = 160;
/**
 * The number of the sea without any depth lies as far from that of dark land as this share of the way to the deepest. So
 * the two stay apart where a tile comes back a little uneven once it was folded.
 */
const FOOT = 0.16;

/**
 * The number of a sea that is so many metres deep, in steps of 1.5 m. When it falls by more than that, its floor is land. A
 * basin below its own pass keeps its water then, and is told as the deepest.
 */
export function numberOfDepth(metres: number): number {
  return Math.round(MIDDLE - 127 * (FOOT + (1 - FOOT) * bounded(metres / DEEPEST, 0, 1)));
}

/** The number of a lake or a river. It does not fall with the sea, and is told as land without lamps is. */
export const LAKE = 128;

/** How deep the sea is at a number, in metres. A number that says nothing of it counts as the deepest. */
export function depthOf(number: number): number {
  return tellsDepth(number)
    ? DEEPEST * bounded(((MIDDLE - number) / 127 - FOOT) / (1 - FOOT), 0, 1)
    : DEEPEST;
}

/** Whether a number is that of a sea. That of a lake, of a river or of land says nothing of any depth. */
export function tellsDepth(number: number): boolean {
  return (MIDDLE - number) / 127 >= TELLS;
}
const TELLS = 0.11;

/**
 * From this depth on, in metres, the ice that stays on a sea is its own, and floats. In a shallower one, and in a lake, the
 * ice of the land round it stands on the floor.
 */
export const ICE_FLOATS_FROM = 140;

/**
 * An ice age is dry, and no lake lies then on what is land now. This much of the most ice on the world is the first at which
 * some of them are gone, and at the second all of them are.
 */
export const LAKES_DRY_UP = [0.35, 0.6] as const;

/**
 * The number of water through which so much of its floor is seen: a share of the light that a floor of white sand throws
 * back where no water lies on it. The depth does not tell that, for mud hides a floor under 2 m of water, and over a reef
 * it is seen under 30. It tells the square root, so that deep water beside a reef stays dark once a tile was folded.
 */
export function numberOfFloor(share: number): number {
  return Math.round(MIDDLE + 127 * Math.sqrt(bounded(share, 0, 1)));
}

export function floorOf(number: number): number {
  return bounded((number - MIDDLE) / 127, 0, 1) ** 2;
}

/**
 * The number of water with so much mud in it, as a share of the light that the thickest gives back. No floor is seen through
 * mud, so one number tells of either: above the middle of the floor, and below it of the mud.
 */
export function numberOfMud(share: number): number {
  return Math.round(MIDDLE - 127 * Math.sqrt(bounded(share, 0, 1)));
}

export function mudOf(number: number): number {
  return bounded((MIDDLE - number) / 127, 0, 1) ** 2;
}

/**
 * The number of land that gives this share of the most light that lamps give anywhere. It tells the fourth root of the
 * light, so that a village still stands out of the dark once its tile was folded. A bridge is told in the same way, though
 * there is water under it.
 */
export function numberOfLamps(light: number): number {
  return Math.round(MIDDLE + 127 * bounded(light, 0, 1) ** (1 / 4));
}

/** The number of a place that ice covers once this share of the most ice lies on the world. None ever does at 1. */
export function numberOfOldIce(share: number): number {
  return Math.round(255 * (1 - bounded(share, 0, 1)));
}

const MIDDLE = 128;

function bounded(number: number, least: number, most: number): number {
  return Math.min(most, Math.max(least, number));
}

/** What of the whole ground in a picture changes by date alone. Without a list, all of it is there at every date. */
export interface GroundByDate {
  /** How many of the lamps in its sheets are lit. */
  readonly lamps?: SharesOverTime;
  /** How much of the most ice in its sheets lies there. Without this list it is none. */
  readonly ice?: SharesOverTime;
  /** How high the sea stands, over where its sheets have it. */
  readonly sea?: HeightsOverTime;
}

export function groundByDate(dating: Dating): Fields<GroundByDate> {
  return {
    lamps: optional(sharesOverTime(dating)),
    ice: optional(sharesOverTime(dating)),
    sea: optional(heightsOverTime(dating)),
  };
}
