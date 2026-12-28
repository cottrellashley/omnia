import type { Lamp } from './eye.ts';
import { between, type Place, way } from './places.ts';

interface Moment {
  readonly hour: number;
  /** Where the lamp stands: the way round from north, through east, and how high, in degrees. */
  readonly at: readonly [number, number];
  readonly sharp: number;
  /** The colour of the sheet. */
  readonly sheet: Place;
  readonly day: number;
}

/**
 * One day, as the sheet and the lamp go through it. The sheet never turns grey: it goes from white through gold and
 * rose to blue, and is dark before the ink turns bright. The moon takes over while no light comes from one side.
 */
const DAY: readonly Moment[] = [
  { hour: 0, at: [196, 46], sharp: 1, sheet: [0.3, 0.37, 0.58], day: 0 },
  { hour: 4.2, at: [250, 22], sharp: 0.9, sheet: [0.3, 0.37, 0.58], day: 0 },
  { hour: 4.9, at: [258, 14], sharp: 0, sheet: [0.46, 0.52, 0.72], day: 0.4 },
  { hour: 5.4, at: [62, 3], sharp: 0, sheet: [0.76, 0.76, 0.87], day: 1 },
  { hour: 6.2, at: [74, 8], sharp: 0.8, sheet: [1, 0.935, 0.885], day: 1 },
  { hour: 8, at: [98, 26], sharp: 1, sheet: [1, 0.982, 0.95], day: 1 },
  { hour: 12, at: [180, 58], sharp: 1, sheet: [1, 0.998, 0.985], day: 1 },
  { hour: 15.5, at: [240, 34], sharp: 1, sheet: [1, 0.995, 0.978], day: 1 },
  { hour: 17.5, at: [264, 19], sharp: 1, sheet: [1, 0.982, 0.94], day: 1 },
  { hour: 19, at: [283, 8], sharp: 1, sheet: [1, 0.93, 0.85], day: 1 },
  { hour: 19.8, at: [291, 3], sharp: 0.55, sheet: [0.965, 0.845, 0.83], day: 1 },
  { hour: 20.4, at: [296, 2], sharp: 0, sheet: [0.79, 0.735, 0.83], day: 1 },
  { hour: 21, at: [118, 14], sharp: 0, sheet: [0.52, 0.55, 0.74], day: 0.7 },
  { hour: 21.6, at: [126, 22], sharp: 0.5, sheet: [0.34, 0.41, 0.62], day: 0.12 },
  { hour: 22, at: [134, 28], sharp: 1, sheet: [0.3, 0.37, 0.58], day: 0 },
  { hour: 24, at: [196, 46], sharp: 1, sheet: [0.3, 0.37, 0.58], day: 0 },
];

function wayTo([round, high]: readonly [number, number]): Place {
  const [a, b] = [(round * Math.PI) / 180, (high * Math.PI) / 180];
  return [Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), Math.sin(b)];
}

/** The light at an hour of the day, from 0 to 24. */
export function lampAt(hour: number): Lamp {
  const at = ((hour % 24) + 24) % 24;
  const after = Math.max(
    1,
    DAY.findIndex((moment) => moment.hour > at),
  );
  const [from, to] = [DAY[after - 1], DAY[after]] as [Moment, Moment];
  const share = (at - from.hour) / (to.hour - from.hour);
  const mix = (a: number, b: number) => a + (b - a) * share;
  return {
    way: way(between(wayTo(from.at), wayTo(to.at), share)),
    sharp: mix(from.sharp, to.sharp),
    tint: between(from.sheet, to.sheet, share),
    day: mix(from.day, to.day),
  };
}
