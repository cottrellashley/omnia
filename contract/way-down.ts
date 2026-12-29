import type { Sureness } from './evidence.ts';
import type { Colour } from './forms.ts';
import type { Id } from './names.ts';
import type { PageLink } from './pages.ts';
import type { Point } from './places.ts';
import type { Label } from './specimens.ts';
import type { NameByDate } from './things.ts';

/*
 * What the directory says of a material. Its page holds one entry for each state, in the order of the recipe, and each
 * entry names every step of the way down at once. So a zoom into matter asks for one page of the directory, and then for
 * the pages of the samples, however far it goes.
 */

export interface WayDown {
  readonly state: string;
  /** What a visitor reads: the names of the state, or those of the material where the state has none of its own. */
  readonly names: readonly NameByDate[];
  /** How it looks from outside. It is left out where nobody has made a first sample yet. */
  readonly outside?: Outsides;
  /** The samples from the first one down. Each lies in the one before it, and with none the way is not made yet. */
  readonly steps: readonly StepDown[];
}

/**
 * How a material looks where its first sample shows. Whatever draws it from outside comes to this as the view comes close,
 * so that the sample can open in it and nothing changes in the picture.
 */
export interface Outsides {
  /** The colour that all of it together gives back in white light, and how rough it is on the whole. */
  readonly wash: Colour;
  readonly rough: number;
  /** The sorts of grain in it, in the order of the recipe. What is not made of grains has none. */
  readonly grains: readonly GrainOutside[];
}

export interface GrainOutside {
  readonly wash: Colour;
  readonly rough: number;
  /** How wide a grain of this sort is, in metres. */
  readonly size: number;
  /** Its share of the whole. All of them together come to 1. */
  readonly share: number;
}

/** One sample on the way down, with the page that holds what it is built from. */
export interface StepDown extends PageLink {
  readonly specimen: Id;
  readonly names: readonly NameByDate[];
  readonly shows: 'picture' | 'diagram';
  /** How far everything in it lies from its middle at most, in metres. */
  readonly reach: number;
  /** How far above its middle the surface lies that it is cut from, in metres. Without this it is not cut from any. */
  readonly top?: number;
  /** Whether it is one block that was cut out of that surface. Then the surface looks round it as the block does. */
  readonly isBlock?: true;
  /** Where the middle of the next step lies, in metres from the middle of this one. The last step has none. */
  readonly next?: Point;
  /** How much true time goes by in it from one beat to the next, in seconds. */
  readonly oneBeat?: number;
  /** All that its evidence says of how sure its pieces are. */
  readonly sure: readonly Sureness[];
  readonly words: readonly Label[];
}
