import type { Id } from '../../contract/names.ts';
import type { Plate } from '../../contract/parts.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from './exists.ts';
import { isInside } from './outlines.ts';
import { type Fraction, minus, NOTHING, plus, times } from './precise.ts';
import { inDegrees, inTurns, type Side, side, sideAlong, wayTo } from './sides.ts';
import { inOne } from './time.ts';
import { turned, UPRIGHT } from './vectors.ts';

/* What the plates of a body do to the places on its ground. */

/**
 * Where a place on the ground lies at a date. It is given as it lies when the plate that carries it has turned by 0. On
 * the way back it is given as it lies at the date.
 */
export function carried(
  world: World,
  body: Id,
  place: Side,
  name: string | undefined,
  date: ExactDate,
  way: 'there' | 'back' = 'there',
): Side {
  if (name === undefined) return place;
  const plate = plateIn(world, body, name);
  const turn = turnOfPlate(plate, date);
  if (turn.over === 0n) return place;
  const by = way === 'there' ? turn : minus(NOTHING, turn);
  // At a pole every longitude is the same place, and 0 serves for all of them.
  return sideAlong(turned(wayTo(place), wayTo(side(plate.pole)), by), UPRIGHT[0]);
}

/**
 * The plate that carries the ground at a place: that of the highest layer that moves, is always shown, and has an
 * outline there. Of two outlines in one layer the first counts. Where there is none, nothing carries the ground.
 */
export function plateUnder(world: World, body: Id, place: Side, date: ExactDate): string | undefined {
  const layers = world.parts.flatMap((part) => {
    const isThere = part.of === body && (!part.life || isDuring(part.life, date));
    return isThere && part.kind === 'map on a globe' ? part.layers : [];
  });
  for (const { change, shown, keys } of layers.toReversed()) {
    if (change !== 'moves' || shown !== 'always') continue;
    const key = keys.findLast(({ date: from }) => !from || inOne(from.date) <= inOne(date));
    const shape = key?.shapes.find(({ outline, plate }) => {
      return isInside(outline, inDegrees(carried(world, body, place, plate, date, 'back')));
    });
    if (shape) return shape.plate;
  }
  return undefined;
}

/** How far a plate has turned at a date, in whole turns. Between two dates it turns at one speed, and elsewhere it rests. */
function turnOfPlate({ turns }: Plate, date: ExactDate): Fraction {
  const before = turns.findLast((turn) => inOne(turn.date.date) <= inOne(date));
  const after = turns.find((turn) => inOne(turn.date.date) > inOne(date));
  if (!before || !after) return inTurns((before ?? after)?.by ?? 0);
  const start = inOne(before.date.date);
  const share = { over: inOne(date) - start, under: inOne(after.date.date) - start };
  return plus(inTurns(before.by), times(minus(inTurns(after.by), inTurns(before.by)), share));
}

function plateIn({ parts }: World, body: Id, name: string): Plate {
  const plates = parts.flatMap((part) => {
    return part.kind === 'map on a globe' && part.of === body ? part.plates : [];
  });
  const plate = plates.find((plate) => plate.name === name);
  if (!plate) throw new Error(`No map of "${body}" has a plate "${name}".`);
  return plate;
}
