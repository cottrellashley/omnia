import { seedIn } from '../../../contract/seeds.ts';
import type { KindOfGround, TypicalGround, Wave } from '../../../contract/typical.ts';
import { noiseAt } from './noise.ts';
import { type NumberAt, tellsAll, toldAt } from './rough.ts';

/*
 * How high the ground lies where nobody has described it: the waves of a kind of ground, one over the other.
 *
 * A place is told in metres from the middle of its globe, along the axes of what carries it. So ground goes along with its
 * plate, and the same place has the same hill in every tile and at every date.
 */

/** So many of the cubes of the noise go to one wave, from top to top. */
const CUBES_A_WAVE = 1.7;

/** The furthest from 0 that the noise ever is. */
const MOST = 1.04;

/** How the noise becomes the height of a wave, in shares of how high the wave is. Its lowest places lie near 0. */
const FORMS: Record<Wave['form'], (noise: number) => number> = {
  hills: (noise) => 0.5 + 1.1 * noise,
  // An edge runs wherever the noise goes through 0.
  ridges: (noise) => 1 - 1.7 * Math.abs(noise),
  dunes: (noise) => 1 - 1.7 * Math.abs(noise),
  steps: (noise) => stepped(0.5 + 1.1 * noise),
};

/** A top of steps lies so many of them over the lowest places beside it. */
const STEPS = 3;

/** Flat, with steep edges from one step to the next. */
function stepped(high: number): number {
  const steps = Math.floor(STEPS * high);
  const past = Math.min(1, Math.max(0, (STEPS * high - steps - 0.42) / 0.16));
  return (steps + past * past * (3 - 2 * past)) / STEPS;
}

/** Dunes are so many times as long as they are apart, and their lee side lies so far downwind of where it would without wind. */
const DUNES = { long: 3, leans: 0.22 } as const;

/**
 * How high the hills of one kind are at a place, in metres, as far as they can be told at places that are so far apart. With
 * 0 they are told in full.
 */
export function hillsOf(
  { seed, kinds }: Pick<TypicalGround, 'seed' | 'kinds'>,
  which: number,
  apart = 0,
): NumberAt {
  const own = seedIn(seed, which);
  const waves = (kinds[which] as KindOfGround).waves.map((wave, at): NumberAt => {
    const cube = wave.across / CUBES_A_WAVE;
    const told = toldAt(cube, apart);
    // What cannot be told lies as high as it does in the mean, so the ground does not sink as the eye goes up.
    const rest = (1 - told) * wave.high * MEAN[wave.form];
    if (told === 0) return () => rest;
    const full = waveOf(wave, cube, seedIn(own, at), told * wave.high);
    return (x, y, z) => rest + full(x, y, z);
  });
  return (x, y, z) => {
    let height = 0;
    for (const wave of waves) height += wave(x, y, z);
    return height;
  };
}

/**
 * How high a wave of each form lies in the mean, in shares of how high it is. Measured over a million places. The wind takes a
 * dune together on its lee side, so less of the ground lies high there than on a ridge.
 */
const MEAN: Record<Wave['form'], number> = { hills: 0.5, ridges: 0.626, dunes: 0.574, steps: 0.5 };

function waveOf({ form }: Wave, cube: number, seed: number, high: number): NumberAt {
  const formed = FORMS[form];
  if (form !== 'dunes') return (x, y, z) => high * formed(noiseAt(seed, x / cube, y / cube, z / cube));
  const long = DUNES.long * cube;
  const leans = DUNES.leans * CUBES_A_WAVE * cube;
  return (x, y, z) => {
    // The wind blows eastward. Where the crest is high, it has carried the sand further.
    const out = Math.sqrt(x * x + y * y);
    const [east, north] = out > 0 ? [-y / out, x / out] : [0, 0];
    const still = formed(noiseAt(seed, x / cube, y / cube, z / long));
    const [toX, toY] = [x - leans * still * east, y - leans * still * north];
    return high * formed(noiseAt(seed, toX / cube, toY / cube, z / long));
  };
}

/** Between which heights all ground of these rules lies, in metres. The globe itself lies at 0. */
export function boundsOf({
  kinds,
}: Pick<TypicalGround, 'kinds'>): readonly [lowest: number, highest: number] {
  const each = kinds.map(({ waves }) => {
    const [low, high] = [0, 1].map((side) => {
      return waves.reduce((sum, { form, high }) => {
        const ends = [FORMS[form](0), FORMS[form](MOST), FORMS[form](-MOST)];
        return sum + high * (side === 0 ? Math.min(...ends) : Math.max(...ends));
      }, 0);
    });
    return [low as number, high as number] as const;
  });
  return [Math.min(0, ...each.map(([low]) => low)), Math.max(0, ...each.map(([, high]) => high))];
}

/** How far apart the places of the finest heights have to be at most, so that they tell every wave of these rules in full. */
export function finestStepOf({ kinds }: Pick<TypicalGround, 'kinds'>): number {
  const waves = kinds.flatMap(({ waves }) => waves.map(({ across }) => across));
  return tellsAll(Math.min(...waves, LONGEST) / CUBES_A_WAVE);
}

/** Rules without any wave have heights all the same, because the ground goes down to the sea. */
const LONGEST = 1_000;
