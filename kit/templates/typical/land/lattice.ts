import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { type Box, type Line, leftOf } from './lines.ts';

/*
 * Where villages may lie, and which land would belong to each.
 *
 * Over every face of the cube lies a net of squares, and in each of them one place for a village, somewhere round its
 * middle. The land that lies closer to it than to any other of these places is its own. Whether anybody lives there is asked
 * later. So its bounds, the lanes to its neighbours and its fields stay where they are, whoever comes and goes.
 *
 * All of it is told in metres along the two ways of a face, from its lower left corner.
 */

export interface Place {
  /** The seed of all that goes by chance there. */
  readonly seed: number;
  readonly at: Offset;
}

export interface Lattice {
  /** How wide its squares are, in metres. */
  readonly wide: number;
  /** The place in a square, by how many lie to the left of it and below it. Beyond the edge of the face there is none. */
  placeIn(column: number, row: number): Place | undefined;
  /** All places whose land may reach into a box. */
  near(box: Box): readonly Place[];
  /** The land of a place, with a lane to each neighbour. */
  landOf(place: Place): Land;
}

/** The land that belongs to a place. */
export interface Land {
  readonly place: Place;
  readonly bounds: Line;
  /** Where the lanes to its neighbours cross its bounds, in the order in which the bounds go round. */
  readonly lanes: readonly Lane[];
}

export interface Lane {
  readonly to: Place;
  readonly crosses: Offset;
}

/** How the places of a net lie. */
export interface Net {
  /** How long the side of the face is, in metres, and how many squares lie along it. */
  readonly side: number;
  readonly many: number;
  /** How far a place strays from the middle of its square: from 0, for none, to 1, for as far as any may. */
  readonly strays: number;
}

/** A place lies no further from the middle of its square than this, in squares. */
const MOST_ASIDE = 0.36;
/** The land of a place never reaches further from the square that it lies in, in squares. */
const REACHES = 1;
/** Neighbours are looked for in so many squares to each side. */
const LOOKS = 2;
/** A neighbour is worth a lane where the two share so much of a square's side. */
const SHARES = 0.32;

/** So many lands are kept for whoever asks again. */
const KEPT = 96;

/** The net of a face. */
export function latticeOn(seed: number, { side, many, strays: aside }: Net): Lattice {
  const wide = side / many;
  const met = new Map<number, Place>();
  const lands = new Map<number, Land>();

  function placeIn(column: number, row: number): Place | undefined {
    if (column < 0 || row < 0 || column >= many || row >= many) return undefined;
    const known = met.get(row * many + column);
    if (known) return known;
    const own = seedIn(seedIn(seed, column), row);
    const strays = (nth: number) => 0.5 + aside * MOST_ASIDE * (2 * thrown(own, nth) - 1);
    const place = { seed: own, at: [wide * (column + strays(0)), wide * (row + strays(1))] as const };
    if (met.size > 16 * KEPT) met.clear();
    met.set(row * many + column, place);
    return place;
  }

  function around([left, low, right, high]: Box, by: number): readonly Place[] {
    const [first, last] = [Math.floor(left / wide) - by, Math.floor(right / wide) + by];
    const [lowest, highest] = [Math.floor(low / wide) - by, Math.floor(high / wide) + by];
    const all: Place[] = [];
    for (let row = lowest; row <= highest; row += 1) {
      for (let column = first; column <= last; column += 1) {
        const place = placeIn(column, row);
        if (place) all.push(place);
      }
    }
    return all;
  }

  function landOf(place: Place): Land {
    const known = lands.get(place.seed);
    if (known) return known;
    const [x, y] = place.at;
    const others = around([x, y, x, y], LOOKS)
      .filter(({ seed }) => seed !== place.seed)
      .map((other) => ({ other, far: distance(other.at, place.at) }))
      .sort((one, two) => one.far - two.far);
    let bounds: Line = [
      [0, 0],
      [side, 0],
      [side, side],
      [0, side],
    ];
    for (const { other, far } of others) {
      if (far > 2 * furthest(bounds, place.at)) break;
      bounds = leftOf(bounds, half(place.at, other.at), wayAcross(place.at, other.at));
    }
    const lanes = others.flatMap(({ other, far }): Lane[] => {
      const crosses = crossing(bounds, place, other, far, SHARES * wide, aside);
      return crosses ? [{ to: other, crosses }] : [];
    });
    const [px, py] = place.at;
    const turned = ({ crosses: [cx, cy] }: Lane) => wayRound(cx - px, cy - py);
    const land = { place, bounds, lanes: lanes.sort((one, two) => turned(one) - turned(two)) };
    if (lands.size > KEPT) lands.clear();
    lands.set(place.seed, land);
    return land;
  }

  return { wide, placeIn, near: (box) => around(box, REACHES), landOf };
}

function distance([x, y]: Offset, [u, v]: Offset): number {
  return Math.sqrt((u - x) * (u - x) + (v - y) * (v - y));
}

function furthest(line: Line, from: Offset): number {
  return line.reduce((most, corner) => Math.max(most, distance(corner, from)), 0);
}

function half([x, y]: Offset, [u, v]: Offset): Offset {
  return [(x + u) / 2, (y + v) / 2];
}

/** The way of the line halfway between two places, with the first of them to its left. */
function wayAcross([x, y]: Offset, [u, v]: Offset): Offset {
  return [-(v - y), u - x];
}

/**
 * Where the lane between two neighbours crosses the line between their lands. It goes by the two of them together, so both
 * have the same place.
 */
function crossing(
  bounds: Line,
  place: Place,
  other: Place,
  far: number,
  least: number,
  aside: number,
): Offset | undefined {
  const [x, y] = half(place.at, other.at);
  const [ahead, up] = wayAcross(place.at, other.at).map((step) => step / far) as unknown as Offset;
  let [from, to] = [Infinity, -Infinity];
  for (const [cx, cy] of bounds) {
    const aside = Math.abs((cy - y) * ahead - (cx - x) * up);
    if (aside > ON_LINE) continue;
    const along = (cx - x) * ahead + (cy - y) * up;
    [from, to] = [Math.min(from, along), Math.max(to, along)];
  }
  if (to - from < least) return undefined;
  const both = seedIn(Math.min(place.seed, other.seed), Math.max(place.seed, other.seed));
  // Seen from the other place, the line goes the other way.
  const share = place.seed < other.seed ? thrown(both, 0) : 1 - thrown(both, 0);
  const along = from + (0.5 + 0.2 * aside * (2 * share - 1)) * (to - from);
  return [x + along * ahead, y + along * up];
}

/** So near to a line a corner lies that lies on it, in metres. */
const ON_LINE = 0.01;

/** A number that grows as a way turns leftward, from 0 up to 4. */
export function wayRound(x: number, y: number): number {
  const share = y / (Math.abs(x) + Math.abs(y) || 1);
  return x < 0 ? 2 - share : share < 0 ? 4 + share : share;
}
