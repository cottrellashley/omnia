import { type HeightByDate, heightsByDate, type ShareByDate, sharesByDate } from './amounts.ts';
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
 * | `leaves` | In which half of the year it is green there, and how much of that it loses in the other half |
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
 * The number of how much green a place loses in its other half of the year, from 0 to 1. It is more than 0 where the ground
 * is green while the lamp stands in the north, and less where that is so while it stands in the south.
 */
export function numberOfLeaves(loses: number): number {
  return Math.round(MIDDLE + 127 * bounded(loses, -1, 1));
}

/** The deepest water that is told, in metres. No light comes back from a floor that lies deeper. */
const DEEPEST = 600;
/** Of a number of depth this root is taken, so that a shore is told to a few centimetres and a shelf to a few metres. */
const ROOT = 3;

/** The number of water that is so many metres deep. */
export function numberOfDepth(metres: number): number {
  return Math.round(MIDDLE - 127 * bounded(metres / DEEPEST, 0, 1) ** (1 / ROOT));
}

export function depthOf(number: number): number {
  return DEEPEST * bounded((MIDDLE - number) / 127, 0, 1) ** ROOT;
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
  readonly lamps?: readonly ShareByDate[];
  /** How much of the most ice in its sheets lies there. Without this list it is none. */
  readonly ice?: readonly ShareByDate[];
  /** How high the sea stands, over where its sheets have it. */
  readonly sea?: readonly HeightByDate[];
}

export function groundByDate(dating: Dating): Fields<GroundByDate> {
  return {
    lamps: optional(sharesByDate(dating)),
    ice: optional(sharesByDate(dating)),
    sea: optional(heightsByDate(dating)),
  };
}
