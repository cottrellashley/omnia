import { on, type Track, widthOn } from '../tracks.ts';
import type { Moment } from './cloud.ts';

/** What the film of the cloud shows, one part after another, and the second at which each ends. */
export const PARTS = [
  { shows: 'a cloud at rest', until: 5 },
  { shows: 'the cloud falls in, at speed', until: 18.5 },
  { shows: 'a disc at rest, on paper', until: 26 },
  { shows: 'planets gather, at speed, and something strikes the young Earth', until: 40 },
  { shows: 'the sheet grows dark', until: 46 },
  { shows: 'close to one planet', until: 54 },
] as const;

/** Time stands nearly still, runs while the cloud falls in, rests on the disc, runs again, and rests on the planets. */
const FALL: Track = [
  [0, 0.02],
  [5, 0.05],
  [16, 0.99],
  [20, 1.04],
];
const DRAWN_OUT: Track = [
  [0, 0],
  [5, 0],
  [8, 3],
  [14, 6],
  [18.5, 0],
  [26, 0],
  [29, 7],
  [38, 7],
  [42, 0],
];
const GATHER: Track = [
  [20, 0],
  [26, 0.1],
  [39, 1],
];
const CLEAR: Track = [
  [36, 0],
  [43, 1],
];
const LIGHT: Track = [
  [15, 0],
  [21, 12],
  [39.5, 12],
  [45.5, 0],
];
const BURNS: Track = [
  [8, 0],
  [14.5, 0.45],
  [17, 1],
];
const HIGH: Track = [
  [0, 16],
  [16, 27],
  [26, 23],
  [38, 34],
  [54, 20],
];
const WIDTH: Track = [
  [0, 11.5],
  [6, 11],
  [18, 7.3],
  [42, 7.3],
  [46, 7.3],
  [52, 1.9],
];
const NEARING: Track = [
  [45.5, 0],
  [51.5, 1],
];
/**
 * When something hits the young Earth, in seconds. Out of what is thrown up the Moon comes together. All of that is
 * over long before an eye could see it, so the picture marks it within half a second of its date.
 */
const STRUCK = 36.4;
const MOON: Track = [
  [STRUCK, 0],
  [STRUCK + 1.6, 1],
];
const BEAT = 16;

/** What the film of the cloud shows at some seconds. It follows from the seconds alone. */
export function cloudAt(seconds: number): Moment {
  return {
    ...{
      round: 14 + 1.5 * seconds,
      high: on(HIGH, seconds),
      roll: 8,
      width: widthOn(WIDTH, seconds),
      nearing: on(NEARING, seconds),
    },
    ...{
      turn: turnedBy(seconds),
      drawnOut: on(DRAWN_OUT, seconds),
      fall: on(FALL, seconds),
      gather: on(GATHER, seconds),
    },
    ...{
      clear: on(CLEAR, seconds),
      light: on(LIGHT, seconds),
      burns: on(BURNS, seconds),
      stars: 1,
    },
    ...{ moon: on(MOON, seconds), struck: seconds - (STRUCK - 0.5) },
    beat: (seconds / BEAT) % 1,
  };
}

/** The clock of the tracks. It runs a little faster while time races, and never so fast that an eye loses a planet. */
function turnedBy(seconds: number): number {
  const steps = 200;
  let turned = 0;
  for (let step = 0; step < steps; step += 1) {
    turned += (1 + 0.28 * on(DRAWN_OUT, ((step + 0.5) / steps) * seconds)) * (seconds / steps);
  }
  return turned;
}
