import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { pictureOf, seenAt } from './picture.ts';
import { middleOf, pinOf } from './pin.ts';
import { gently } from './sides.ts';

/**
 * How much of a body still shows where it stands between the eye and the pin of a view, from 0 to 1. On the way in to a
 * thing, what stands in front of it goes clear. Beside the pin or behind it, a body shows whole. Decision note D-0081
 * gives the rule.
 */
export function shownInFront(world: World, view: View, body: Id): number {
  const picture = pictureOf(world, view);
  const [there, pin] = [middleOf(world, body, view.date), pinOf(world, view)].map((place) => {
    return seenAt(picture, view.width, place)[2];
  }) as [number, number];
  const { wholeTo, goneFrom } = limits.pictures.inFront;
  const nearer = there - pin;
  return nearer <= wholeTo ? 1 : 1 - gently(Math.log2(nearer / wholeTo) / Math.log2(goneFrom / wholeTo));
}
