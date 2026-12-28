import limits from '../../../limits/limits.json' with { type: 'json' };
import type { Bench } from '../bench.ts';
import type { Spread } from '../spread.ts';

/** The ten trials, by the names that limits/limits.json has for them. */
export type TrialName = keyof (typeof limits)['trials'];
export const TRIALS = Object.keys(limits.trials) as TrialName[];
/** The ones whose number is told by the timer of the chip. A browser that offers none leaves them without a number. */
export const TIMED_ON_CHIP: readonly TrialName[] = ['filling', 'copies', 'gas', 'heights'];

/** What a trial has read. */
export interface Readings {
  /** What its number is held against, in milliseconds. */
  readonly ms?: Spread;
  /** What else it saw, each under words that say what it is and in which unit. */
  readonly also?: Readonly<Record<string, number>>;
}

/** One measurement on plain shapes, in the thread that drives the chip. */
export type Trial = (bench: Bench) => Promise<Readings>;
