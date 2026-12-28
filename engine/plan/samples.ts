import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import type { NameByDate } from '../../contract/things.ts';
import type { AxesSeen, Spot } from './plan.ts';

/** What a picture shows of matter from within: one sample, or one that has begun to open inside another. */
export interface SamplesSeen {
  /** From the outer one inward: two at most. */
  readonly samples: readonly SampleSeen[];
  /** How the inner one opens in the outer one. With one sample there is nothing to open. */
  readonly opening?: Opening;
  /** How many widths more the picture takes in for each width that one goes further off. */
  readonly perspective: number;
  /** The way to the lamp. It is 1 long. */
  readonly lamp: Spot;
}

export interface SampleSeen {
  readonly specimen: Id;
  readonly page: PageName;
  /** Where its pin lies: the place where the way down goes on, or its middle where the way ends. */
  readonly at: Spot;
  /** How far it reaches, in widths. */
  readonly reach: number;
  readonly axes: AxesSeen;
}

/**
 * One sample opens inside another. What it is made of comes first, and hides what the outer one shows there. Then what
 * fills it spreads out from its middle, until nothing is left of the outer one. All shares go from 0 to 1.
 */
export interface Opening {
  /** Where its middle lies, in widths from the middle of the picture. */
  readonly middle: readonly [right: number, up: number];
  /** How far out what fills it has come, in widths. Toward there it thins out. */
  readonly radius: number;
  /** How much shows of what it is made of. */
  readonly things: number;
  /** How much shows of what fills it. */
  readonly fills: number;
  /** How far the colours and the haze of the whole picture have gone over from the outer one to the inner one. */
  readonly mixed: number;
}

/** A few words that are written into the picture of a sample. */
export interface LabelSeen {
  readonly names: readonly NameByDate[];
  /** Where they stand, in widths from the middle of the picture. */
  readonly at: readonly [right: number, up: number];
  /** How strong they are written: more than 0, and up to 1. */
  readonly strength: number;
}
