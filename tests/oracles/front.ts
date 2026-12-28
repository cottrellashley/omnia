import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { ballAt, bodyUnder } from './ground.ts';
import { gone, inFull, leftSince, type Picture, pictureOf, seenAt } from './picture.ts';
import { middleOf } from './pin.ts';
import { gently } from './sides.ts';
import type { Vector } from './vectors.ts';

/**
 * How much of a thing in space still shows where it is nearer to the eye than the middle of the picture, from 0 to 1.
 * Beside the middle or behind it, a thing shows whole. In perspective the one in front hides the other, as in nature, and
 * goes clear only where the eye would fly into it. As far as a picture is flat, whatever stands in front goes clear on the
 * way in. Decision notes D-0081 and D-0090 give the two rules, and D-0024 says from where they count.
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
  const picture = pictureOf(world, view);
  const place = middleOf(world, thing, date);
  const nearer = seenAt(picture, place)[2];
  const flat = inFull() > 0 ? 1 - picture.perspective / inFull() : 1;
  const shows = 1 - flat * gently(nearer <= 0 ? 0 : goneAt(nearer));
  const { radius } = ballAt(world, thing, date) ?? {};
  return Math.max(stays, shows * (radius === undefined ? 1 : 1 - inTheWay(picture, place, radius)));
}

/** How far something has gone that is so many widths in front. Each time that they double counts the same. */
function goneAt(widths: number): number {
  const { wholeTo, goneFrom } = limits.pictures.inFront;
  return Math.log2(widths / wholeTo) / Math.log2(goneFrom / wholeTo);
}

/**
 * How far a ball has gone clear because the eye would fly into it, from 0 to 1. Three things come together: the eye is
 * close to it, the way of the eye leads through it, and it lies before the middle of the picture. In a flat picture the eye
 * stands nowhere, so nothing is in its way.
 */
function inTheWay(picture: Picture, place: Vector, radius: number): number {
  const { perspective, width } = picture;
  if (perspective === 0) return 0;
  const { wholeFromRadii, goneAtRadii, inFullWithinRadii, notFromRadii, beforeRadii } =
    limits.pictures.inTheWay;
  const [right, up, toward] = seenAt(picture, place).map((widths) => (widths * width) / radius) as [
    number,
    number,
    number,
  ];
  // The eye stands on the line of sight. All of this is in radii of the ball.
  const aside = Math.hypot(right, up);
  const far = Math.hypot(aside, width / (perspective * radius) - toward);
  const isClose = gone(far, wholeFromRadii, goneAtRadii);
  const isOnTheWay = gently((notFromRadii - aside) / (notFromRadii - inFullWithinRadii));
  const isBefore = gently(toward / beforeRadii);
  return isClose * isOnTheWay * isBefore;
}
