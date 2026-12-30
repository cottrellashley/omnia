import type { View } from '../../contract/view.ts';
import { fixedAlong } from './fixed.ts';
import { lookingAt } from './stand.ts';
import type { Way } from './tree.ts';
import {
  eachInto,
  eachOutOf,
  isPole,
  isSameAxes,
  lookingFrom,
  NO_WAY,
  rightOfTop,
  sideFrom,
  turnedLeft,
} from './vectors.ts';
import { leftOver } from './widths.ts';

/** The same wide picture when another thing on the way supplies its local axes.
 * Only the direction travels with it. The new centre has no part of the old click. */
export function acrossSky(way: Way, from: View, to: View): View {
  const fixed = fixedAlong(way);
  const i = way.findIndex(({ id }) => id === from.chosen);
  const j = way.findIndex(({ id }) => id === to.chosen);
  const root = fixed[0]?.axes;
  const before = fixed[i]?.axes;
  const after = fixed[j]?.axes;
  if (!root || !before || !after || isSameAxes(before, after)) return to;
  const eye = eachOutOf(before, lookingFrom(from.angles.stars));
  if (!isPole(sideFrom(eachInto(root, eye)))) {
    return { ...to, angles: { ...to.angles, stars: sideFrom(eachInto(after, eye)) } };
  }

  // At a pole of the whole there is no north in the picture. The longitude used to
  // carry its top. In tilted axes the ordinary pair may need a turn as well.
  const at = (index: number, width: number) =>
    lookingAt(way.slice(0, index + 1), fixed.slice(0, index + 1), eye[2], width);
  const own = isPole(from.angles.stars) ? eye : at(i, from.width);
  const source = from.away ? turnedLeft(own, leftOver(from.away, from.width).turn * from.away.turned) : own;
  const stars = sideFrom(eachInto(after, source));
  const turned = isPole(stars) ? 0 : (rightOfTop(at(j, to.width), source[1]) ?? 0);
  const { away: _, ...rest } = to;
  return {
    ...rest,
    angles: { ...rest.angles, stars },
    ...(turned !== 0 && { away: { since: to.width, by: NO_WAY, turned } }),
  };
}
