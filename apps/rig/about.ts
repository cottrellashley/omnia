import type { AboutChip } from '../../engine/gpu/chip.ts';
import type { Bench } from './bench.ts';
import { film } from './film.ts';
import { buildWall } from './shapes/tiles.ts';
import { again } from './timing.ts';

/** What the browser says of the chip, and what can be seen of its timer. */
export interface ChipSeen extends AboutChip {
  /** The timer counts in steps of so many nanoseconds. Without a timer there is none. */
  readonly timerStep?: number;
}

export async function seeChip(bench: Bench): Promise<ChipSeen> {
  const { about } = bench.chip;
  if (!about.hasTimer) return about;
  const { pass } = await buildWall(bench.chip, bench.format);
  const passes = again((name) => ({ ...pass, name }), 'tiles')(4);
  const pictures = await film(bench, { passes, enough: (drawn) => drawn >= (bench.isTiny ? 3 : 40) });
  const times = pictures.flatMap(({ chip }) => (chip ? Object.values(chip.passes) : []));
  return { ...about, timerStep: stepOf(times) };
}

/** The largest step, in nanoseconds, that every one of some times in milliseconds is a whole number of. */
export function stepOf(times: readonly number[]): number {
  let step = 0;
  for (const time of times) {
    let left = Math.round(1e6 * time);
    while (left > 0) [step, left] = [left, step % left];
  }
  return step;
}
