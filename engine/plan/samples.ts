import type { Colour } from '../../contract/forms.ts';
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
  /** How the first one lies in the surface that it is cut from, as long as anything of that is left. */
  readonly cut?: Cut;
  /** How many widths more the picture takes in for each width that one goes further off. */
  readonly perspective: number;
  /** The way to the lamp. It is 1 long. */
  readonly lamp: Spot;
  /**
   * How far the whole picture has gone from ink and colour to what a camera sees, from 0 to 1. Matter from within is never
   * drawn in ink.
   */
  readonly natural: number;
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

/**
 * The first sample lies in the surface of something that another stage has drawn. Its face shows in the middle of the
 * picture, in the colour and the light of that surface. Then the surface goes dark round it, from the edges of the picture
 * inward, until the sample stands alone. All shares go from 0 to 1.
 */
export interface Cut {
  /** Where the middle of its face lies. */
  readonly middle: Spot;
  /** The way out of the surface. It is 1 long. */
  readonly out: Spot;
  /** How far from there the face shows, in widths, and how strong. Toward there it thins out. */
  readonly radius: number;
  readonly shows: number;
  /** How far from there the surface is still lit, in widths, and how much of its light is left in the middle. */
  readonly lit: number;
  readonly rest: number;
  /** How far the sample is still in the light of the surface. At 0 it is in its own. */
  readonly kept: number;
  /** The colour that all of it together gives back in white light, and how rough it is on the whole. */
  readonly wash: Colour;
  readonly rough: number;
}

/** A few words that are written into the picture of a sample. */
export interface LabelSeen {
  readonly names: readonly NameByDate[];
  /** Where they stand, in widths from the middle of the picture. */
  readonly at: readonly [right: number, up: number];
  /** How strong they are written: more than 0, and up to 1. */
  readonly strength: number;
}
