import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import { SIGN, type ThingSeen } from '../plan/plan.ts';
import { drawnAt, type Extent } from './perspective.ts';
import { softly } from './widths.ts';

/*
 * Which rings stand in a picture, by decision note D-0097. From far out the rings of a whole family lie on each other, and
 * nobody can tell one from another. So a ring makes room for that of something that counts for more, and with it goes the
 * name. The point in its middle stays, because the thing is there.
 */

/**
 * The things of a picture, and how clear the ring of each one is. What is chosen counts for the most, then what a click has
 * picked, and then the others by their rank. What a thing lies in counts for as much as the thing itself, and comes before
 * it. So on the way in the ring of the one stands until there is room for that of the other.
 */
export function withClearRings(
  things: readonly ThingSeen[],
  extent: Extent,
  { chosen, picked }: Pick<View, 'chosen' | 'picked'>,
  parentOf: (thing: Id) => Id | undefined,
): readonly ThingSeen[] {
  const counts = new Map<Id, number>();
  const rings = things.flatMap((seen) => {
    const spot = seen.sign > 0 && drawnAt(extent, seen.at);
    if (!spot) return [];
    const { thing, rank } = seen;
    const own = thing === chosen ? Number.POSITIVE_INFINITY : thing === picked ? Number.MAX_VALUE : rank;
    let deep = 0;
    for (let at: Id | undefined = thing; at !== undefined; at = parentOf(at)) {
      counts.set(at, Math.max(counts.get(at) ?? own, own));
      deep += 1;
    }
    return [{ seen, spot, deep }];
  });
  const countOf = ({ seen }: (typeof rings)[number]) => counts.get(seen.thing) ?? 0;
  rings.sort((one, other) => {
    const [own, others] = [countOf(one), countOf(other)];
    // Several may count without end, and there is no difference between those.
    return own === others ? one.deep - other.deep : others - own;
  });
  const standing: { readonly spot: readonly [number, number]; readonly strength: number }[] = [];
  const clear = new Map<ThingSeen, number>();
  for (const { seen, spot } of rings) {
    // A ring has no room up to the middle of one more ring, and all of it where the two only touch.
    const room = standing.map((other) => {
      const apart = Math.hypot(spot[0] - other.spot[0], spot[1] - other.spot[1]) / SIGN;
      return 1 - other.strength * (1 - softly(Math.min(1, Math.max(0, apart - 1))));
    });
    const left = Math.min(1, ...room);
    standing.push({ spot, strength: seen.strength * seen.sign * left });
    if (left < 1) clear.set(seen, left);
  }
  if (clear.size === 0) return things;
  return things.map((seen) => {
    const left = clear.get(seen);
    return left === undefined ? seen : { ...seen, clear: left };
  });
}
