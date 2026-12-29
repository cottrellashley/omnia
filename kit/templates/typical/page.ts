import {
  ACROSS_HEIGHTS,
  apartAt,
  type HeightsOfTile,
  NUMBERS_IN_HEIGHTS,
  ROUND_IT,
  SQUARES,
  stepUp,
} from '../../../contract/heights.ts';
import {
  asColumns,
  FACES_A_PAGE,
  SHAPES_A_PAGE,
  STAYS_A_PAGE,
  STEPS_A_METRE,
  type Stay,
  type Stays,
  staysIn,
  stepOfSize,
} from '../../../contract/lives.ts';
import type { GroundToMake as GroundAsked } from '../../../contract/made.ts';
import { type StaysHeader, VERSION } from '../../../contract/pages.ts';
import type { Offset } from '../../../contract/plane.ts';
import { directionIn, type Tile } from '../../../contract/tiles.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';
import { numberOfGround } from '../../looks/grounds.ts';
import { bytesOfCover, MOST_DOUBLED, ownOfCover, partsOfCover, rounded, stepOf } from '../cover/packed.ts';
import { type CoverThere, cornersAcross, coversThere, type NetOfTile, onTile } from './covers.ts';
import { crowdsIn } from './crowds.ts';
import { areaOf, type Outline, outlinesIn } from './outlines.ts';
import { placedIn, type StayMade } from './placed.ts';
import { SQUARES_OF_NET, sizeOfCovers, widthOf } from './sets.ts';
import { placeIn } from './surfaces.ts';
import { type GroundThere, type GroundToMake, groundThere } from './there.ts';

/*
 * The pages of a ground that nobody has described: its heights, what covers it, and what stands on it.
 *
 * They have the form of the pages that the cook writes, so whoever draws them cannot tell them apart. All of a page follows
 * from the rules, from what is there, and from its tile. So what two tiles share they tell alike, and what a machine makes
 * today it makes tomorrow, and so does any other.
 */

/** The heights of a tile, as `contract/heights.ts` has them. */
export function heightsMade(ground: GroundToMake, tile: Tile): HeightsOfTile {
  const { radius } = ground;
  const step = stepUp(radius, tile.level);
  const there = groundThere(ground, apartAt(radius, tile.level));
  const steps = new Int32Array(NUMBERS_IN_HEIGHTS);
  let lowest = Number.POSITIVE_INFINITY;
  for (let at = 0; at < NUMBERS_IN_HEIGHTS; at += 1) {
    // The rows run from the top down.
    const [column, row] = [at % ACROSS_HEIGHTS, ACROSS_HEIGHTS - 1 - Math.floor(at / ACROSS_HEIGHTS)];
    there.goTo(placeIn(tile, (column - ROUND_IT) / SQUARES, (row - ROUND_IT) / SQUARES));
    const count = Math.round(there.height() / step);
    steps[at] = count;
    lowest = Math.min(lowest, count);
  }
  return { step, lowest: lowest + 0, numbers: Uint16Array.from(steps, (count) => count - lowest) };
}

/** What a page of stays is made for, beside its ground. */
export interface StaysToMake extends Pick<GroundAsked, 'of' | 'plate' | 'tile'> {
  readonly holds: 'covers' | 'crowds';
  /** All of it is there from this date on, for as long as anybody asks for the page. */
  readonly from: ExactDate;
}

export interface StaysMade {
  readonly header: StaysHeader;
  readonly stays: Stays;
}

/** What covers the ground under a tile, or what stands on it. */
export function staysMade(ground: GroundToMake, { holds, of, plate, tile, from }: StaysToMake): StaysMade {
  const made: StayMade[] = [];
  let [faces, bytes] = [0, 0];
  for (const stay of holds === 'covers' ? coversIn(ground, tile) : crowdsOf(ground, tile)) {
    if (made.length >= STAYS_A_PAGE) break;
    if (faces + stay.faces > FACES_A_PAGE || bytes + stay.shape.length > SHAPES_A_PAGE) continue;
    made.push(stay);
    faces += stay.faces;
    bytes += stay.shape.length;
  }
  const base = Math.floor(made.reduce((least, { height }) => Math.min(least, height), 0));
  const stays = made.map(({ height, shape: _, faces: __, ...stay }): Stay => {
    const steps = Math.round((height - base) * STEPS_A_METRE);
    return { ...stay, start: 0, turn: 0, height: steps, sure: 'made up', whole: { chance: 0 } };
  });
  const shapes = joined(made.map(({ shape }) => shape));
  const header: StaysHeader = {
    contract: VERSION,
    holds: 'stays',
    of,
    plate,
    tile,
    entries: stays.length,
    dates: 1,
    first: from.day,
    base,
    models: [],
    wholes: stays.length,
    shapes: shapes.length,
  };
  const { value, fault } = staysIn(header, joined([asColumns([from], stays), shapes]));
  if (!value) throw new Error(`The page that was made for a tile cannot be read. ${fault}`);
  return { header, stays: value };
}

function crowdsOf(ground: GroundToMake, tile: Tile): Iterable<StayMade> {
  // Whatever stands there is held against lines as fine as the finest that are ever drawn.
  return crowdsIn(ground, groundThere(ground, 0), tile);
}

/** A patch with fewer squares than this in it is too small to draw. Of one that is cut off nobody knows how large it is. */
const LEAST_SQUARES = 0.4;

/** The covers of a tile, from the lowest on. They are cut off at its edge, where those of the next tile go on. */
function* coversIn(ground: GroundToMake, tile: Tile): Generator<StayMade> {
  const { rules, radius } = ground;
  const square = widthOf(radius, tile.level) / SQUARES_OF_NET;
  const net: NetOfTile = { tile, squares: SQUARES_OF_NET, square };
  const there = groundThere(ground, square);
  const size = stepOfSize(sizeOfCovers(radius, tile.level));
  for (const cover of coversThere(rules, radius, there, net)) {
    const look = numberOfGround(rules.covers[cover.cover]?.look ?? '');
    const own = ownOfCover(look, cover.order, cover.comesOut);
    for (const outline of outlinesOf(cover, net, radius)) {
      if (areaOf(outline.line) < LEAST_SQUARES && !outline.cuts.includes(true)) continue;
      yield* patchOf(outline, net, radius, there, { size, own });
    }
  }
}

function outlinesOf({ isAllOver, numbers }: CoverThere, net: NetOfTile, radius: number): readonly Outline[] {
  if (isAllOver) return squaresOver(net, radius);
  const { squares } = net;
  const beyond = (at: number) => (at === 0 ? -OVER_A_CUT : at === squares ? squares + OVER_A_CUT : at);
  return outlinesIn({ numbers, across: cornersAcross(net) }).map(({ line, cuts }) => {
    return { line: line.map(([x, y]): Offset => [beyond(x), beyond(y)]), cuts };
  });
}

/**
 * Two pieces that meet along a cut each go this far over it, in squares. That is a small part of a pixel. It closes the
 * cracks that a page would leave there, because it tells each corner in steps.
 */
const OVER_A_CUT = 0.01;

function* patchOf(
  { line, cuts }: Outline,
  net: NetOfTile,
  radius: number,
  there: GroundThere,
  stay: Pick<StayMade, 'size' | 'own'>,
): Generator<StayMade> {
  const { tile } = net;
  const middle = middleOf(line).map((at) => onTile(net, at)) as unknown as Offset;
  const { sheet, ...place } = placedIn(tile, middle, radius);
  const corners = line.map(([x, y]) => sheet.offsetOf(directionIn(tile, onTile(net, x), onTile(net, y))));
  const doubled = doubledFor(corners);
  const piece = rounded({ line: corners, cuts }, doubled);
  if (piece.line.length < 3) return;
  there.goTo(placeIn(tile, ...middle));
  yield {
    ...place,
    ...stay,
    height: there.height(),
    shape: bytesOfCover(piece, doubled),
    faces: partsOfCover(piece),
  };
}

/** Straight sides of a patch that covers everything are no longer than this, in metres, because a globe falls away. */
const LONGEST_SIDE = 1_500;

/** Squares that cover a tile, small enough for a globe to be flat under each of them. */
function squaresOver({ tile, squares }: NetOfTile, radius: number): Outline[] {
  const many = Math.ceil(widthOf(radius, tile.level) / LONGEST_SIDE);
  return Array.from({ length: many * many }, (_, at): Outline => {
    const [x, y] = [at % many, Math.floor(at / many)];
    const [left, low] = [x, y].map((from) => (from / many) * squares - OVER_A_CUT) as [number, number];
    const [right, high] = [x, y].map((from) => ((from + 1) / many) * squares + OVER_A_CUT) as [
      number,
      number,
    ];
    return {
      line: [
        [left, low],
        [right, low],
        [right, high],
        [left, high],
      ],
      cuts: [true, true, true, true],
    };
  });
}

function middleOf(line: readonly Offset[]): Offset {
  let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of line) {
    [left, right] = [Math.min(left, x), Math.max(right, x)];
    [low, high] = [Math.min(low, y), Math.max(high, y)];
  }
  return [(left + right) / 2, (low + high) / 2];
}

/** How often the shortest step is doubled, so that no corner lies further off than a page can tell. */
function doubledFor(corners: readonly Offset[]): number {
  const far = corners.reduce((most, [x, y]) => Math.max(most, Math.abs(x), Math.abs(y)), 0);
  let doubled = 0;
  while (doubled < MOST_DOUBLED && far / stepOf(doubled) > FURTHEST) doubled += 1;
  return doubled;
}

const FURTHEST = 32_767;

function joined(pieces: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(pieces.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.length;
  }
  return all;
}
