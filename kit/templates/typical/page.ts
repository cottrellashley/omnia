import { tangent } from '../../../contract/angles.ts';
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
  STAYS_A_PAGE,
  STEPS_A_METRE,
  STEPS_ACROSS,
  type Stay,
  type Stays,
  staysIn,
  stepOfSize,
} from '../../../contract/lives.ts';
import { type StaysHeader, VERSION } from '../../../contract/pages.ts';
import type { Offset } from '../../../contract/plane.ts';
import { seedIn, thrown } from '../../../contract/seeds.ts';
import { type Direction, directionIn, FACES, type Face, type Tile } from '../../../contract/tiles.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';
import type { TypicalCrowd } from '../../../contract/typical.ts';
import { numberOfCrowd } from '../../looks/crowds.ts';
import { bytesOfCover, MOST_DOUBLED, partsOfCover, rounded, stepOf } from '../cover/packed.ts';
import { bytesOfTrees, type TreeStood } from '../crowd/packed.ts';
import { type GroundToMake, heightsOn, type Sheet, sheetAt } from './lie.ts';
import { areaOf, outlinesIn } from './outlines.ts';
import { type CoverToMake, coversOf } from './patches.ts';
import {
  ALL_OVER,
  levelOfCover,
  levelOfCrowd,
  MEMBERS_ACROSS,
  SQUARES_OF_NET,
  sizeOfCrowd,
  sizeOfPatch,
  VARIES,
  widthOf,
} from './sets.ts';

/*
 * The pages of a ground that nobody has described: its heights, and what lies and stands on it.
 *
 * They have the form of the pages that the cook writes, so whoever draws them cannot tell them apart. All of a page follows
 * from the rules, from how much each kind has of its places, and from its tile. So what two tiles share they tell alike,
 * and what a machine makes today it makes tomorrow, and so does any other.
 */

/** The heights of a tile, as `contract/heights.ts` has them. */
export function heightsMade(ground: GroundToMake, tile: Tile): HeightsOfTile {
  const { radius } = ground;
  const step = stepUp(radius, tile.level);
  const heightAt = heightsOn(ground, apartAt(radius, tile.level));
  const { middle, right, up } = FACES[tile.face] as Face;
  const tangents = (at: number) => {
    return Array.from({ length: ACROSS_HEIGHTS }, (_, place) => {
      return tangent(((at + (place - ROUND_IT) / SQUARES) / 2 ** tile.level - 0.5) * 90);
    });
  };
  const [columns, rows] = [tangents(tile.x), tangents(tile.y).reverse()];
  const steps = new Int32Array(NUMBERS_IN_HEIGHTS);
  let lowest = Number.POSITIVE_INFINITY;
  let at = 0;
  for (const v of rows) {
    for (const u of columns) {
      const x = middle[0] + u * right[0] + v * up[0];
      const y = middle[1] + u * right[1] + v * up[1];
      const z = middle[2] + u * right[2] + v * up[2];
      const length = Math.sqrt(x * x + y * y + z * z);
      const count = Math.round(heightAt([x / length, y / length, z / length]) / step);
      steps[at] = count;
      lowest = Math.min(lowest, count);
      at += 1;
    }
  }
  return { step, lowest: lowest + 0, numbers: Uint16Array.from(steps, (count) => count - lowest) };
}

/** What a page of stays is made for, beside its ground. */
export interface StaysToMake {
  readonly of: StaysHeader['of'];
  readonly plate: StaysHeader['plate'];
  readonly tile: Tile;
  /** All of it is there from this date on, for as long as anybody asks for the page. */
  readonly from: ExactDate;
}

export interface StaysMade {
  readonly header: StaysHeader;
  readonly stays: Stays;
}

/** One stay with its shape, before the heights of the page are counted from its lowest. */
interface Made extends Pick<Stay, 'across' | 'up' | 'size' | 'own'> {
  readonly height: number;
  readonly shape: Uint8Array;
  readonly faces: number;
}

/** All that is kept under a tile, by the levels of `sets.ts`. */
export function staysMade(ground: GroundToMake, { of, plate, tile, from }: StaysToMake): StaysMade {
  const heightAt = heightsOn(ground);
  const covers = coversOf(ground);
  const own = covers.filter(({ kind, cover }) => levelOfCover(ground.radius, kind, cover) === tile.level);
  const made: Made[] = [];
  let faces = 0;
  const add = (stay: Made) => {
    if (made.length >= STAYS_A_PAGE || faces + stay.faces > FACES_A_PAGE) return;
    made.push(stay);
    faces += stay.faces;
  };
  for (const cover of own) for (const patch of patchesOf(ground, cover, tile, heightAt)) add(patch);
  for (const [which, { crowds }] of ground.rules.kinds.entries()) {
    for (const [at, crowd] of crowds.entries()) {
      if (levelOfCrowd(ground.radius, crowd) !== tile.level) continue;
      const seed = seedIn(seedIn(seedIn(ground.rules.seed, which), CROWDS), at);
      for (const some of crowdOf(ground, covers, which, crowd, seed, tile, heightAt)) add(some);
    }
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

/** The seeds of what stands on a kind lie apart from those of its hills and its patches. */
const CROWDS = 2_000;

/** A patch with fewer squares than this in it is too small to draw. */
const LEAST_SQUARES = 0.5;

/** Straight sides of a patch that covers everything are no longer than this, in metres, because a ball falls away. */
const LONGEST_SIDE = 1_500;

/** The patches of a cover in a tile. They reach over its edge by one square of the net, where the next tile has the same. */
function* patchesOf(
  { radius }: GroundToMake,
  { cover, look, liesAt, isAllOver }: CoverToMake,
  tile: Tile,
  heightAt: (way: Direction) => number,
): Generator<Made> {
  const across = SQUARES_OF_NET + 3;
  const numbers = new Float64Array(across * across);
  const placeOf = (square: number) => (square - 1) / SQUARES_OF_NET;
  let isWhole = true;
  for (let row = 0, at = 0; row < across; row += 1) {
    for (let column = 0; column < across; column += 1, at += 1) {
      const number = liesAt(directionIn(tile, placeOf(column), placeOf(row)));
      numbers[at] = number;
      isWhole &&= number > 0;
    }
  }
  const lines = isWhole ? squaresOver(tile, radius) : outlinesIn({ numbers, across });
  const largest = isAllOver ? ALL_OVER.counts : sizeOfPatch(cover);
  const square = widthOf(radius, tile.level) / SQUARES_OF_NET;
  for (const line of lines) {
    const area = areaOf(line);
    if (area < LEAST_SQUARES) continue;
    const size = isAllOver ? largest : Math.min(largest, (Math.sqrt(area) * square * largest) / cover.across);
    const { sheet, ...place } = placedIn(tile, middleOf(line).map(placeOf) as unknown as Offset, radius);
    const corners = line.map(([x, y]) => sheet.offsetOf(directionIn(tile, placeOf(x), placeOf(y))));
    const doubled = doubledFor(corners);
    const piece = rounded({ line: corners }, doubled);
    if (piece.line.length < 3) continue;
    yield {
      ...place,
      height: heightAt(sheet.way),
      size: stepOfSize(size),
      own: Uint8Array.of(look, cover.layer, 0, 0, 0),
      shape: bytesOfCover(piece, doubled),
      faces: partsOfCover(piece),
    };
  }
}

/** Squares that cover a tile and a little more, small enough for a ball to be flat under each of them. */
function squaresOver(tile: Tile, radius: number): Offset[][] {
  const many = Math.ceil(widthOf(radius, tile.level) / LONGEST_SIDE);
  const last = SQUARES_OF_NET + 2;
  const edge = (at: number) => (at === 0 ? 0 : at === many ? last : 1 + (at / many) * SQUARES_OF_NET);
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
  const [xs, ys] = [line.map(([x]) => x), line.map(([, y]) => y)];
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** A place in a tile as a page can hold it, and the sheet that touches the ball there. */
function placedIn(
  tile: Tile,
  [right, high]: Offset,
  radius: number,
): { readonly across: number; readonly up: number; readonly sheet: Sheet } {
  const [across, up] = [right, high].map((share) => {
    return Math.min(STEPS_ACROSS - 1, Math.max(0, Math.round(share * STEPS_ACROSS)));
  }) as [number, number];
  return { across, up, sheet: sheetAt(tile, across / STEPS_ACROSS, up / STEPS_ACROSS, radius) };
}

/** How often the shortest step is doubled, so that no corner lies further off than a page can tell. */
function doubledFor(corners: readonly Offset[]): number {
  const far = corners.reduce((most, [x, y]) => Math.max(most, Math.abs(x), Math.abs(y)), 0);
  let doubled = 0;
  while (doubled < MOST_DOUBLED && far / stepOf(doubled) > FURTHEST) doubled += 1;
  return doubled;
}

const FURTHEST = 32_767;

/** Those that stand close together are one stay. A tile has so many times as many of them, both ways. */
const GROVES = 8;

/** How far one strays from the middle of its square at most, as a share of half the width of that. */
const STRAYS = 0.86;

/** All of a crowd that stand in a tile. Each has a square of a net to itself, and a place in it by chance. */
function* crowdOf(
  { rules, radius, sharesAt }: GroundToMake,
  covers: readonly CoverToMake[],
  which: number,
  crowd: TypicalCrowd,
  seed: number,
  tile: Tile,
  heightAt: (way: Direction) => number,
): Generator<Made> {
  const look = numberOfCrowd(crowd.look);
  if (look === undefined) return;
  const across = Math.max(
    MEMBERS_ACROSS,
    Math.round(widthOf(radius, tile.level) / crowd.apart / GROVES) * GROVES,
  );
  const inGrove = Math.ceil(across / GROVES);
  const kind = rules.kinds[which];
  for (let grove = 0; grove < GROVES * GROVES; grove += 1) {
    const [column, row] = [grove % GROVES, Math.floor(grove / GROVES)];
    const { sheet, ...place } = placedIn(tile, [(column + 0.5) / GROVES, (row + 0.5) / GROVES], radius);
    const height = heightAt(sheet.way);
    const trees: TreeStood[] = [];
    for (let at = 0; at < inGrove * inGrove; at += 1) {
      const [x, y] = [column * inGrove + (at % inGrove), row * inGrove + Math.floor(at / inGrove)];
      const own = seedIn(seedIn(seed, tile.x * across + x + tile.face * 7), tile.y * across + y);
      const inSquare = (part: number) => 0.5 + STRAYS * (thrown(own, part) - 0.5);
      const way = directionIn(tile, (x + inSquare(0)) / across, (y + inSquare(1)) / across);
      if (thrown(own, 4) >= (sharesAt(way)[which] ?? 0)) continue;
      const top = covers.findLast(({ liesAt }) => liesAt(way) > 0);
      if (top?.kind !== kind || (crowd.on && !crowd.on.includes(top?.cover.layer ?? -1))) continue;
      const [tall, broad] = [2, 3].map((part) => 1 + VARIES * (2 * thrown(own, part) - 1)) as [
        number,
        number,
      ];
      trees.push({
        at: sheet.offsetOf(way),
        up: heightAt(way) - height,
        high: crowd.high * tall,
        wide: crowd.wide * (0.7 * tall + 0.3 * broad),
      });
    }
    if (trees.length === 0) continue;
    yield {
      ...place,
      height,
      size: stepOfSize(sizeOfCrowd(crowd)),
      own: Uint8Array.of(look, 0, 0, 0, 0),
      shape: bytesOfTrees(trees),
      faces: Math.ceil(trees.length / 2),
    };
  }
}

function joined(pieces: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(pieces.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.length;
  }
  return all;
}
