import { noiseAt } from './noise.ts';

/*
 * The noise behind every line on made ground: where one kind of ground ends, where a patch does, and how a coast runs.
 *
 * It is one noise with finer and finer ones over it, each half as strong as the one before. So a line has bends upon its
 * bends, however close the eye comes. Patches lie closer together here than there, so there are some coarser ones as well.
 *
 * Whoever tells places only so far apart leaves out what is too fine for that. What is left is told as strongly as all of it
 * would be. So the same share of the ground lies in patches at every level: far off in a few large ones, and close by in
 * the many that those fall into.
 */

/** So many of the cubes of the noise go to one patch. */
const CUBES_A_PATCH = 0.6;
/** How much finer each noise is than the one before it, and how much weaker. */
const [FINER, WEAKER] = [2.03, 0.5] as const;
/** How strong the coarser ones are, from the coarsest on, where there are any. */
const COARSER = [0.35, 0.45, 0.6] as const;
/** What is weaker than this nobody sees. */
const WEAKEST = 0.01;

/** How far one such noise lies from 0 in the mean, as a standard deviation. Measured over a million places. */
const SPREAD = 0.27;

/**
 * Below which number of the sum a share of all places lies, in standard deviations. Measured, and the same for every seed.
 * Above 0 lies as much as below it, so the other half of the shares follows from this one.
 */
const MARKS = [
  [0, -4.3],
  [0.001, -2.93],
  [0.005, -2.49],
  [0.01, -2.27],
  [0.02, -2.03],
  [0.05, -1.645],
  [0.1, -1.29],
  [0.15, -1.05],
  [0.2, -0.855],
  [0.3, -0.533],
  [0.4, -0.257],
  [0.5, 0],
] as const;

/** The number that a share of all places lies below. */
export function markOf(share: number): number {
  if (share > 0.5) return -markOf(1 - share);
  const above = Math.max(
    1,
    MARKS.findIndex(([mark]) => mark >= share),
  );
  const [[from, low], [to, high]] = [MARKS[above - 1], MARKS[above]] as [Mark, Mark];
  return low + ((Math.max(0, share) - from) / (to - from)) * (high - low);
}

type Mark = readonly [share: number, number: number];

/** A number for each place, told in metres from the middle of the globe. */
export type NumberAt = (x: number, y: number, z: number) => number;

/** What is narrower than this many steps cannot be told at all, and what is twice as wide is told in full. */
const FEWEST_STEPS = 2;

/** How much of something is told that is so wide, by places that lie so far apart: all of it, some or nothing. */
export function toldAt(wide: number, apart: number): number {
  return apart === 0 ? 1 : Math.min(1, Math.max(0, wide / apart / FEWEST_STEPS - 1));
}

/** How far apart places may lie at most to tell in full whatever is so wide. */
export function tellsAll(wide: number): number {
  return wide / (2 * FEWEST_STEPS);
}

/**
 * The noise for patches that are so wide in the mean, as far as places can tell it that lie so far apart. With 0 it has all
 * of it. There is none where they cannot tell anything of it.
 */
export function patchesOf(seed: number, across: number, apart: number): NumberAt | undefined {
  const coarsest = (across / CUBES_A_PATCH) * FINER ** COARSER.length;
  return sumOf(seed, coarsest, [...COARSER, ...finerFrom(1)], apart);
}

/** The noise for the bends of a line, of which the longest take in so many metres. */
export function bendsOf(seed: number, across: number, apart: number): NumberAt | undefined {
  return sumOf(seed, across / CUBES_A_PATCH, finerFrom(1), apart);
}

function finerFrom(strong: number): readonly number[] {
  const all = [];
  for (let left = strong; left > WEAKEST; left *= WEAKER) all.push(left);
  return all;
}

function sumOf(
  seed: number,
  coarsest: number,
  strengths: readonly number[],
  apart: number,
): NumberAt | undefined {
  const all: { readonly seed: number; readonly cube: number; readonly much: number }[] = [];
  let cube = coarsest;
  for (const [at, strong] of strengths.entries()) {
    const much = strong * toldAt(cube, apart);
    if (much > 0) all.push({ seed: seed + at, cube, much });
    cube /= FINER;
  }
  const strays = Math.sqrt(all.reduce((sum, { much }) => sum + much * much, 0)) * SPREAD;
  if (all.length === 0) return undefined;
  return (x, y, z) => {
    let sum = 0;
    for (const { seed, cube, much } of all) sum += much * noiseAt(seed, x / cube, y / cube, z / cube);
    return sum / strays;
  };
}

/** So many metres on the ground go to one standard deviation of the noise for patches that are so wide. */
export function metresIn(across: number): number {
  return 0.16 * across;
}
