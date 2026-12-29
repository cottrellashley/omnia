import type { SmallDisc } from '../../plan/plan.ts';
import type { Colour } from './colours.ts';

/* A galaxy that is too small to show any of its stars, as `stars.wgsl` is told how to draw it. */

/** An arm goes so far round while it leads e times further out, and begins so far from the middle. */
export const ARM = { WINDS: 2.6, BEGINS: 0.04 } as const;

/**
 * How `stars.wgsl` colours most of a disc: one without arms, and one that is all arms. The colour that a plan names is that of
 * all its light together, so this is taken out of it.
 */
const TINTS = { still: [1.08, 0.98, 0.82], armed: [0.86, 1, 1.22] } as const;

/** What the light of a disc has to be, for all of it to have some colour once it is drawn. */
export function untinted(colour: Colour, { armed }: SmallDisc): Colour {
  const part = (at: 0 | 1 | 2) =>
    colour[at] / (TINTS.still[at] + armed * (TINTS.armed[at] - TINTS.still[at]));
  return [part(0), part(1), part(2)];
}

const TURN = 2 * Math.PI;

/**
 * Two whole numbers. The first says which way the disc leans, and how round that makes it look. The second says how its arms
 * are wound, how much of it lies in them, and whether it is seen from above. It is never that of a soft glow.
 */
export function discPacked({ up, flat, armed, arm }: SmallDisc): readonly [lean: number, own: number] {
  const [right, above, toward] = up;
  const turn = Math.atan2(above, right);
  const round = 1 - flat * (1 - Math.abs(toward));
  const isFromAbove = toward > 0;
  const lean = steps(turn / TURN + 0.5, 65_535) + steps(round, 65_535) * 2 ** 16;
  const own = steps(wound(), 1023) | (steps(armed, 1023) << 10) | (isFromAbove ? 1 << 20 : 0) | (1 << 21);
  return [lean, own];

  /** Which share of a round the wave of its two arms is ahead, so that one of them leads through the place that is told. */
  function wound(): number {
    if (!arm) return 0;
    const [shortRight, shortUp] = [Math.cos(turn), Math.sin(turn)];
    // Along the disc: the long way across it, and the way that looks short.
    const along = arm[1] * shortRight - arm[0] * shortUp;
    const out = Math.hypot(...arm);
    const seen = arm[0] * shortRight + arm[1] * shortUp;
    const aside = Math.sign(seen) * Math.sqrt(Math.max(0, out * out - along * along));
    const way = Math.atan2(aside, isFromAbove ? -along : along);
    const ahead = (-2 * (way + ARM.WINDS * Math.log(out + ARM.BEGINS))) / TURN;
    return ahead - Math.floor(ahead);
  }
}

/** A number from 0 to 1 as one of so many even steps. */
function steps(share: number, most: number): number {
  return Math.round(Math.min(1, Math.max(0, share)) * most);
}
