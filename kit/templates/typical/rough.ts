import { noiseAt } from './noise.ts';

/*
 * The noise behind every line on made ground: where one kind of ground ends, where a patch does, and how a coast runs.
 *
 * It is one noise with finer and finer ones over it, each half as strong as the one before. So a line has bends upon its
 * bends, however close the eye comes. Whoever can tell places only so far apart leaves out what is too fine for that. So
 * the same line comes out rougher on the way in, and never lies anywhere else.
 */

/** So many of the cubes of the noise go to one patch. */
const CUBES_A_PATCH = 0.6;
/** How much finer each noise is than the one before it, and how much weaker. */
const [FINER, WEAKER] = [2.03, 0.5] as const;
/** No line has more of them than this. */
const MOST = 14;

/**
 * Below which number of that noise a share of all places lies. Measured, and the same for every seed. Above 0 lies as much
 * as below it, so the other half of the shares follows from this one.
 */
const MARKS = [
  [0, -1.35],
  [0.001, -0.885],
  [0.005, -0.761],
  [0.01, -0.698],
  [0.02, -0.626],
  [0.05, -0.512],
  [0.1, -0.406],
  [0.15, -0.331],
  [0.2, -0.27],
  [0.3, -0.17],
  [0.4, -0.082],
  [0.5, 0],
] as const;

/** How far that noise lies from 0 in the mean, as a standard deviation. Measured as well. */
export const SPREAD = 0.31;

/** The number of the noise that a share of all places lies below. */
export function markOf(share: number): number {
  if (share > 0.5) return -markOf(1 - share);
  const above = Math.max(
    1,
    MARKS.findIndex(([mark]) => mark >= share),
  );
  const [[from, low], [to, high]] = [MARKS[above - 1], MARKS[above]] as [Mark, Mark];
  return low + ((Math.max(0, share) - from) / (to - from)) * (high - low);
}

type Mark = readonly [share: number, noise: number];

/** A number for each place, told in metres from the middle of the globe. */
export type NumberAt = (x: number, y: number, z: number) => number;

/** How much of something is told that is so wide, by places that lie so far apart: all of it, some or nothing. */
export function toldAt(wide: number, apart: number): number {
  return apart === 0 ? 1 : Math.min(1, Math.max(0, wide / apart / FEWEST_STEPS - 1));
}

/** What is narrower than this many steps cannot be told at all, and what is twice as wide is told in full. */
export const FEWEST_STEPS = 2;

/** The noise for patches that are so wide, as far as places can tell it that lie so far apart. With 0 it has all of it. */
export function roughOf(seed: number, across: number, apart: number): NumberAt {
  const all: { readonly seed: number; readonly cube: number; readonly much: number }[] = [];
  let [cube, strong] = [across / CUBES_A_PATCH, 1];
  for (let at = 0; at < MOST; at += 1) {
    const much = strong * toldAt(cube, apart);
    if (much > 0) all.push({ seed: seed + at, cube, much });
    cube /= FINER;
    strong *= WEAKER;
    if (strong < 0.01) break;
  }
  return (x, y, z) => {
    let sum = 0;
    for (const { seed, cube, much } of all) sum += much * noiseAt(seed, x / cube, y / cube, z / cube);
    return sum;
  };
}

/** So many metres on the ground go to a change of 1 in the noise for patches that are so wide. */
export function metresIn(across: number): number {
  return across / 2;
}
