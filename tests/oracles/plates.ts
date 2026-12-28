import { isDeepStrictEqual } from 'node:util';
import type { Id } from '../../contract/names.ts';
import type { Plate } from '../../contract/parts.ts';
import { type Carrier, NO_PLATE, type Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { layersOver } from './layers.ts';
import {
  divide,
  type Fraction,
  minus,
  multiply,
  ONE,
  onCircle,
  type Precise,
  plus,
  root,
  times,
} from './precise.ts';
import { inTurns, type Side, side, sideAlong, wayTo } from './sides.ts';
import { inOne } from './time.ts';
import { add, cross, scaled, subtract, type Vector } from './vectors.ts';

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
  if (isAsDrawn(lieOfPlate(plateIn(world, body, name), date))) return place;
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
  const [x, y, z, w] = lieOfPlate(plateIn(world, body, name), date);
  // What a turn does to a direction, by the rule of Rodrigues, told in the four numbers of that turn.
  const about: Vector = way === 'there' ? [x, y, z] : [-x, -y, -z];
  const aside = cross(about, direction);
  return add(direction, scaled(add(scaled(aside, w), cross(about, aside)), 2n * ONE));
}

/**
 * The plate that carries the ground at a place: that of the highest layer that moves, is always shown, and has an
 * outline there. Of two outlines in one layer the first counts. Where there is none, nothing carries the ground.
 */
export function plateUnder(world: World, body: Id, place: Side, date: ExactDate): string | undefined {
  const layers = layersOver(world, body, place, date);
  return layers.findLast(({ layer }) => layer.change === 'moves' && layer.shown === 'always')?.shape.plate;
}

/**
 * How a plate lies, as a turn that is told in four numbers: the way to its pole times the sine of half of its angle, and
 * the cosine of half of its angle. The same four with every sign changed tell of the same lie.
 */
type Lie = readonly [...Vector, Precise];

const AS_DRAWN: Lie = [0n, 0n, 0n, ONE];

function isAsDrawn([x, y, z]: Lie): boolean {
  return x === 0n && y === 0n && z === 0n;
}

/**
 * How a plate lies at a date. It rests before the first of its dates and after the last. Between two of them it turns at
 * one speed: about their pole where they share it, and otherwise the shortest way from the one lie to the other.
 */
function lieOfPlate({ turns }: Plate, date: ExactDate): Lie {
  const before = turns.findLast((turn) => inOne(turn.date.date) <= inOne(date));
  const after = turns.find((turn) => inOne(turn.date.date) > inOne(date));
  if (!before || !after) {
    const rests = before ?? after;
    return rests ? lieAfter(rests.pole, inTurns(rests.by)) : AS_DRAWN;
  }
  const start = inOne(before.date.date);
  const share = { over: inOne(date) - start, under: inOne(after.date.date) - start };
  const [from, to] = [inTurns(before.by), inTurns(after.by)];
  if (isDeepStrictEqual(before.pole, after.pole)) {
    return lieAfter(before.pole, plus(from, times(minus(to, from), share)));
  }
  return partOfTheWay(lieAfter(before.pole, from), lieAfter(after.pole, to), share);
}

function lieAfter(pole: Pair, turn: Fraction): Lie {
  if (turn.over === 0n) return AS_DRAWN;
  const { sine, cosine } = onCircle(times(turn, { over: 1n, under: 2n }));
  return [...scaled(wayTo(side(pole)), sine), cosine];
}

/**
 * A share of the shortest way from one lie to another. Halfway lies the sum of the two, brought back to its length, as
 * halfway between two places on a globe. Each further halving keeps the half in which the share lies.
 */
function partOfTheWay(from: Lie, to: Lie, share: Fraction): Lie {
  const alike = from.reduce((sum, number, at) => sum + multiply(number, to[at] as Precise), 0n);
  let [start, end] = [from, alike < 0n ? (to.map((number) => -number) as unknown as Lie) : to];
  let { over } = share;
  for (let halved = 0; halved < 120; halved += 1) {
    const sum = start.map((number, at) => number + (end[at] as Precise));
    const long = root(sum.reduce((all, number) => all + multiply(number, number), 0n));
    const middle = sum.map((number) => divide(number, long)) as unknown as Lie;
    over *= 2n;
    if (over < share.under) end = middle;
    else {
      start = middle;
      over -= share.under;
    }
  }
  return start;
}

function plateIn({ parts }: World, body: Id, name: string): Plate {
  const plates = parts.flatMap((part) => {
    return part.kind === 'map on a globe' && part.of === body ? part.plates : [];
  });
  const plate = plates.find((plate) => plate.name === name);
  if (!plate) throw new Error(`No map of "${body}" has a plate "${name}".`);
  return plate;
}
