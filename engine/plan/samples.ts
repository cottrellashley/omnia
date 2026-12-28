import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import type { AxesSeen, Spot } from './plan.ts';

/** What a picture shows of matter from within: one sample, or one that has begun to open inside another. */
export interface SamplesSeen {
  /** From the outer one inward: two at most. */
  readonly samples: readonly SampleSeen[];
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
  /**
   * The window that it shows in, where it lies inside another one. It owns every pixel in there, and the outer one owns
   * the rest. Without one it fills the picture.
   */
  readonly window?: { readonly middle: readonly [right: number, up: number]; readonly radius: number };
}
