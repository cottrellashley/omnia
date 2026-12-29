import type { Point } from '../../contract/places.ts';
import {
  type Arrangement,
  type Crowd,
  type Lattice,
  MOST_COPIES,
  type Over,
  type Places,
  type Ring,
  type Row,
} from '../../contract/specimens.ts';
import { CannotCook } from '../cannot.ts';
import { chanceOf } from './chance.ts';
import {
  besideOf,
  dot,
  lengthOf,
  minus,
  NO_TURN,
  plus,
  type TurnOf,
  times,
  turnAbout,
  turnedBy,
  turnedPoint,
  turnFromUp,
} from './turns.ts';

/** Where one copy of a piece lies. */
export interface Copy {
  readonly at: Point;
  readonly turn: TurnOf;
  /** How large it is beside the piece itself. */
  readonly size: number;
}

/** Steps by which all the copies are laid out again and again, up to so far from the middle. The chip does that. */
export interface Repeat {
  readonly steps: readonly [Point, Point, Point];
  /** How often they repeat along each step, on either side of the middle. */
  readonly counts: readonly [number, number, number];
  readonly within: number;
}

export interface Laid {
  readonly copies: readonly Copy[];
  readonly repeat?: Repeat;
}

const ONE: Copy = { at: [0, 0, 0], turn: NO_TURN, size: 1 };

/** Lays out the copies of a piece. The first arrangement is the outermost one. */
export function laidOut(arrangements: readonly Arrangement[], called: string): Laid {
  const [first, ...more] = arrangements;
  if (!first) return { copies: [ONE] };
  const inner = laidOut(more, called);
  if (inner.repeat) {
    const said = `${called} repeats a frame or a crowd inside of another arrangement. What repeats without end comes first in the list of "copies".`;
    throw new CannotCook(said);
  }
  const { copies, repeat } = laid(first, called);
  if (copies.length * inner.copies.length > MOST_COPIES) {
    const said = `${called} has ${copies.length} times ${inner.copies.length} copies, and a specimen holds ${MOST_COPIES} at most. Lay out fewer.`;
    throw new CannotCook(said);
  }
  const all = copies.flatMap((outer) => inner.copies.map((copy) => together(outer, copy)));
  return { copies: all, ...(repeat && { repeat }) };
}

/** The same copies, with each one that repeats laid out by itself, as far as they go on. */
export function oneByOne({ copies, repeat }: Laid, called: string): readonly Copy[] {
  if (!repeat) return copies;
  const { steps, counts, within } = repeat;
  const [first, second, third] = steps.map((step, nth) => {
    const count = counts[nth] as number;
    return Array.from({ length: 2 * count + 1 }, (_, at) => times(step, at - count));
  }) as [Point[], Point[], Point[]];
  const shifts = first.flatMap((a) => second.flatMap((b) => third.map((c) => plus(plus(a, b), c))));
  const all = shifts
    .flatMap((shift) => copies.map((copy) => ({ ...copy, at: plus(copy.at, shift) })))
    .filter(({ at }) => lengthOf(at) <= within);
  if (all.length <= MOST_COPIES) return all;
  const said = `${called} has dots and goes on for ${all.length} copies, and a specimen holds ${MOST_COPIES} at most. Lay out fewer, or let "within" end closer to the middle.`;
  throw new CannotCook(said);
}

function together(outer: Copy, inner: Copy): Copy {
  return {
    at: plus(outer.at, turnedPoint(outer.turn, times(inner.at, outer.size))),
    turn: turnedBy(outer.turn, inner.turn),
    size: outer.size * inner.size,
  };
}

function laid(arrangement: Arrangement, called: string): Laid {
  if ('places' in arrangement) return { copies: atPlaces(arrangement) };
  if ('ring' in arrangement) return { copies: inRing(arrangement) };
  if ('row' in arrangement) return { copies: inRow(arrangement) };
  if ('over' in arrangement) return { copies: over(arrangement) };
  if ('lattice' in arrangement) return inLattice(arrangement);
  return inCrowd(arrangement, called);
}

function atPlaces({ places }: Places): Copy[] {
  return places.map(({ at, turned, size }) => {
    return { at, turn: turned ? turnAbout(turned.about, turned.by) : NO_TURN, size };
  });
}

function inRing({ ring: { count, radius } }: Ring): Copy[] {
  return Array.from({ length: count }, (_, nth) => {
    const turn = turnAbout([0, 0, 1], (360 * nth) / count);
    return { at: turnedPoint(turn, [radius, 0, 0]), turn, size: 1 };
  });
}

function inRow({ row: { count, step, turn } }: Row): Copy[] {
  const axis: Point = lengthOf(step) > 0 ? step : [0, 0, 1];
  return Array.from({ length: count }, (_, nth) => {
    return { at: times(step, nth), turn: turnAbout(axis, turn * nth), size: 1 };
  });
}

/**
 * Places spread evenly over a ball: each goes on from the last by the same angle round, and by the same step up. That
 * angle is a turn cut by the golden ratio, so no two come to lie over each other.
 */
function over({ over: { count, radius, long = radius } }: Over): Copy[] {
  const goldenAngle = 180 * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, nth) => {
    const up = 1 - (2 * nth + 1) / count;
    const level = Math.sqrt(1 - up * up);
    const [x, y] = turnedPoint(turnAbout([0, 0, 1], (goldenAngle * nth) % 360), [level, 0, 0]);
    // The way out of an egg leans away from the way to the place, as its sides do.
    const out: Point = [x / radius, y / radius, up / long];
    return { at: [x * radius, y * radius, up * long], turn: turnFromUp(out), size: 1 };
  });
}

function inLattice({ lattice: { steps, within } }: Lattice): Laid {
  return { copies: [ONE], repeat: { steps, counts: countsFor(steps, within), within } };
}

/** How often each step has to go on so that nothing within so far from the middle is left out. */
function countsFor(steps: readonly [Point, Point, Point], within: number): [number, number, number] {
  const [a, b, c] = steps;
  const count = (step: Point, one: Point, other: Point): number => {
    // The other two steps span a sheet. What counts is how far this one leads away from it.
    const [x, y, z] = [
      one[1] * other[2] - one[2] * other[1],
      one[2] * other[0] - one[0] * other[2],
      one[0] * other[1] - one[1] * other[0],
    ];
    const out: Point = [x, y, z];
    const away = Math.abs(dot(step, out)) / lengthOf(out);
    if (!(away > 0)) throw new CannotCook('Two steps of a lattice lie in one line, so it fills no space.');
    return Math.ceil(within / away);
  };
  return [count(a, b, c), count(b, c, a), count(c, a, b)];
}

/** How many places are tried for each copy, before the box counts as too small for so many. */
const TRIES = 60;
/** How often all the copies are pushed apart at most, and how much further than they need to be, so that this ends. */
const ROUNDS = 400;
const FURTHER = 1.002;

/**
 * Copies that lie anyhow. Each is set down where the most room is among a few places, and then all that lie too close
 * push each other apart until none does.
 */
function inCrowd({ crowd }: Crowd, called: string): Laid {
  const { count, box, apart, free = 0, within, turned, seed } = crowd;
  const chance = chanceOf(seed);
  const room = roomOf(box, within !== undefined, apart);
  const places: Point[] = [];
  for (let nth = 0; nth < count; nth += 1) {
    let best: Point | undefined;
    let most = -1;
    for (let tried = 0; tried < TRIES && most < 1.5 * apart; tried += 1) {
      const place: Point = [
        box[0] * chance.between(-0.5, 0.5),
        box[1] * chance.between(-0.5, 0.5),
        box[2] * chance.between(-0.5, 0.5),
      ];
      const away = Math.min(
        room.nearest(place, places),
        lengthOf(place) < free ? 0 : Number.POSITIVE_INFINITY,
      );
      if (away > most) [best, most] = [place, away];
    }
    room.add(best as Point, places.length);
    places.push(best as Point);
  }
  // In a box that is narrower than that, each copy would come too close to itself in the box beside it.
  const isTooNarrow = within !== undefined && box.some((side) => side < apart);
  if (isTooNarrow || !pushedApart(places, crowd, within !== undefined)) {
    const said = `${called} is a crowd of ${count} copies that lie ${apart} m apart, and its box has no room for so many. Give a larger "box", a smaller "apart", or fewer.`;
    throw new CannotCook(said);
  }
  const copies = places.map((at) => ({ at, turn: turned ? chance.turn() : NO_TURN, size: 1 }));
  if (within === undefined) return { copies };
  const steps = [
    [box[0], 0, 0],
    [0, box[1], 0],
    [0, 0, box[2]],
  ] as const;
  const counts = box.map((side) => Math.max(0, Math.ceil(within / side - 0.5))) as [number, number, number];
  return { copies, repeat: { steps, counts, within } };
}

/** The places in a box, kept by cells, so that only what lies near is looked at. */
function roomOf(box: Point, repeats: boolean, cell: number) {
  const across = box.map((side) => Math.max(1, Math.min(24, Math.floor(side / cell)))) as [
    number,
    number,
    number,
  ];
  const cells = new Map<number, number[]>();
  const cellOf = (place: Point): [number, number, number] => {
    return place.map((at, axis) => {
      const many = across[axis] as number;
      const within = Math.floor((at / (box[axis] as number) + 0.5) * many);
      return Math.max(0, Math.min(many - 1, within));
    }) as [number, number, number];
  };
  const keyOf = ([x, y, z]: readonly [number, number, number]) => (x * across[1] + y) * across[2] + z;
  return {
    add(place: Point, nth: number) {
      const key = keyOf(cellOf(place));
      cells.set(key, [...(cells.get(key) ?? []), nth]);
    },
    /** How far the nearest of the places lies, as far as it is in a cell beside this one. */
    nearest(place: Point, places: readonly Point[]): number {
      let least = Number.POSITIVE_INFINITY;
      for (const nth of this.near(place)) {
        least = Math.min(least, lengthOf(shortest(minus(places[nth] as Point, place), box, repeats)));
      }
      return least;
    },
    *near(place: Point): Generator<number> {
      const [x, y, z] = cellOf(place);
      const seen = new Set<number>();
      for (const i of [x - 1, x, x + 1]) {
        for (const j of [y - 1, y, y + 1]) {
          for (const k of [z - 1, z, z + 1]) {
            const key = keyOf([wrapped(i, across[0]), wrapped(j, across[1]), wrapped(k, across[2])]);
            if (seen.has(key)) continue;
            seen.add(key);
            yield* cells.get(key) ?? [];
          }
        }
      }
    },
  };
}

function wrapped(cell: number, across: number): number {
  return (cell + across) % across;
}

/** The shortest way between two places, where the box may stand beside itself on every side. */
function shortest(way: Point, box: Point, repeats: boolean): Point {
  if (!repeats) return way;
  return way.map((part, axis) => {
    const side = box[axis] as number;
    return part - side * Math.round(part / side);
  }) as unknown as Point;
}

/** Pushes apart all that lie too close, and says whether that came to an end. */
function pushedApart(places: Point[], { box, apart, free = 0 }: Crowd['crowd'], repeats: boolean): boolean {
  for (let round = 0; round < ROUNDS; round += 1) {
    const room = roomOf(box, repeats, apart);
    for (const [nth, place] of places.entries()) room.add(place, nth);
    let pushed = 0;
    for (let nth = 0; nth < places.length; nth += 1) {
      for (const other of room.near(places[nth] as Point)) {
        if (other <= nth) continue;
        const between = shortest(minus(places[other] as Point, places[nth] as Point), box, repeats);
        const away = lengthOf(between);
        if (away >= apart) continue;
        pushed += 1;
        const way = away > 0 ? times(between, 1 / away) : besideOf([nth + 1, other, 1]);
        const push = times(way, 0.5 * (FURTHER * apart - away));
        places[nth] = plus(places[nth] as Point, times(push, -1));
        places[other] = plus(places[other] as Point, push);
      }
      const place = places[nth] as Point;
      const out = lengthOf(place);
      if (out < free) {
        pushed += 1;
        places[nth] = out > 0 ? times(place, (1.001 * free) / out) : [1.001 * free, 0, 0];
      }
      places[nth] = keptIn(places[nth] as Point, box, repeats);
    }
    if (pushed === 0) return true;
  }
  return false;
}

/** The same place in the box: gone round to the other side where that repeats, and otherwise held back at its side. */
function keptIn(place: Point, box: Point, repeats: boolean): Point {
  if (repeats) return shortest(place, box, repeats);
  return place.map((at, axis) => {
    const half = (box[axis] as number) / 2;
    return Math.max(-half, Math.min(half, at));
  }) as unknown as Point;
}
