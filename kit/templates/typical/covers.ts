import { seedIn, thrown } from '../../../contract/seeds.ts';
import type { Tile } from '../../../contract/tiles.ts';
import type { CoverHere, KindOfGround, TypicalGround } from '../../../contract/typical.ts';
import { hillsOf } from './hills.ts';
import { markOf, metresIn, type NumberAt, roughOf, SPREAD } from './rough.ts';
import { levelsOfCover, orderOf, patchIsTold } from './sets.ts';
import { FAR, placeIn } from './surfaces.ts';
import type { GroundThere, KindThere } from './there.ts';

/*
 * Where each cover of made ground lies in a tile.
 *
 * Every cover has a number for each corner of a square net, and lies wherever that is more than 0. The number says how far
 * inside of the cover the place is, in metres, or what comes near to that. So where two of them meet, the line between them
 * is the same for both.
 *
 * All that covers a ground is told at every level of the tiles, each time by a net that is twice as fine. The page of a finer
 * level lies over that of a coarser one and hides it. So lines get finer as the eye comes closer, and nothing moves.
 */

/** The numbers of a cover in the corners of a net: rows from the bottom up, each from the left. */
export interface CoverThere {
  /** Its place in the rules. */
  readonly cover: number;
  /** Which layer of the ground it belongs to. A higher one lies over a lower one. */
  readonly order: number;
  readonly numbers: Float64Array;
  /** Whether it covers all of the net. */
  readonly isAllOver: boolean;
}

/** The net of a tile: so many corners across, the first of which lies one square beside the tile. */
export interface NetOfTile {
  readonly tile: Tile;
  readonly squares: number;
  /** How wide a square is, in metres. */
  readonly square: number;
}

export function cornersAcross({ squares }: Pick<NetOfTile, 'squares'>): number {
  return squares + 3;
}

/** Where a corner of the net, or a place between two of them, lies on the tile, from 0 to 1. */
export function onTile({ squares }: Pick<NetOfTile, 'squares'>, corner: number): number {
  return (corner - 1) / squares;
}

/**
 * What lies lower goes on for this share of a square under what lies higher. Else the line between them would be a gap, as
 * thin as a hair.
 */
const UNDER = 0.6;

export function coversThere(rules: TypicalGround, radius: number, ground: GroundThere, net: NetOfTile): CoverThere[] {
  const { kinds, inside } = ground;
  const across = cornersAcross(net);
  const place = (name: string) => rules.covers.findIndex((cover) => cover.name === name);
  const lowest = kinds.map(({ of }) => place((of.covers[0] as CoverHere).cover));
  const byCover = new Map([...new Set(lowest)].map((cover) => [cover, new Float64Array(across * across).fill(-FAR)]));
  const patches = kinds.flatMap((kind, at) => patchesOf(rules, radius, kind, net).map((patch) => ({ ...patch, at })));
  const numbers = patches.map(() => new Float64Array(across * across));
  for (let row = 0, corner = 0; row < across; row += 1) {
    for (let column = 0; column < across; column += 1, corner += 1) {
      const there = placeIn(net.tile, onTile(net, column), onTile(net, row));
      ground.goTo(there);
      const own = ground.kind();
      const layer = own < 0 ? -1 : (lowest[own] as number);
      for (const [at, far] of inside.entries()) {
        const cover = lowest[at] as number;
        const grid = byCover.get(cover) as Float64Array;
        const reaches = at !== own && cover <= layer ? far + UNDER * net.square : far;
        grid[corner] = Math.max(grid[corner] as number, reaches);
      }
      const [x, y, z] = [radius * there.way[0], radius * there.way[1], radius * there.way[2]];
      for (const [nth, { at, liesAt }] of patches.entries()) {
        const far = inside[at] as number;
        // Where another kind lies there is nothing to work out. What is left out is far outside for the lines too.
        (numbers[nth] as Float64Array)[corner] = far < -2 * net.square ? far : Math.min(far, liesAt(x, y, z));
      }
    }
  }
  const first = [...byCover].map(([cover, numbers]): CoverThere => {
    return { cover, order: orderOf(net.tile.level, radius, 0, cover), numbers, isAllOver: isWhole(numbers) };
  });
  const others = patches.map(({ cover, nth }, at): CoverThere => {
    const order = orderOf(net.tile.level, radius, nth, place(cover.cover));
    return { cover: place(cover.cover), order, numbers: numbers[at] as Float64Array, isAllOver: false };
  });
  return [...first, ...others].sort((one, other) => one.order - other.order);
}

function isWhole(numbers: Float64Array): boolean {
  return numbers.every((number) => number > 0);
}

/** What of the patches of a kind a net can show. */
interface Patches {
  readonly cover: CoverHere;
  /** Its place among the covers of the kind. */
  readonly nth: number;
  /** How far inside of a patch a place lies, in metres. */
  readonly liesAt: NumberAt;
}

function patchesOf(rules: TypicalGround, radius: number, { which, of }: KindThere, { square }: NetOfTile): Patches[] {
  return of.covers.flatMap((cover, nth): Patches[] => {
    if (nth === 0 || !patchIsTold(cover, square)) return [];
    return [{ cover, nth, liesAt: patchAt(rules, radius, { which, of }, nth, square) }];
  });
}

/** The seeds of the patches of a kind lie apart from those of its hills. */
const PATCHES = 1_000;

/** Whether a patch of a cover lies at a place, for whoever looks at places that lie so far apart: more than 0 where it does. */
export function patchAt(
  rules: TypicalGround,
  radius: number,
  { which, of }: Pick<KindThere, 'which' | 'of'>,
  nth: number,
  apart: number,
): NumberAt {
  const { across, share, where } = of.covers[nth] as CoverHere;
  const noise = roughOf(seedIn(seedIn(seedIn(rules.seed, which), PATCHES), nth), across, apart);
  if (where === 'anywhere') {
    const mark = markOf(share);
    return (x, y, z) => (mark - noise(x, y, z)) * metresIn(across);
  }
  const { mean, spread, lies } = lieOf(rules, radius, { which, of }, where);
  const by = (x: number, y: number, z: number) => {
    return (BY_CHANCE * noise(x, y, z)) / SPREAD + (BY_LIE * (lies(x, y, z) - mean)) / spread;
  };
  const mark = markFor(rules, radius, which, nth, by, share);
  return (x, y, z) => ((mark - by(x, y, z)) * SPREAD * metresIn(across)) / BY_CHANCE;
}

/** A patch that asks for a place of a certain lie goes by that so much, and so much by chance. */
const [BY_LIE, BY_CHANCE] = [0.8, 0.6] as const;

/** How the ground lies for a patch: the lower the number, the better. With its mean over the globe, and how far it strays from that. */
interface Lie {
  readonly mean: number;
  readonly spread: number;
  readonly lies: NumberAt;
}

const LIES = new WeakMap<KindOfGround, Map<CoverHere['where'], Lie>>();

function lieOf(
  rules: TypicalGround,
  radius: number,
  { which, of }: Pick<KindThere, 'which' | 'of'>,
  where: CoverHere['where'],
): Lie {
  const known = LIES.get(of) ?? new Map<CoverHere['where'], Lie>();
  LIES.set(of, known);
  const found = known.get(where);
  if (found) return found;
  const high = hillsOf(rules, which);
  const lies = where === 'low' ? high : where === 'high' ? less(high) : less(steepOf(high, STEEP_OVER));
  const all = samples(radius).map((place) => lies(...place));
  const mean = all.reduce((sum, one) => sum + one, 0) / all.length;
  const strays = all.reduce((sum, one) => sum + (one - mean) * (one - mean), 0) / all.length;
  // Where a kind is flat, chance alone says where its patches lie.
  const lie = { mean, spread: Math.max(1e-6, Math.sqrt(strays)), lies };
  known.set(where, lie);
  return lie;
}

function less(number: NumberAt): NumberAt {
  return (x, y, z) => -number(x, y, z);
}

/** A slope is told over so many metres. */
const STEEP_OVER = 12;

function steepOf(high: NumberAt, over: number): NumberAt {
  return (x, y, z) => {
    const [here, a, b, c] = [high(x, y, z), high(x + over, y, z), high(x, y + over, z), high(x, y, z + over)];
    const [dx, dy, dz] = [a - here, b - here, c - here];
    return Math.sqrt(dx * dx + dy * dy + dz * dz) / over;
  };
}

const MARKS = new WeakMap<TypicalGround, Map<string, number>>();

/** The number that a share of all places lies below, out of a thousand places. It is the same at every level of the tiles. */
function markFor(
  rules: TypicalGround,
  radius: number,
  which: number,
  nth: number,
  by: NumberAt,
  share: number,
): number {
  const known = MARKS.get(rules) ?? new Map<string, number>();
  MARKS.set(rules, known);
  const word = `${which} ${nth}`;
  const found = known.get(word);
  if (found !== undefined) return found;
  const all = samples(radius)
    .map((place) => by(...place))
    .sort((one, other) => one - other);
  const mark = all[Math.min(all.length - 1, Math.round(share * all.length))] as number;
  known.set(word, mark);
  return mark;
}

const SAMPLES = 1_024;

/** Places all over a globe, in metres from its middle. */
function samples(radius: number): readonly (readonly [x: number, y: number, z: number])[] {
  return Array.from({ length: SAMPLES }, (_, at) => {
    const [x, y, z] = [0, 1, 2].map((axis) => 2 * thrown(seedIn(SAMPLES, at), axis) - 1) as [number, number, number];
    const length = Math.sqrt(x * x + y * y + z * z);
    return [(radius * x) / length, (radius * y) / length, (radius * z) / length];
  });
}
