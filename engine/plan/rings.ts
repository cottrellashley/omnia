import type { Id } from '../../contract/names.ts';
import type { Spot } from './plan.ts';

/**
 * What goes round a ball as one flat sheet of rubble, such as the rings of a planet. No piece of it is large enough to be
 * seen, so it is told by how much light all of them together stop and throw back.
 */
export interface RingsSeen {
  /** The ball that they go round, where its middle lies, and its radius. */
  readonly of: Id;
  readonly at: Spot;
  readonly radius: number;
  /** Which way is up from the plane that they lie in. It is 1 long. */
  readonly up: Spot;
  /** How strong they are drawn: as strong as their ball, and gone where the view lies flat on a ground. */
  readonly strength: number;
  /** How strong their shadow falls on the ball: as strong as that is drawn, before the eye comes too near to it. */
  readonly shade: number;
  /** From the innermost out. Where one lies over another, both count. */
  readonly rings: readonly RingSeen[];
}

export interface RingSeen {
  readonly look: string;
  /** What its finer ringlets are strewn from. */
  readonly seed: number;
  /** Between which two distances from the middle of the ball it lies, in radii of that. */
  readonly from: number;
  readonly to: number;
  /**
   * How much of it lies over each place: so many times as much as would just cover the place if no piece lay behind
   * another. Of the light that falls straight on it, the share e to the minus this gets through.
   */
  readonly thick: number;
  /**
   * Where it is not left out, the ring is fullest at its inner edge and thins out to nothing at its outer one. How fast
   * goes by this, a share of the outer distance, and `thick` is a number to go with it. `fullnessOf` says how.
   */
  readonly core?: number;
}
