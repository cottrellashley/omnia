import { ACROSS_HEIGHTS, heightNear, ROUND_IT, SQUARES } from '../../contract/heights.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { Box } from '../plan/eye.ts';
import type { HeightsHeld } from '../plan/known.ts';
import { cornersOfTile, type Sight } from './tiles.ts';

/*
 * How much of a piece of ground a picture shows, told as a box on level ground that is as high as the middle of the picture.
 * Whatever covers the ground is drawn beforehand as if it lay there. High ground is seen further up than its place on that
 * level ground, so the box may lie beside the picture. It may be a little too large, and is never too small.
 */

/** A tile is looked at in so many parts each way. So a slope that runs through all of it counts for little. */
const PARTS = 4;

/**
 * Between their corners the squares of a page go over smoothly, by the heights of 16 corners round them. So a place may lie
 * higher than all of those, or lower, by this share of what lies between the highest and the lowest of them.
 */
export const CURVES_OVER = 9 / 32;

/** Within a square a curve leaves the straight way between two corners by no more than this share of how much it bends. */
const BENDS_IN_A_SQUARE = 1 / 8 + 1 / 16;

/** In a part of a square it does so by no more than this share, times the square of how wide that part is. */
const BENDS_IN_A_PART = (3 * (1 + 2 * (1 / 8))) / 8;

/** The heights of the parts of a tile, by the page that they stand on. One picture after the other asks for the same. */
const KNOWN = new WeakMap<HeightsHeld, Map<string, Float64Array>>();

/**
 * How high each part of a tile lies at least and at most, in metres over the ball: two numbers for each, row by row from the
 * bottom. The page with its heights may be that of a coarser tile that lies over it.
 */
export function partsUnder(heights: HeightsHeld, over: Tile, tile: Tile): Float64Array {
  const known = KNOWN.get(heights) ?? new Map<string, Float64Array>();
  KNOWN.set(heights, known);
  const word = `${tile.level} ${tile.x} ${tile.y}`;
  const parts = known.get(word) ?? readParts(heights, over, tile);
  known.set(word, parts);
  return parts;
}

function readParts(heights: HeightsHeld, over: Tile, tile: Tile): Float64Array {
  const share = 2 ** (over.level - tile.level);
  const wide = (SQUARES * share) / PARTS;
  const [left, bottom] = [tile.x * share - over.x, tile.y * share - over.y].map((from) => from * SQUARES);
  const parts = new Float64Array(2 * PARTS * PARTS);
  for (let row = 0; row < PARTS; row += 1) {
    for (let column = 0; column < PARTS; column += 1) {
      const from = [(left as number) + column * wide, (bottom as number) + row * wide] as const;
      parts.set(betweenIn(heights, from, wide), 2 * (row * PARTS + column));
    }
  }
  return parts;
}

/**
 * How high a part of a page lies at least and at most, in metres. It begins at a place, and is so many squares wide.
 *
 * Between its corners the ground follows a curve. How far that leaves the straight way from corner to corner depends on how
 * much the heights bend there: on what a corner lies over the middle of its two neighbours, or under it.
 */
function betweenIn(
  { header, numbers }: HeightsHeld,
  [left, bottom]: readonly [number, number],
  wide: number,
): readonly [low: number, high: number] {
  // A part of a square asks for the four corners round it, and any other for its own.
  const [first, last] = [Math.floor(left), Math.ceil(left + wide)];
  const [lowest, highest] = [Math.floor(bottom), Math.ceil(bottom + wide)];
  let [least, most, across, over] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, 0];
  // The heights one row further out bend the ground too.
  for (let up = lowest - 1; up <= highest + 1; up += 1) {
    // The rows run from the top down.
    const row = (SQUARES + ROUND_IT - up) * ACROSS_HEIGHTS + ROUND_IT;
    const isOwnRow = up >= lowest && up <= highest;
    for (let at = first - 1; at <= last + 1; at += 1) {
      const place = row + at;
      const number = numbers[place] as number;
      const isOwnColumn = at >= first && at <= last;
      if (isOwnRow && isOwnColumn) {
        if (number < least) least = number;
        if (number > most) most = number;
      }
      if (isOwnColumn) {
        const bends = Math.abs((numbers[place - 1] as number) - 2 * number + (numbers[place + 1] as number));
        if (bends > across) across = bends;
      }
      if (isOwnRow) {
        const [under, above] = [numbers[place + ACROSS_HEIGHTS], numbers[place - ACROSS_HEIGHTS]];
        const bends = Math.abs((under as number) - 2 * number + (above as number));
        if (bends > over) over = bends;
      }
    }
  }
  if (wide < 1) {
    const corners = [left, left + wide].flatMap((x) => {
      return [bottom, bottom + wide].map((y) => heightNear({ ...header, numbers }, x / SQUARES, y / SQUARES));
    });
    const more = BENDS_IN_A_PART * wide * wide * (across + over) * header.step;
    return [Math.min(...corners) - more, Math.max(...corners) + more];
  }
  const more = BENDS_IN_A_SQUARE * (across + over);
  return [(header.lowest + least - more) * header.step, (header.lowest + most + more) * header.step];
}

/** What a picture shows of a tile. */
export interface ShownOfTile {
  /** Where that lies on level ground, in widths from the middle of the picture. */
  readonly box: Box;
  /**
   * The squares of the net of the tile that lie there, as a box in squares from its left and its bottom. Where the box holds
   * places beside the tile alone, there are none.
   */
  readonly squares?: Box;
}

/** What a picture shows of a tile. Of one that lies wholly beside the picture it shows nothing. */
export function shownOf(sight: Sight, tile: Tile, highAt: HighAt): ShownOfTile | undefined {
  const corners = cornersOn(sight, tile);
  const box: [number, number, number, number] = [...NOTHING];
  eachShown(sight, corners, highAt, (own) => {
    for (const axis of [0, 1] as const) {
      box[axis] = Math.min(box[axis], own[axis]);
      box[axis + 2] = Math.max(box[axis + 2] as number, own[axis + 2] as number);
    }
  });
  if (box[0] > box[2]) return undefined;
  const squares = tile.level < STRAIGHT_FROM ? ALL : squaresIn(corners, box);
  return { box, ...(squares && { squares }) };
}

/** From this level on, a side of a tile leaves the straight way from corner to corner by less than half a square of its net. */
const STRAIGHT_FROM = 6;
const ALL: Box = [0, 0, SQUARES, SQUARES];

/**
 * The squares of a net that lie in a box on level ground. One more comes along on every side, because only the corners of a
 * square lie on the ground, and what is between them does so nearly.
 */
function squaresIn([one, two, three]: Corners, [left, bottom, right, top]: Box): Box | undefined {
  // The two sides of the tile that begin at its first corner. So much of the one and so much of the other lead to any place.
  const [across, acrossUp] = [two[0] - one[0], two[1] - one[1]];
  const [aside, up] = [three[0] - one[0], three[1] - one[1]];
  const squares = SQUARES / (across * up - acrossUp * aside);
  if (!Number.isFinite(squares)) return ALL;
  const [x, y] = [(left + right) / 2 - one[0], (bottom + top) / 2 - one[1]];
  const [halfWide, halfHigh] = [(right - left) / 2, (top - bottom) / 2];
  const [column, row] = [(x * up - y * aside) * squares, (y * across - x * acrossUp) * squares];
  const columns = (halfWide * Math.abs(up) + halfHigh * Math.abs(aside)) * Math.abs(squares) + 1;
  const rows = (halfWide * Math.abs(acrossUp) + halfHigh * Math.abs(across)) * Math.abs(squares) + 1;
  const [first, last] = [
    Math.max(0, Math.floor(column - columns)),
    Math.min(SQUARES, Math.ceil(column + columns)),
  ];
  const [lowest, highest] = [Math.max(0, Math.floor(row - rows)), Math.min(SQUARES, Math.ceil(row + rows))];
  return first < last && lowest < highest ? [first, lowest, last, highest] : undefined;
}

/** How far from the middle of the ball the lowest and the highest place lies that a picture may show of a tile. */
export function reachesShown(
  sight: Sight,
  tile: Tile,
  highAt: HighAt,
): readonly [low: number, high: number] | undefined {
  let [least, most] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  eachShown(sight, cornersOn(sight, tile), highAt, (_, part) => {
    const [low, high] = highAt(part);
    [least, most] = [Math.min(least, low), Math.max(most, high)];
  });
  return least <= most ? [least, most] : undefined;
}

/** How far a part of a tile lies from the middle of the ball at least and at most. */
type HighAt = (part: number) => readonly [low: number, high: number];

/** Where the corners of a tile lie in a picture: the two at the bottom from the left, and then those at the top. */
type Corners = ReturnType<typeof cornersOfTile>;

/** The same on ground that is as high as the middle of the picture. */
function cornersOn({ axes, at }: Sight, tile: Tile): Corners {
  return cornersOfTile({ axes, at, radius: Math.hypot(...at) }, tile);
}

/** Goes through the parts of a tile with these corners that a picture may show, with what it shows of each. */
function eachShown(
  { at, halves }: Pick<Sight, 'at' | 'halves'>,
  corners: Corners,
  highAt: HighAt,
  see: (own: readonly [number, number, number, number], part: number) => void,
): void {
  const radius = Math.hypot(...at);
  for (let part = 0; part < PARTS * PARTS; part += 1) {
    const [column, row] = [part % PARTS, Math.floor(part / PARTS)];
    const [low, high] = highAt(part);
    const own: [number, number, number, number] = [...NOTHING];
    for (const axis of [0, 1] as const) {
      // Such a tile is so small beside its ball that its sides are straight.
      const along = (across: number, up: number): number => {
        const [one, two, three, four] = corners;
        const [below, above] = [mix(one[axis], two[axis], across), mix(three[axis], four[axis], across)];
        return mix(below, above, up);
      };
      const ends = [
        along(column / PARTS, row / PARTS),
        along((column + 1) / PARTS, row / PARTS),
        along(column / PARTS, (row + 1) / PARTS),
        along((column + 1) / PARTS, (row + 1) / PARTS),
      ] as const;
      // The way straight up leans by so much in the middle of the picture, and by a little more or less at its edges.
      const [leans, round] = [-at[axis] / radius, halves[axis] / radius];
      const [one, other] = [(low - radius) * (leans - round), (low - radius) * (leans + round)];
      const [third, last] = [(high - radius) * (leans - round), (high - radius) * (leans + round)];
      own[axis] = Math.max(Math.min(...ends), -halves[axis] - Math.max(one, other, third, last));
      own[axis + 2] = Math.min(Math.max(...ends), halves[axis] - Math.min(one, other, third, last));
    }
    if (own[0] <= own[2] && own[1] <= own[3]) see(own, part);
  }
}

const NOTHING: Box = [
  Number.POSITIVE_INFINITY,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
];

function mix(one: number, other: number, share: number): number {
  return one + share * (other - one);
}
