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
import { type GroundToMake as GroundAsked, LAYERS_FROM } from '../../../contract/made.ts';
import { type StaysHeader, VERSION } from '../../../contract/pages.ts';
import type { Offset } from '../../../contract/plane.ts';
import { directionIn, type Tile } from '../../../contract/tiles.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';
import { numberOfGround } from '../../looks/grounds.ts';
import {
  bytesOfCover,
  MADE_BY_PEOPLE,
  MOST_DOUBLED,
  ownOfCover,
  ownOfField,
  type PieceOfCover,
  partsOfCover,
  rounded,
  stepOf,
} from '../cover/packed.ts';
import { type CoverThere, cornersAcross, coversThere, type NetOfTile, onTile } from './covers.ts';
import { crowdsIn } from './crowds.ts';
import { landOnNet } from './land/laid.ts';
import { areaOf, cutsAlong, type Outline, outlinesIn } from './outlines.ts';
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
    const place = placeIn(tile, (column - ROUND_IT) / SQUARES, (row - ROUND_IT) / SQUARES);
    const count = Math.round(there.heightAt(place) / step);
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
  const days = [
    ...new Set(made.flatMap((stay) => [firstDay(stay, from), ...(lastDay(stay, from) ?? [])])),
  ].sort((a, b) => a - b);
  const notches = new Map(days.map((day, at) => [day, at]));
  const base = Math.floor(made.reduce((least, { height }) => Math.min(least, height), 0));
  const stays = made
    .map(({ height, shape, faces: _, from: __, to: ___, chance: ____, ...stay }, at) => {
      const [start, end] = [firstDay(made[at] as StayMade, from), lastDay(made[at] as StayMade, from)];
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
function firstDay({ from }: { readonly from?: number | undefined }, page: ExactDate): number {
  return from === undefined ? page.day : Math.floor(from);
}

/** The day on which it ends, or nothing where it is there still. */
function lastDay(
  { from, to }: Pick<StayMade, 'from' | 'to'>,
  page: ExactDate,
): readonly [day: number] | undefined {
  if (to === undefined || !Number.isFinite(to)) return undefined;
  return [Math.max(Math.floor(to), firstDay({ from }, page) + 1)];
}

function housesIn(ground: GroundToMake, tile: Tile): Iterable<StayMade> {
  return housesOfTowns(ground, groundThere(ground, 0), tile);
}

function crowdsOf(ground: GroundToMake, tile: Tile): Iterable<StayMade> {
  // Whatever stands there is held against lines as fine as the finest that are ever drawn.
  return crowdsIn(ground, groundThere(ground, 0), tile);
}

/** A patch with fewer squares than this in it is too small to draw. Of one that is cut off nobody knows how large it is. */
const LEAST_SQUARES = 0.4;

/** Whether nobody would see a patch, or nothing of it is left on its tile. */
function isTooSmall({ line, cuts }: Outline): boolean {
  return line.length < 3 || (areaOf(line) < LEAST_SQUARES && !cuts.includes(true));
}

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
      if (isTooSmall(outline)) continue;
      yield* patchOf(outline, net, radius, there, { size, own });
    }
  }
  let room = STAYS_A_PAGE;
  for (const { cover, over, rows, number, stay, ...piece } of landOnNet(ground, there, net)) {
    // What counts most comes first, so nothing of the rest would get in.
    if (room === 0) break;
    room -= 1;
    const which = rules.covers.findIndex(({ name }) => name === cover);
    const look = numberOfGround(rules.covers[which]?.look ?? '');
    const order = orderOf(tile.level, radius, LAYERS_FROM.fields + over, which);
    const own = ownOfField(look, order, { rows, number });
    const told: PieceOfCover = piece.width === undefined ? cutTo(piece.line, net) : piece;
    if (told.cuts && isTooSmall(told as Outline)) continue;
    yield* patchOf(told, net, radius, there, { size, own, ...stay });
  }
  for (const { cover, on, from, ...piece } of coversOfTowns(there, net, radius)) {
    const which = rules.covers.findIndex(({ name }) => name === cover);
    const look = numberOfGround(rules.covers[which]?.look ?? '');
    const own = ownOfCover(look, orderOf(tile.level, radius, overKinds(on), which), MADE_BY_PEOPLE);
    yield* patchOf(piece, net, radius, there, { size, own, ...(from !== undefined && { from }) });
  }
}

/** What is narrower than so many squares is too narrow to draw. */
const LEAST_WIDE = 0.6;

/** What covers the ground of the towns on a tile, told on its net and cut to that. */
function* coversOfTowns(
  there: GroundThere,
  net: NetOfTile,
  radius: number,
): Generator<LaidInTown & PieceOfCover> {
  const { towns } = there;
  const { tile, squares, square } = net;
  const on = onTileOf(tile, radius);
  for (const [nth, laid] of towns?.all.entries() ?? []) {
    const { town } = laid;
    const inNet = (place: Offset) =>
      on.inTile(town.wayOf(place))?.map((at) => at * squares) as Offset | undefined;
    const isOpen = (place: Offset, room: number) => {
      const way = town.wayOf(place);
      const at = on.inTile(way);
      if (!at) return false;
      there.goTo(placeIn(tile, ...at));
      return there.isToUse(room) && (towns as TownsOnGround).isOf(nth, way);
    };
    const { rules, day, from } = towns as TownsOnGround;
    const asked = { box: boxOf(town, tile, 2 * square), day, from, least: LEAST_WIDE * square, isOpen };
    for (const { line, ...piece } of laidInTown(rules, laid, asked)) {
      const told = line.map(inNet);
      if (told.includes(undefined)) continue;
      const corners = told as Offset[];
      // A street has round ends, and goes over the edge of its tile to where the next tile has it too.
      if (piece.width !== undefined) yield { ...piece, line: corners };
      else {
        const cut = cutTo(corners, net);
        if (!isTooSmall(cut)) yield { ...piece, ...cut };
      }
    }
  }
}

/** The part of a patch that lies in a net, and a little over its edge where it is cut there. */
function cutTo(line: readonly Offset[], net: NetOfTile): Outline {
  let left = line;
  const over = overACut(net);
  const [first, last] = [-over, net.squares + over];
  for (const [axis, sign, end] of [
    [0, 1, first],
    [0, -1, last],
    [1, 1, first],
    [1, -1, last],
  ] as const) {
    const inside = (corner: Offset) => sign * (corner[axis] - end);
    if (left.every((corner) => inside(corner) >= 0)) continue;
    left = left.flatMap((corner, at): Offset[] => {
      const next = left[(at + 1) % left.length] as Offset;
      const [here, there] = [inside(corner), inside(next)];
      const own = here >= 0 ? [corner] : [];
      if (here >= 0 === there >= 0) return own;
      const share = here / (here - there);
      const other = (1 - axis) as 0 | 1;
      const crosses = corner[other] + share * (next[other] - corner[other]);
      return [...own, axis === 0 ? [end, crosses] : [crosses, end]];
    });
  }
  return { line: left, cuts: cutsAlong(left, first, last) };
}

function outlinesOf({ isAllOver, numbers }: CoverThere, net: NetOfTile, radius: number): readonly Outline[] {
  if (isAllOver) return squaresOver(net, radius);
  const { squares } = net;
  const over = overACut(net);
  const beyond = (at: number) => (at === 0 ? -over : at === squares ? squares + over : at);
  return outlinesIn({ numbers, across: cornersAcross(net) }).map(({ line, cuts }) => {
    return { line: line.map(([x, y]): Offset => [beyond(x), beyond(y)]), cuts };
  });
}

/**
 * How far each of two pieces that meet along a cut goes over it, in squares. A page tells each corner in steps, so either may
 * end half a step before the cut, and the ball would show through the crack. Where squares are large, a hundredth of one is
 * more than that, and still a small part of a pixel.
 */
function overACut({ square }: Pick<NetOfTile, 'square'>): number {
  return Math.max(0.01, (0.6 * stepOf(0)) / square);
}

function* patchOf(
  { line, width, cuts }: PieceOfCover,
  net: NetOfTile,
  radius: number,
  there: GroundThere,
  stay: Pick<StayMade, 'size' | 'own' | 'from' | 'to' | 'chance'>,
): Generator<StayMade> {
  const { tile } = net;
  const middle = middleOf(line).map((at) => onTile(net, at)) as unknown as Offset;
  const { sheet, ...place } = placedIn(tile, middle, radius);
  const corners = line.map(([x, y]) => sheet.offsetOf(directionIn(tile, onTile(net, x), onTile(net, y))));
  const doubled = doubledFor(corners);
  const told = { line: corners, ...(width !== undefined && { width }), ...(cuts && { cuts }) };
  const piece = rounded(told, doubled);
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

/** Squares that cover a tile, small enough for a globe to be flat under each of them. */
function squaresOver(net: NetOfTile, radius: number): Outline[] {
  const { tile, squares } = net;
  const over = overACut(net);
  const many = Math.ceil(widthOf(radius, tile.level) / LONGEST_SIDE);
  return Array.from({ length: many * many }, (_, at): Outline => {
    const [x, y] = [at % many, Math.floor(at / many)];
    const [left, low] = [x, y].map((from) => (from / many) * squares - over) as [number, number];
    const [right, high] = [x, y].map((from) => ((from + 1) / many) * squares + over) as [number, number];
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
