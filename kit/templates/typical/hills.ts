import { seedIn } from '../../../contract/seeds.ts';
import type { FormOfWave, KindOfGround, Typical, Wave } from '../../../contract/typical.ts';
import { noiseAt } from './noise.ts';

/*
 * How high the ground lies where nobody has described it: the hills of a kind of ground, one wave over the other.
 *
 * A place is told in metres from the middle of its ball, along the axes that its plate has. So ground goes along with its
 * plate, and the same place has the same hill in every tile and at every date.
 */

/** So many of the cubes of the noise go to one wave, from hill to hill. */
const CUBES_A_WAVE = 1.7;

/** The least and the most that the noise ever is. */
const MOST = 1.04;

/** How the noise becomes the height of a wave, in shares of how high the wave is. */
const FORMS: Record<FormOfWave, (noise: number) => number> = {
  rolling: (noise) => 0.85 * noise,
  ridged: (noise) => 0.5 - 1.7 * Math.abs(noise),
  dunes: (noise) => 0.5 - 1.7 * Math.abs(noise),
};

/** Dunes are so many times as long as they are apart, and their lee side lies so far downwind of where it would without wind. */
const DUNES = { long: 3, leans: 0.22 } as const;

/** A wave shorter than this many steps cannot be told at all, and one of twice as many is told in full. */
const FEWEST_STEPS = 2;

/** How high the ground lies at a place, in metres. */
export type HeightAt = (x: number, y: number, z: number) => number;

/** The hills of one kind, as far as they can be told at places that are so far apart. With 0 they are told in full. */
export function hillsOf({ seed, kinds }: Typical, which: number, apart = 0): HeightAt {
  const own = seedIn(seed, which);
  const waves = (kinds[which] as KindOfGround).heights.flatMap((wave, at): HeightAt[] => {
    const cube = wave.across / CUBES_A_WAVE;
    const told = apart === 0 ? 1 : Math.min(1, Math.max(0, cube / apart / FEWEST_STEPS - 1));
    return told === 0 ? [] : [waveOf(wave, cube, seedIn(own, at), told * wave.high)];
  });
  return (x, y, z) => {
    let height = 0;
    for (const wave of waves) height += wave(x, y, z);
    return height;
  };
}

function waveOf({ form }: Wave, cube: number, seed: number, high: number): HeightAt {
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

/** Between which heights all ground of these rules lies, in metres. */
export function boundsOf({ kinds }: Pick<Typical, 'kinds'>): readonly [lowest: number, highest: number] {
  const each = kinds.map(({ heights }) => {
    const [low, high] = [0, 1].map((side) => {
      return heights.reduce((sum, { form, high }) => {
        const ends = [FORMS[form](0), FORMS[form](MOST), FORMS[form](-MOST)];
        return sum + high * (side === 0 ? Math.min(...ends) : Math.max(...ends));
      }, 0);
    });
    return [low as number, high as number] as const;
  });
  return [Math.min(0, ...each.map(([low]) => low)), Math.max(0, ...each.map(([, high]) => high))];
}

/** The shortest wave of these rules, in metres from one place that it needs to the next. */
export function finestStepOf({ kinds }: Pick<Typical, 'kinds'>): number {
  const waves = kinds.flatMap(({ heights }) => heights.map(({ across }) => across));
  return Math.min(...waves) / CUBES_A_WAVE / (2 * FEWEST_STEPS);
}
