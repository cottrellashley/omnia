import type { Id } from '../../contract/names.ts';
import type { Plate } from '../../contract/parts.ts';
import { type Carrier, NO_PLATE } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { layersOver } from './layers.ts';
import { type Fraction, minus, NOTHING, plus, times } from './precise.ts';
import { inTurns, type Side, side, sideAlong, wayTo } from './sides.ts';
import { inOne } from './time.ts';
import { subtract, turned, type Vector } from './vectors.ts';

/* What the plates of a body do to the places on its ground. */

/**
 * Where a place on the ground lies at a date. It is given as it lies when the plate that carries it has turned by 0. On
 * the way back it is given as it lies at the date.
 *
 * Right at a pole every longitude is the same place. There it says which way is up, for an eye that has gone along with the
 * plate. So a plate that has hardly turned gives back the pair that it was given.
 */
export function carried(
  world: World,
  body: Id,
  place: Side,
  name: Carrier | undefined,
  date: ExactDate,
  way: 'there' | 'back' = 'there',
): Side {
  if (name === undefined || name === NO_PLATE) return place;
  const turn = turnOfPlate(plateIn(world, body, name), date);
  if (turn.over === 0n) return place;
  const [longitude, { sine, cosine }] = place;
  // Up lies a quarter turn further on along the longitude, over the pole.
  const up: Side = [longitude, { sine: cosine, cosine: -sine }];
  const [to, top] = [place, up].map((side) => carriedAlong(world, body, wayTo(side), name, date, way)) as [
    Vector,
    Vector,
  ];
  return sideAlong(to, to[2] > 0n ? subtract([0n, 0n, 0n], top) : top);
}

/** The same for a direction from the middle of the body, along the axes of its ground. */
export function carriedAlong(
  world: World,
  body: Id,
  direction: Vector,
  name: Carrier | undefined,
  date: ExactDate,
  way: 'there' | 'back' = 'there',
): Vector {
  if (name === undefined || name === NO_PLATE) return direction;
  const plate = plateIn(world, body, name);
  const turn = turnOfPlate(plate, date);
  return turned(direction, wayTo(side(plate.pole)), way === 'there' ? turn : minus(NOTHING, turn));
}

/**
 * The plate that carries the ground at a place: that of the highest layer that moves, is always shown, and has an
 * outline there. Of two outlines in one layer the first counts. Where there is none, nothing carries the ground.
 */
export function plateUnder(world: World, body: Id, place: Side, date: ExactDate): string | undefined {
  const layers = layersOver(world, body, place, date);
  return layers.findLast(({ layer }) => layer.change === 'moves' && layer.shown === 'always')?.shape.plate;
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
