import type { Id } from '../../contract/names.ts';
import type { Here } from './round.ts';
import { comesOut, sizeOf } from './widths.ts';

/*
 * How far a picture has gone past what lies round it, by decision note D-0127.
 *
 * All that lies in a thing has its mark and its name while the picture lies in that thing, and one step deeper as well: the
 * stars stand round the Sun, and the planets stand in the sky over the Earth. Two steps deeper their marks go. Whoever looks
 * at the planets sees the stars as points of light, and no names between them.
 */

/** How far the marks of all that lies in a thing have gone, from 0 up to 1. */
export type Past = (parent: Id | undefined) => number;

/** Two steps deeper than a thing lies what lies in something that lies in it. The marks go as that opens. */
export function pastIn(things: readonly Here[]): Past {
  const onWays = new Map(things.filter(({ along }) => along).map((here) => [here.outside.id, here]));
  const past = new Map<Id, number>();
  for (const { outside, opened = 0, width } of onWays.values()) {
    const round = outside.parent === undefined ? undefined : onWays.get(outside.parent)?.outside.parent;
    if (round === undefined) continue;
    past.set(round, Math.max(past.get(round) ?? 0, opened * comesOut(sizeOf(outside), width)));
  }
  return (parent) => (parent === undefined ? 0 : (past.get(parent) ?? 0));
}
