import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { bodyUnder } from './ground.ts';
import { leftSince, pictureOf, seenAt } from './picture.ts';
import { middleOf } from './pin.ts';
import { gently } from './sides.ts';

/**
 * How much of a thing in space still shows where it is nearer to the eye than the middle of the picture, from 0 to 1. On
 * the way in to a thing, what stands in front of it goes clear. Beside the middle or behind it, a thing shows whole.
 * Decision note D-0081 gives the rule, and D-0024 says from where it counts.
 *
 * What the picture is about shows whole wherever it stands, and so does the body that this lies on. What a click has kept
 * does so for as much as still counts of that.
 */
export function shownInFront(world: World, view: View, thing: Id): number {
  const { chosen, kept, date, width } = view;
  const isMeant = (id: Id) => {
    const { about } = aboutAt(world, id, date);
    return thing === about || thing === bodyUnder(world, about);
  };
  if (isMeant(chosen)) return 1;
  const stays = kept && isMeant(kept.thing) ? leftSince(kept.since, width) : 0;
  const nearer = seenAt(pictureOf(world, view), width, middleOf(world, thing, date))[2];
  return Math.max(stays, 1 - gently(nearer <= 0 ? 0 : goneAt(nearer)));
}

/** How far something has gone that is so many widths in front. Each time that they double counts the same. */
function goneAt(widths: number): number {
  const { wholeTo, goneFrom } = limits.pictures.inFront;
  return Math.log2(widths / wholeTo) / Math.log2(goneFrom / wholeTo);
}
