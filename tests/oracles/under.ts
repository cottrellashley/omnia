import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from './exists.ts';
import { placeOnGround } from './ground.ts';
import { sizeAt } from './growth.ts';
import { eyeOverPlace, middleIn, type Picture, pictureOf, seenAt } from './picture.ts';
import { middleOf } from './pin.ts';
import { toNumber } from './precise.ts';
import { gently } from './sides.ts';

/* Which places on the ground have the middle of a picture in them, and how far in. */

/** How a place on the ground lies to the middle of a picture. */
export interface Under {
  /**
   * How far in the place that middle lies: from 0 at its edge up to 1, and less than 0 outside of it. All that the place
   * lies in counts as well, so it is the least of them.
   */
  readonly far: number;
  /** How much shows of all that lies in the place, because the middle lies in it. */
  readonly shows: number;
}

/** A place that the middle misses by more than this has nothing in it either. It is what rounding could do. */
const HAIR = 1e-6;

/** The places on the ground of a body that have the middle of a picture in them, and those beside it that lie in them. */
export function placesUnder(
  world: World,
  view: View,
  body: Id,
  picture = pictureOf(world, view),
): ReadonlyMap<Id, Under> {
  const all = new Map<Id, Under>();
  const goInto = (round: Id, { far, shows }: Under) => {
    for (const { id, parent, life, reach } of world.things) {
      if (parent !== round || !placeOnGround(world, id) || !isDuring(life, view.date)) continue;
      const own = reach ? 1 - offFrom(world, view, body, id, picture) : -1;
      const under = { far: Math.min(far, own), shows: shows * gently(Math.min(1, Math.max(0, 4 * own))) };
      all.set(id, under);
      if (under.far > -HAIR) goInto(id, under);
    }
  };
  goInto(body, { far: 1, shows: 1 });
  return all;
}

/** How far the line of sight goes by a place, in sizes of it. The far side of the globe counts as out of reach. */
function offFrom(world: World, view: View, body: Id, id: Id, picture: Picture): number {
  const place = middleIn(world, view, id);
  if (eyeOverPlace(picture, place, middleOf(world, body, view.date)) <= 0) return 2;
  const [right, up] = seenAt(picture, place);
  return (Math.hypot(right, up) * picture.width) / toNumber(sizeAt(world, id, view.date));
}

/** A view at the end of a zoom in, with nothing left over of any click. */
export function goneIn({ release: { ruler } }: World, { away: _, kept: __, ...view }: View): View {
  return { ...view, width: ruler.smallest };
}
