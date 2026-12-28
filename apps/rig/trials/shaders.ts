import limits from '../../../limits/limits.json' with { type: 'json' };
import { amount } from '../bench.ts';
import { film } from '../film.ts';
import { smoothnessOf } from '../pictures.ts';
import { buildLooks } from '../shapes/looks.ts';
import { buildWall } from '../shapes/tiles.ts';
import { spreadOf } from '../spread.ts';
import type { Trial } from './trial.ts';

/** So many sets are built. A slow laptop has done enough with fewer, once so many milliseconds have passed. */
const [SETS, FEWEST, LONG] = [20, 8, 15_000];

/** How long a set of new shaders takes to build, while pictures go on being drawn. */
export const shaders: Trial = async (bench) => {
  const { pass } = await buildWall(bench.chip, bench.format);
  const sets: number[] = [];
  let isBuilt = false;
  const building = (async () => {
    const start = performance.now();
    const isEnough = () => {
      return (
        sets.length >= amount(bench, SETS, 1) || (sets.length >= FEWEST && performance.now() - start > LONG)
      );
    };
    while (!isEnough()) {
      const from = performance.now();
      await buildLooks(bench.chip, bench.format, amount(bench, limits.trials.shaders.shaders, 2));
      sets.push(performance.now() - from);
    }
  })().finally(() => {
    isBuilt = true;
  });
  const [pictures] = await Promise.all([
    film(bench, { passes: [pass], enough: (drawn) => isBuilt && drawn > 2 }),
    building,
  ]);
  const { interval } = smoothnessOf(pictures, bench.rhythm);
  return {
    ms: spreadOf(sets),
    also: { 'ms between two pictures at most, while shaders were built': interval.most },
  };
};
