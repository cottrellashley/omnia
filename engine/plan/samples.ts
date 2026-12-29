import type { Colour } from '../../contract/forms.ts';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import type { NameByDate } from '../../contract/things.ts';
import type { AxesSeen, Spot } from './plan.ts';
import type { ThrownBack } from './shapes.ts';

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
  /**
   * How many times as much light the eye lets in, as far as it has come to that. It gets used to a lamp that stands low over
   * the surface. Without this, once.
   */
  readonly used?: number;
}

export interface SampleSeen {
  readonly specimen: Id;
  readonly page: PageName;
  /** Where its pin lies: the place where the way down goes on, or its middle where the way ends. */
  readonly at: Spot;
  /** How far it reaches, in widths. */
  readonly reach: number;
  readonly axes: AxesSeen;
  /** What the first sample keeps of the surface that it is cut from, for as long as it is seen. */
  readonly cutFrom?: CutFrom;
}

/** Whatever of a sample has the colour that its material shows outside takes on that of the very surface it is cut from. */
export interface CutFrom {
  readonly wash: Colour;
  /** The colour of that surface in white light. Without it, it is as told. */
  readonly colour?: ThrownBack;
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
 * picture, in the colour and the light of that surface. Then the surface goes into the dusk round it, from the edges of the
 * picture inward, until the sample stands alone. All shares go from 0 to 1.
 */
export interface Cut {
  /** Where the middle of its face lies. */
  readonly middle: Spot;
  /** The way out of the surface. It is 1 long. */
  readonly out: Spot;
  /** How far from there the face shows, in widths, and how strong. Toward there it thins out. */
  readonly radius: number;
  readonly shows: number;
  /** How far the dusk has come in at the edges, and how far from the middle of the face the light still reaches, in widths. */
  readonly dusk: number;
  readonly lit: number;
  /** How much of the light of the surface is left in the middle. */
  readonly rest: number;
  /** How far the sample is still in the light of the surface. At 0 it is in its own. */
  readonly kept: number;
  /**
   * How far the surface has sunk under the face, in widths. A block that was cut out comes out of it by that. At first the
   * surface lies a hair over the face, so that nothing of the block is seen. What lies in no surface has none of this.
   */
  readonly sunk?: number;
  /**
   * How far above that the surface lies for now, in widths, where the sample tells itself how it looks. A heap then stays
   * under a ground that looks like it, until its things are large enough to be told.
   */
  readonly lifted?: number;
  /** How far from the middle of the face the surface takes on the fine look of the sample, in widths. */
  readonly spread?: number;
  /** How far the face still shows the light that the surface has at each place, and not its mean. */
  readonly stays?: number;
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
