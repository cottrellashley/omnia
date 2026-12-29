import type { Sureness } from './evidence.ts';

/*
 * What the ground is like where nobody has described it.
 *
 * Nobody can describe all ground of a body at all of its dates. So one page of rules says which kinds of ground there are,
 * and how each of them lies: its hills, what covers it, and what stands on it by the many. The visitor's own machine makes
 * the ground of a place from that (`made.ts`).
 */

/** The rules of one body. */
export interface Typical {
  /** Whatever is thrown on this body goes back to this number. */
  readonly seed: number;
  /** Everything that covers any of it, from the lowest to the highest. A cover names its layer by its place in here. */
  readonly layers: readonly TypicalLayer[];
  readonly kinds: readonly KindOfGround[];
}

export interface TypicalLayer {
  readonly name: string;
  /** By the name that the kit has for it. */
  readonly look: string;
  readonly material?: string;
  readonly state?: string;
}

export interface KindOfGround {
  readonly name: string;
  readonly heights: readonly Wave[];
  /** The first one covers all of it. */
  readonly covers: readonly TypicalCover[];
  readonly crowds: readonly TypicalCrowd[];
  readonly sure?: Sureness;
}

/** One sort of hill: how far it is from one to the next, and how much higher the one is than what lies between them. */
export interface Wave {
  readonly across: number;
  readonly high: number;
  readonly form: FormOfWave;
}

/** Round hills, sharp ridges with round valleys, or dunes that lie across the wind. */
export type FormOfWave = 'rolling' | 'ridged' | 'dunes';

/** What covers a share of a kind of ground, in patches that are about so many metres across. */
export interface TypicalCover {
  readonly layer: number;
  readonly share: number;
  readonly across: number;
}

/** What stands on a kind of ground by the many. */
export interface TypicalCrowd {
  /** By the name that the kit has for it. */
  readonly look: string;
  /** How far one stands from the next, on average, and how high and how wide they are. All in metres. */
  readonly apart: number;
  readonly high: number;
  readonly wide: number;
  /** The layers that it stands on. Without them it stands on any. */
  readonly on?: readonly number[];
}
