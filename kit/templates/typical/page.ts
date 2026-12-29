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
import {
  bytesOfCover,
  MOST_DOUBLED,
  type PieceOfCover,
  partsOfCover,
  rounded,
  stepOf,
} from '../cover/packed.ts';
import { type CoverThere, cornersAcross, coversThere, type NetOfTile, onTile } from './covers.ts';
import { crowdsIn } from './crowds.ts';
import { areaOf, outlinesIn } from './outlines.ts';
import { placedIn, type StayMade } from './placed.ts';
import { orderOf, overKinds, SQUARES_OF_NET, sizeOfCovers, widthOf } from './sets.ts';
import { placeIn } from './surfaces.ts';
import { type GroundThere, type GroundToMake, groundThere } from './there.ts';
import type { TownsOnGround } from './town/ground.ts';
import { boxOf } from './town/solids.ts';
import { housesOfTowns, onTileOf } from './town/stays.ts';
import { type LaidInTown, laidInTown } from './town/streets.ts';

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
  readonly holds: 'covers' | 'crowds' | 'houses';
  /** All that says no dates of its own is there from this date on, for as long as anybody asks for the page. */
  readonly from: ExactDate;
}

export interface StaysMade {
  readonly header: StaysHeader;
  readonly stays: Stays;
}

/** What covers the ground under a tile, or what stands on it. */
export function staysMade(ground: GroundToMake, { holds, of, plate, tile, from }: StaysToMake): StaysMade {
  const all =
    holds === 'covers'
      ? coversIn(ground, tile)
      : holds === 'crowds'
        ? crowdsOf(ground, tile)
        : housesIn(ground, tile);
  const made = withRoomIn(all);
  const days = [...new Set(made.flatMap((stay) => [firstDay(stay, from), ...(lastDay(stay) ?? [])]))].sort(
    (a, b) => a - b,
  );
  const notches = new Map(days.map((day, at) => [day, at]));
  const base = Math.floor(made.reduce((least, { height }) => Math.min(least, height), 0));
  const stays = made
    .map(({ height, shape, faces: _, from: __, to: ___, chance: ____, ...stay }, at) => {
      const [start, end] = [firstDay(made[at] as StayMade, from), lastDay(made[at] as StayMade)];
      const told: Stay = {
        ...stay,
        start: notches.get(start) as number,
        ...(end && { end: notches.get(end[0]) as number }),
        turn: 0,
        height: Math.round((height - base) * STEPS_A_METRE),
        sure: 'made up',
        ...((made[at] as StayMade).from === undefined && { whole: { chance: 0 } }),
      };
      return { told, shape };
    })
    // A page packs best, and is read fastest, where its starts are in order.
    .sort((one, other) => one.told.start - other.told.start);
  const shapes = joined(stays.map(({ shape }) => shape));
  const dates = (days.length > 0 ? days : [from.day]).map((day): ExactDate => {
    return day === from.day ? from : { day, nanoseconds: 0 };
  });
  const header: StaysHeader = {
    contract: VERSION,
    holds: 'stays',
    of,
    plate,
    tile,
    entries: stays.length,
    dates: dates.length,
    first: (dates[0] as ExactDate).day,
    base,
    models: [],
    wholes: stays.filter(({ told }) => told.whole).length,
    shapes: shapes.length,
  };
  const table = asColumns(
    dates,
    stays.map(({ told }) => told),
  );
  const { value, fault } = staysIn(header, joined([table, shapes]));
  if (!value) throw new Error(`The page that was made for a tile cannot be read. ${fault}`);
  return { header, stays: value };
}

/** As many as a page has room for. What says how much it counts is left out by that, and all else from the end. */
function withRoomIn(all: Iterable<StayMade>): readonly StayMade[] {
  const made: StayMade[] = [];
  let [faces, bytes] = [0, 0];
  const add = (stay: StayMade) => {
    if (made.length >= STAYS_A_PAGE) return;
    if (faces + stay.faces > FACES_A_PAGE || bytes + stay.shape.length > SHAPES_A_PAGE) return;
    made.push(stay);
    faces += stay.faces;
    bytes += stay.shape.length;
  };
  const byChance: StayMade[] = [];
  for (const stay of all) {
    if (stay.chance === undefined) add(stay);
    else byChance.push(stay);
  }
  byChance.sort((one, other) => (other.chance as number) - (one.chance as number));
  for (const stay of byChance) add(stay);
  return made;
}

/** The day on which a stay begins. What says none is there when its page is. */
function firstDay({ from }: Pick<StayMade, 'from'>, page: ExactDate): number {
  return from === undefined ? page.day : Math.floor(from);
}

/** The day on which it ends, or nothing where it is there still. */
function lastDay({ from, to }: Pick<StayMade, 'from' | 'to'>): readonly [day: number] | undefined {
  if (from === undefined || to === undefined || !Number.isFinite(to)) return undefined;
  return [Math.max(Math.floor(to), Math.floor(from) + 1)];
}

function housesIn(ground: GroundToMake, tile: Tile): Iterable<StayMade> {
  return housesOfTowns(ground, groundThere(ground, 0), tile);
}

function crowdsOf(ground: GroundToMake, tile: Tile): Iterable<StayMade> {
  // Whatever stands there is held against lines as fine as the finest that are ever drawn.
  return crowdsIn(ground, groundThere(ground, 0), tile);
}

/** A patch with fewer squares than this in it is too small to draw. */
const LEAST_SQUARES = 0.4;

/** The covers of a tile, from the lowest on. They reach over its edge by one square, where the next tile has the same. */
function* coversIn(ground: GroundToMake, tile: Tile): Generator<StayMade> {
  const { rules, radius } = ground;
  const square = widthOf(radius, tile.level) / SQUARES_OF_NET;
  const net: NetOfTile = { tile, squares: SQUARES_OF_NET, square };
  const there = groundThere(ground, square);
  const size = stepOfSize(sizeOfCovers(radius, tile.level));
  for (const cover of coversThere(rules, radius, there, net)) {
    const look = numberOfGround(rules.covers[cover.cover]?.look ?? '');
    const own = Uint8Array.of(look, cover.order % 256, Math.floor(cover.order / 256), 0, 0);
    for (const line of linesOf(cover, net, radius)) {
      if (areaOf(line) < LEAST_SQUARES) continue;
      yield* patchOf({ line }, net, radius, there, { size, own });
    }
  }
  for (const { cover, on, ...piece } of coversOfTowns(there, net, radius)) {
    const which = rules.covers.findIndex(({ name }) => name === cover);
    const look = numberOfGround(rules.covers[which]?.look ?? '');
    const order = orderOf(tile.level, radius, overKinds(on), which);
    const own = Uint8Array.of(look, order % 256, Math.floor(order / 256), 0, 0);
    yield* patchOf(piece, net, radius, there, { size, own });
  }
}

/** What is narrower than so many squares is too narrow to draw. */
const LEAST_WIDE = 0.6;

/** What covers the ground of the towns on a tile, told on its net and cut to that. */
function* coversOfTowns(there: GroundThere, net: NetOfTile, radius: number): Generator<LaidInTown> {
  const { towns } = there;
  const { tile, squares, square } = net;
  const on = onTileOf(tile, radius);
  for (const [nth, laid] of towns?.all.entries() ?? []) {
    const { town } = laid;
    const inNet = (place: Offset) =>
      on.inTile(town.wayOf(place))?.map((at) => at * squares + 1) as Offset | undefined;
    const isOpen = (place: Offset) => {
      const way = town.wayOf(place);
      const at = on.inTile(way);
      if (!at) return false;
      there.goTo(placeIn(tile, ...at));
      return there.isDry(0) && (towns as TownsOnGround).isOf(nth, way);
    };
    const { rules, day } = towns as TownsOnGround;
    const asked = { box: boxOf(town, tile, 2 * square), day, least: LEAST_WIDE * square, isOpen };
    for (const { line, ...piece } of laidInTown(rules, laid, asked)) {
      const told = line.map(inNet);
      if (told.includes(undefined)) continue;
      const corners = told as Offset[];
      if (piece.width !== undefined) yield { ...piece, line: corners };
      else {
        const cut = cutTo(corners, squares + 2);
        if (cut.length > 2 && areaOf(cut) >= LEAST_SQUARES) yield { ...piece, line: cut };
      }
    }
  }
}

/** The part of a patch that lies in a square with one corner at 0 and so long a side. */
function cutTo(line: readonly Offset[], side: number): readonly Offset[] {
  let left = line;
  for (const [axis, sign, end] of [
    [0, 1, 0],
    [0, -1, side],
    [1, 1, 0],
    [1, -1, side],
  ] as const) {
    const inside = (corner: Offset) => sign * (corner[axis] - end);
    if (left.every((corner) => inside(corner) >= 0)) continue;
    left = left.flatMap((corner, at): Offset[] => {
      const next = left[(at + 1) % left.length] as Offset;
      const [here, there] = [inside(corner), inside(next)];
      const own = here >= 0 ? [corner] : [];
      if (here >= 0 === there >= 0) return own;
      const share = here / (here - there);
      return [...own, [corner[0] + share * (next[0] - corner[0]), corner[1] + share * (next[1] - corner[1])]];
    });
  }
  return left;
}

function linesOf({ isAllOver, numbers }: CoverThere, net: NetOfTile, radius: number): readonly Offset[][] {
  return isAllOver ? squaresOver(net, radius) : outlinesIn({ numbers, across: cornersAcross(net) });
}

function* patchOf(
  { line, width }: PieceOfCover,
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
  const piece = rounded({ line: corners, ...(width !== undefined && { width }) }, doubled);
  if (piece.line.length < (width === undefined ? 3 : 2)) return;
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

/** Squares that cover a tile and a little more, small enough for a globe to be flat under each of them. */
function squaresOver({ tile, squares }: NetOfTile, radius: number): Offset[][] {
  const many = Math.ceil(widthOf(radius, tile.level) / LONGEST_SIDE);
  const last = squares + 2;
  const edge = (at: number) => (at === 0 ? 0 : at === many ? last : 1 + (at / many) * squares);
  return Array.from({ length: many * many }, (_, at): Offset[] => {
    const [x, y] = [at % many, Math.floor(at / many)];
    const [left, right, low, high] = [edge(x), edge(x + 1), edge(y), edge(y + 1)];
    return [
      [left, low],
      [right, low],
      [right, high],
      [left, high],
    ];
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
