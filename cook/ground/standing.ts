import type { Offset } from '../../contract/plane.ts';
import { axesOnGround, type Facing } from '../../contract/tilt.ts';
import { compareDates, type Stretch } from '../../contract/time/dates.ts';
import { piecesOf, type Ring } from '../../kit/templates/building/polygon.ts';
import type { Corner, Face, Solid } from '../../kit/templates/building/solid.ts';
import { inMetres, minus, type Sum } from './sheets.ts';

/*
 * What stands on a piece of ground, as something that hides what lies behind it.
 *
 * All that stands near the ground is seen along one way for ever. Along that way every place falls onto the flat sheet of
 * the ground: one that lies z metres high falls z metres further from the eye, at a tilt of 45 degrees. So two places that
 * fall together lie one behind the other in every picture, and what hides what is a question about flat pieces.
 */

/** Something built, where it stands, and when. Its faces and its bodies are told from its place. */
export interface Standing extends Stretch {
  /** A house still going up cannot be relied on to hide another one. */
  readonly changesHeight?: boolean;
  /** To the east and to the north of the middle of the ground, and how high the ground lies there. */
  readonly at: Corner;
  readonly faces: readonly Face[];
  readonly bodies: readonly Upright[];
  /** How far the rim round its flat roof stands over that roof, or 0. */
  readonly rim: number;
}

/** A body with upright sides: all that lies over its plan, from its foot up to the lowest of its tops. */
export interface Upright {
  /** Leftward, and turning nowhere inward. */
  readonly plan: Ring;
  /** How high it begins. With 0 it stands on the ground, and goes on into it. */
  readonly from: number;
  /** A flat roof is one top, and a gable is two that lean against each other. */
  readonly tops: readonly Top[];
}

/** A flat top: its height over the place of the building, and how much it rises for each metre to the east and to the north. */
export type Top = readonly [height: number, eastward: number, northward: number];

/**
 * A building as it stands on a ground, out of its solid and of the faces that were made from that. Its bodies are the
 * convex pieces of its plan. Over each lies its flat roof, or the lowest of the planes on which its slopes lie. What
 * stands on a roof is a face like any other, but it hides nothing.
 */
export function standingOf(
  { plan, from, height }: Pick<Solid, 'plan' | 'from' | 'height'>,
  faces: readonly Face[],
  at: Corner,
  there: Stretch,
  changesHeight = false,
): Standing {
  const slopes = new Map<string, Top>();
  let deck = height;
  for (const { sort, corners } of faces) {
    if (sort === 'deck') deck = Math.min(deck, (corners[0] as Corner)[2]);
    const top = sort === 'slope' ? topThrough(corners) : undefined;
    // Two pieces of one slope give the same plane, but for the last bits.
    if (top) slopes.set(top.map((number) => Math.round(number * 1e4)).join(), top);
  }
  const tops: readonly Top[] = slopes.size > 0 ? [...slopes.values()] : [[height, 0, 0]];
  const bodies = piecesOf(plan).map((plan): Upright => ({ plan, from, tops }));
  return { from: there.from, to: there.to, at, faces, bodies, rim: height - deck, changesHeight };
}

/** The plane on which a face lies that is no wall, from the largest triangle at its first corner. */
function topThrough([first, ...others]: readonly Corner[]): Top | undefined {
  let best: { readonly twice: number; readonly top: Top } | undefined;
  if (!first) return undefined;
  for (const [at, b] of others.slice(1).entries()) {
    const [a, [x, y, up]] = [others[at] as Corner, first];
    const [aX, aY, aUp] = [a[0] - x, a[1] - y, a[2] - up];
    const [bX, bY, bUp] = [b[0] - x, b[1] - y, b[2] - up];
    const twice = aX * bY - bX * aY;
    if (twice <= (best?.twice ?? 1e-6)) continue;
    const [eastward, northward] = [(aUp * bY - bUp * aY) / twice, (bUp * aX - aUp * bX) / twice];
    best = { twice, top: [up - eastward * x - northward * y, eastward, northward] };
  }
  return best?.top;
}

/** The ways on the sheet as the picture has them: to the right, and ahead, which is away from the eye. */
export interface Sight {
  readonly right: Offset;
  readonly ahead: Offset;
  /** How many metres further ahead a place falls for each metre that it lies higher. */
  readonly slope: number;
}

export function sightOf(facing: Facing): Sight {
  const { right, up, toward } = axesOnGround(facing);
  const over = toward[2];
  return { right: [right[0], right[1]], ahead: [up[0] / over, up[1] / over], slope: up[2] / over };
}

/** Where a place falls on the sheet, to the right and ahead. */
export function fallOf({ right, ahead, slope }: Sight, [east, north, up]: Corner): Offset {
  return [east * right[0] + north * right[1], east * ahead[0] + north * ahead[1] + slope * up];
}

/**
 * A body as whoever looks along the one way meets it. The line of sight through a place of the sheet comes from below and
 * goes up to the eye, and is told by its height. So it is in the body between two heights, which are sums over the place.
 */
export interface Hider {
  /** Whose body it is: a place in the list of all that stands. */
  readonly of: number;
  /** The line of sight meets the body only where each of these is 0 or more. */
  readonly meets: readonly Sum[];
  /** It leaves the body at the least of these heights. */
  readonly leaves: readonly Sum[];
  /** Nothing of the body lies higher. */
  readonly highest: number;
  /** How far it reaches on the sheet. */
  readonly box: Reach;
}

/** From left to right, and from the nearest to the furthest. */
export type Reach = readonly [left: number, right: number, near: number, far: number];

/** How far under its ground a body goes on that stands on it. So it hides the foot of what stands further down a slope. */
export const INTO_THE_GROUND = 20;

/** `rim` is taken off its tops where it is asked what the body hides of the building that it is part of. */
export function hiderOf(sight: Sight, { at }: Standing, of: number, body: Upright, rim = 0): Hider {
  const foot = at[2] + (body.from > 0 ? body.from : 0 - INTO_THE_GROUND);
  const [enters, leaves]: [Sum[], Sum[]] = [[[0, 0, foot]], []];
  const beside: Sum[] = [];
  const [onWalls, corners] = [{ enters: 0, leaves: 0 }, body.plan.map(([e, n]) => flat(sight, at, e, n))];
  for (const [place, [toRight, toAhead]] of corners.entries()) {
    const [fromRight, fromAhead] = corners.at(place - 1) as Offset;
    // More than 0 inside. A line of sight goes nearer to the eye by `slope` for each metre that it rises.
    const [right, ahead] = [fromAhead - toAhead, toRight - fromRight];
    const inside: Sum = [right, ahead, 0 - right * fromRight - ahead * fromAhead];
    const change = ahead * sight.slope;
    if (Math.abs(change) < 1e-9) beside.push(inMetres(inside));
    else {
      const height: Sum = [inside[0] / change, inside[1] / change, inside[2] / change];
      if (change > 0) leaves.push(height);
      else enters.push(height);
    }
  }
  [onWalls.enters, onWalls.leaves] = [enters.length, leaves.length];
  for (const [height, eastward, northward] of body.tops) {
    const [toRight, toAhead] = [
      eastward * sight.right[0] + northward * sight.right[1],
      eastward * sight.ahead[0] + northward * sight.ahead[1],
    ];
    const there = at[2] + height - rim - (eastward * at[0] + northward * at[1]);
    const change = 1 + toAhead * sight.slope;
    if (Math.abs(change) < 1e-9) beside.push([toRight, toAhead, there]);
    else (change > 0 ? leaves : enters).push([toRight / change, toAhead / change, there / change]);
  }
  const [left, right] = [least(corners, 0), most(corners, 0)];
  const meets = [...beside, [1, 0, 0 - left] as const, [-1, 0, right] as const];
  for (const [i, enter] of enters.entries()) {
    for (const [l, leave] of leaves.entries()) {
      // Between two walls, that the line goes over the plan at all says the same.
      if (i > 0 && i < onWalls.enters && l < onWalls.leaves) continue;
      meets.push(inMetres(minus(leave, enter)));
    }
  }
  const highest = Math.max(...body.plan.map((corner) => at[2] - rim + lowestOf(body.tops, corner)), foot);
  const top = highestOf(body, at[2] - rim, highest);
  const [near, far] = [least(corners, 1) + sight.slope * foot, most(corners, 1) + sight.slope * top];
  return { of, meets, leaves, highest: top, box: [left, right, near, far] };
}

function flat({ right, ahead }: Sight, at: Corner, eastward: number, northward: number): Offset {
  const [east, north] = [at[0] + eastward, at[1] + northward];
  return [east * right[0] + north * right[1], east * ahead[0] + north * ahead[1]];
}

function lowestOf(tops: readonly Top[], [east, north]: Offset): number {
  return Math.min(
    ...tops.map(([height, eastward, northward]) => height + eastward * east + northward * north),
  );
}

/** A height that nothing of a body reaches over. Where its tops lean against each other, that is where the least steep ends. */
function highestOf({ plan, tops }: Upright, ground: number, atCorners: number): number {
  if (tops.length < 2) return atCorners;
  const highest = tops.map(([height, eastward, northward]) => {
    return Math.max(...plan.map(([east, north]) => height + eastward * east + northward * north));
  });
  return ground + Math.min(...highest);
}

function least(places: readonly Offset[], axis: 0 | 1): number {
  return places.reduce((least, place) => Math.min(least, place[axis]), Number.POSITIVE_INFINITY);
}

function most(places: readonly Offset[], axis: 0 | 1): number {
  return places.reduce((most, place) => Math.max(most, place[axis]), Number.NEGATIVE_INFINITY);
}

/** Whether something was there for as long as something else. Only then may it hide the other, or keep the sky from it. */
export function outlasts(one: Stretch, other: Stretch): boolean {
  return compareDates(one.from, other.from) <= 0 && compareDates(other.to, one.to) <= 0;
}

/** How far a building reaches over the ground: from west to east, and from south to north. */
export function placeOf({ at, bodies }: Standing): Reach {
  const box: [number, number, number, number] = [at[0], at[0], at[1], at[1]];
  for (const { plan } of bodies) {
    for (const [east, north] of plan) {
      box[0] = Math.min(box[0], at[0] + east);
      box[1] = Math.max(box[1], at[0] + east);
      box[2] = Math.min(box[2], at[1] + north);
      box[3] = Math.max(box[3], at[1] + north);
    }
  }
  return box;
}

/** Finds what reaches into a piece of the sheet. It answers in the order in which it was given everything. */
export interface Finder {
  near(reach: Reach): readonly number[];
}

/** Lays a grid over the sheet, and writes into each square of it what reaches there. */
export function finderOf(boxes: readonly Reach[], cell: number): Finder {
  const [left, near] = [
    boxes.reduce((least, box) => Math.min(least, box[0]), 0),
    boxes.reduce((least, box) => Math.min(least, box[2]), 0),
  ];
  const [right, far] = [
    boxes.reduce((most, box) => Math.max(most, box[1]), 0),
    boxes.reduce((most, box) => Math.max(most, box[3]), 0),
  ];
  const across = Math.floor((right - left) / cell) + 1;
  const down = Math.floor((far - near) / cell) + 1;
  const span = (from: number, to: number, start: number, count: number) => {
    const inside = (at: number) => Math.min(count - 1, Math.max(0, Math.floor((at - start) / cell)));
    return [inside(from), inside(to)] as const;
  };
  const eachSquare = (box: Reach, work: (square: number) => void) => {
    const [firstColumn, lastColumn] = span(box[0], box[1], left, across);
    const [firstRow, lastRow] = span(box[2], box[3], near, down);
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) work(row * across + column);
    }
  };
  const starts = new Uint32Array(across * down + 1);
  for (const box of boxes)
    eachSquare(box, (square) => (starts[square + 1] = (starts[square + 1] as number) + 1));
  for (let square = 0; square < across * down; square += 1) {
    starts[square + 1] = (starts[square + 1] as number) + (starts[square] as number);
  }
  const filled = starts.slice(0, -1);
  const held = new Uint32Array(starts[across * down] as number);
  for (const [at, box] of boxes.entries()) {
    eachSquare(box, (square) => {
      held[filled[square] as number] = at;
      filled[square] = (filled[square] as number) + 1;
    });
  }
  const seenIn = new Uint32Array(boxes.length);
  let round = 0;
  return {
    near(reach) {
      round += 1;
      const found: number[] = [];
      eachSquare(reach, (square) => {
        for (let place = starts[square] as number; place < (starts[square + 1] as number); place += 1) {
          const at = held[place] as number;
          if (seenIn[at] === round) continue;
          seenIn[at] = round;
          const box = boxes[at] as Reach;
          if (box[0] <= reach[1] && box[1] >= reach[0] && box[2] <= reach[3] && box[3] >= reach[2])
            found.push(at);
        }
      });
      return found.sort((a, b) => a - b);
    },
  };
}
