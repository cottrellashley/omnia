import { type Range, range } from './amounts.ts';
import { type Fields, number, optional } from './reading.ts';

/** The climates that something can live in, or is built for. A range that is left out asks for nothing. */
export interface Suits {
  /** The mean of the coldest month and that of the warmest one, in degrees Celsius. */
  readonly coldest?: Range;
  readonly warmest?: Range;
  /** The rain and the snow of a year, in millimetres of water. */
  readonly rain?: Range;
}

const degrees = range(number('degrees Celsius', Number.isFinite));

/** The readers of what something says of the climates that suit it. */
export const suits: Fields<Suits> = {
  coldest: optional(degrees),
  warmest: optional(degrees),
  rain: optional(range(number('millimetres a year, 0 or more', (rain) => rain >= 0))),
};
