import { LAYERS_FROM } from '../../../contract/made.ts';
import { seedIn, thrown } from '../../../contract/seeds.ts';
import type { Tile } from '../../../contract/tiles.ts';
import { groundsOfTowns } from '../../../contract/towns.ts';
import type { CoverHere, KindOfGround, Strip, TypicalGround } from '../../../contract/typical.ts';
import { ALONG_SHORES, MADE_BY_PEOPLE, type PartOfWay, partOfWay } from '../cover/packed.ts';
import { hillsOf } from './hills.ts';
import { FAR } from './pixels.ts';
import { markOf, metresIn, type NumberAt, patchesOf as noiseOf } from './rough.ts';
import { orderOf } from './sets.ts';
import { barenessOf, reachOf, shoreOf, WIDEST_STRIP } from './shores.ts';
import { placeIn } from './surfaces.ts';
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
  /** In which part of the way it comes out, with whatever lies over it and under it on its level. */
  readonly comesOut: PartOfWay;
  readonly numbers: Float64Array;
  /** Whether it covers all of the net. */
  readonly isAllOver: boolean;
}

/** The net of a tile. Its outer corners lie on the edge of the tile, where the next one has the same. */
export interface NetOfTile {
  readonly tile: Tile;
  /** So many of them the tile is across. */
  readonly squares: number;
  /** How wide a square is, in metres. */
  readonly square: number;
}

export function cornersAcross({ squares }: Pick<NetOfTile, 'squares'>): number {
  return squares + 1;
}

/** Where a corner of the net, or a place between two of them, lies on the tile, from 0 to 1. */
export function onTile({ squares }: Pick<NetOfTile, 'squares'>, corner: number): number {
  return corner / squares;
}

/**
 * What lies lower goes on for this share of a square under what lies higher. Else the line between them would be a gap, as
 * thin as a hair.
 */
const UNDER = 0.6;

export function coversThere(
  rules: TypicalGround,
  radius: number,
  ground: GroundThere,
  net: NetOfTile,
): CoverThere[] {
  const { kinds, inside } = ground;
  const across = cornersAcross(net);
  const place = (name: string) => rules.covers.findIndex((cover) => cover.name === name);
  const lowest = kinds.map(({ of }) => place((of.covers[0] as CoverHere).cover));
  const byCover = new Map(
    [...new Set(lowest)].map((cover) => [cover, new Float64Array(across * across).fill(-FAR)]),
  );
  const patches = kinds.flatMap((kind, at) =>
    patchesOf(rules, radius, kind, net).map((patch) => ({ ...patch, at })),
  );
  const numbers = patches.map(() => new Float64Array(across * across));
  const strips = stripsOf(rules, kinds, net);
  const alongShores = strips.map(() => new Float64Array(across * across));
  const bareness = strips.length > 0 ? barenessOf(rules, net.square) : undefined;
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
      let bare: number | undefined;
      for (const [nth, { strip, of }] of strips.entries()) {
        let within = -FAR;
        for (const at of of) within = Math.max(within, inside[at] as number);
        const far = ground.fromShore(of[0] as number);
        const widest = WIDEST_STRIP * strip.wide;
        if (within > -2 * net.square && far < widest) bare ??= bareness?.(x, y, z) ?? 0;
        const left = (bare === undefined ? widest : reachOf(strip, bare)) - far;
        // The line along the water is that of the ground under the strip, so that no sliver of that ground shows beside it.
        (alongShores[nth] as Float64Array)[corner] =
          left > 0 && far < SHORE_TOLD * net.square ? within : Math.min(within, left);
      }
    }
  }
  const { level } = net.tile;
  // What grew by itself waits for what people made of it, whether any lies on this tile or not. Else tiles side by side
  // would come out at different times.
  const after = rules.land || rules.towns || rules.shores.length > 0 ? MADE_BY_PEOPLE.to : 0;
  const first = [...byCover].map(([cover, numbers]): CoverThere => {
    const comesOut = partOfWay(0, mostOver(rules, cover), after);
    return { cover, order: orderOf(level, radius, 0, cover), comesOut, numbers, isAllOver: isWhole(numbers) };
  });
  const others = patches.map(({ cover, nth, many }, at): CoverThere => {
    const order = orderOf(level, radius, nth, place(cover.cover));
    return {
      cover: place(cover.cover),
      order,
      comesOut: partOfWay(nth, many, after),
      numbers: numbers[at] as Float64Array,
      isAllOver: false,
    };
  });
  const along = strips.map(({ strip, nth }, at): CoverThere => {
    const cover = place(strip.cover);
    return {
      cover,
      order: orderOf(level, radius, LAYERS_FROM.shores + nth, cover),
      comesOut: ALONG_SHORES,
      numbers: alongShores[at] as Float64Array,
      isAllOver: false,
    };
  });
  return [...first, ...others, ...along].sort((one, other) => one.order - other.order);
}

/** So many squares from the water, the line of a strip is only that along the water. */
const SHORE_TOLD = 1.5;
/** A strip is told by a net that has so many squares across it, or more. On a coarser one it would fall into pearls. */
const SQUARES_A_STRIP = 2.5;

/** A strip along a shore, with all kinds of ground there that have it on the same side of the water. */
interface StripThere {
  readonly strip: Strip;
  /** Its place among those that lie over each other. */
  readonly nth: number;
  /** The kinds, by their places among those that are there. */
  readonly of: readonly number[];
}

function stripsOf(
  rules: TypicalGround,
  kinds: readonly KindThere[],
  { square }: Pick<NetOfTile, 'square'>,
): StripThere[] {
  const having = new Map<string, number[]>();
  for (const [at, { of, on }] of kinds.entries()) {
    if (of.shore === undefined) continue;
    const word = `${on} ${of.shore}`;
    having.set(word, [...(having.get(word) ?? []), at]);
  }
  return [...having.values()].flatMap((of) => {
    const { strips = [] } = shoreOf(rules, (kinds[of[0] as number] as KindThere).of) ?? {};
    return strips.flatMap((strip, nth) =>
      strip.wide < SQUARES_A_STRIP * square ? [] : [{ strip, nth, of }],
    );
  });
}

/**
 * How many covers lie over one another at most on a ground whose lowest is this one, itself among them. It goes by all kinds
 * of ground of the globe, so that it is the same on two tiles beside each other.
 */
function mostOver({ kinds, covers }: TypicalGround, lowest: number): number {
  const name = covers[lowest]?.name;
  return Math.max(
    1,
    ...kinds.filter((kind) => kind.covers[0]?.cover === name).map(({ covers }) => covers.length),
  );
}

/** Whether a kind of ground lies under the towns of some climate. */
function liesUnderTowns({ towns }: TypicalGround, { name }: KindOfGround): boolean {
  return towns !== undefined && groundsOfTowns(towns).includes(name);
}

function isWhole(numbers: Float64Array): boolean {
  return numbers.every((number) => number > 0);
}

/** What of the patches of a kind a net can show. */
interface Patches {
  readonly cover: CoverHere;
  /** Its place among the covers of the kind, and how many those are. */
  readonly nth: number;
  readonly many: number;
  /** How far inside of a patch a place lies, in metres. */
  readonly liesAt: NumberAt;
}

function patchesOf(
  rules: TypicalGround,
  radius: number,
  kind: Pick<KindThere, 'which' | 'of'>,
  { square }: Pick<NetOfTile, 'square'>,
): Patches[] {
  return kind.of.covers.flatMap((cover, nth): Patches[] => {
    const liesAt = nth === 0 ? undefined : patchAt(rules, radius, kind, nth, square);
    return liesAt ? [{ cover, nth, many: kind.of.covers.length, liesAt }] : [];
  });
}

/** The seeds of the patches of a kind lie apart from those of its hills. */
const PATCHES = 1_000;

/** The patches of a kind that were worked out before, by the kind, by which of its covers it is and by how far apart places lie. */
const PATCHES_MET = new WeakMap<KindOfGround, Map<string, NumberAt | undefined>>();

/**
 * How far inside of a patch of a cover a place lies, in metres, for whoever looks at places that lie so far apart. There is
 * nothing where the patches are too small to be told by those.
 */
export function patchAt(
  rules: TypicalGround,
  radius: number,
  { which, of }: Pick<KindThere, 'which' | 'of'>,
  nth: number,
  apart: number,
): NumberAt | undefined {
  // A net cannot give a patch narrower than one square its shape. Once it can, sample the same field that
  // decides what stands there. A coarser noise or a new cut through the hills would move the clearing.
  const { across, share, where } = of.covers[nth] as CoverHere;
  if (across < apart) return;
  const step = liesUnderTowns(rules, of) ? apart : 0;
  const met = PATCHES_MET.get(of) ?? new Map<string, NumberAt | undefined>();
  PATCHES_MET.set(of, met);
  const word = `${nth} ${step}`;
  if (met.has(word)) return met.get(word);
  const by = goesBy(rules, radius, which, nth, where, step);
  // Where the lie of the ground has its say, a thousand places tell below which number that share of all lies.
  const mark =
    where === 'anywhere'
      ? markOf(share)
      : by &&
        shareOf(
          samples(radius).map((at) => by(...at)),
          share,
        );
  const patch: NumberAt | undefined =
    by && ((x, y, z) => ((mark as number) - by(x, y, z)) * metresIn(across));
  met.set(word, patch);
  return patch;
}

/** The number that says where the patches of a cover lie first: the lower, the sooner. */
function goesBy(
  rules: TypicalGround,
  radius: number,
  which: number,
  nth: number,
  where: CoverHere['where'],
  apart: number,
): NumberAt | undefined {
  const { across } = (rules.kinds[which] as KindOfGround).covers[nth] as CoverHere;
  const noise = noiseOf(seedIn(seedIn(seedIn(rules.seed, which), PATCHES), nth), across, apart);
  if (!noise || where === 'anywhere') return noise;
  const high = hillsOf(rules, which, apart);
  const over = Math.max(STEEP_OVER, apart);
  const lies = where === 'low' ? high : where === 'high' ? less(high) : less(steepOf(high, over));
  const all = samples(radius).map((place) => lies(...place));
  const mean = all.reduce((sum, one) => sum + one, 0) / all.length;
  const strays = Math.sqrt(all.reduce((sum, one) => sum + (one - mean) * (one - mean), 0) / all.length);
  // Where a kind is flat, chance alone says where its patches lie.
  if (strays < FLAT) return noise;
  return (x, y, z) => BY_CHANCE * noise(x, y, z) + (BY_LIE * (lies(x, y, z) - mean)) / strays;
}

/** A patch that asks for a place of a certain lie goes by that so much, and so much by chance. */
const [BY_LIE, BY_CHANCE] = [0.8, 0.6] as const;
/** Ground whose heights stray by less than this from their mean, in metres, is flat. */
const FLAT = 1e-3;

/** The number that a share of some numbers lies below. */
function shareOf(all: readonly number[], share: number): number {
  const inOrder = [...all].sort((one, other) => one - other);
  return inOrder[Math.min(inOrder.length - 1, Math.round(share * inOrder.length))] as number;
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

const SAMPLES = 1_024;
const SAMPLED = new Map<number, readonly (readonly [x: number, y: number, z: number])[]>();

/** Places all over a globe, in metres from its middle. */
function samples(radius: number): readonly (readonly [x: number, y: number, z: number])[] {
  const known = SAMPLED.get(radius);
  if (known) return known;
  const all = Array.from({ length: SAMPLES }, (_, at) => {
    const own = seedIn(SAMPLES, at);
    const [x, y, z] = [2 * thrown(own, 0) - 1, 2 * thrown(own, 1) - 1, 2 * thrown(own, 2) - 1];
    const length = Math.sqrt(x * x + y * y + z * z);
    return [(radius * x) / length, (radius * y) / length, (radius * z) / length] as const;
  });
  SAMPLED.set(radius, all);
  return all;
}
