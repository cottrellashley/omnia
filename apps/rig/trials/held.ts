import limits from '../../../limits/limits.json' with { type: 'json' };
import { amount } from '../bench.ts';
import type { Stretch } from '../clock.ts';
import { film } from '../film.ts';
import { type Shown, shown } from '../pictures.ts';
import { buildWall } from '../shapes/tiles.ts';
import { spreadOf } from '../spread.ts';
import type { Trial } from './trial.ts';

/** So many pictures come before the page is held, and it is watched for so long after it is let go, in milliseconds. */
const [BEFORE, AFTER] = [30, 300];

/** Pictures are drawn while the thread of the page does something else for a second. */
export const held: Trial = async (bench) => {
  const ms = amount(bench, limits.trials.held.heldMs, 300);
  const { pass } = await buildWall(bench.chip, bench.format);
  let hold: Stretch | undefined;
  const pictures = await film(bench, {
    passes: [pass],
    enough: () => hold !== undefined && performance.now() > hold[1] + AFTER,
    before(picture) {
      if (picture !== BEFORE) return;
      void bench.holdPage(ms).then((stretch) => {
        hold = stretch;
      });
    },
  });
  const [from, until] = hold ?? [0, 0];
  return {
    ms: spreadOf(stepsDuring([from, until], shown(pictures, bench.rhythm))),
    also: { 'ms that the page was held for': until - from },
  };
};

/** The times between two pictures that have any part of a stretch in them. */
export function stepsDuring([from, until]: Stretch, seen: readonly Shown[]): number[] {
  return seen.flatMap(({ at }, picture) => {
    const before = seen[picture - 1]?.at ?? at;
    return at > before && at > from && before < until ? [at - before] : [];
  });
}
