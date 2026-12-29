import { angleOfTangent } from '../../../../contract/angles.ts';
import { directionOf, dot } from '../../../../contract/directions.ts';
import type { CropHere, LandUse, Villages, WorkedLand } from '../../../../contract/land.ts';
import type { Pair } from '../../../../contract/places.ts';
import { type Offset, pairOf } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { reachIn, type Settled } from '../../../../contract/settled.ts';
import { directionIn, FACES, type Face, type Tile } from '../../../../contract/tiles.ts';
import { bent, bentLine, FURTHEST_BENT, straightened } from './bends.ts';
import { type Land, type Lattice, latticeOn, type Place } from './lattice.ts';
import { type Box, boxOf, inBox, type Line, meet, middleOf } from './lines.ts';
import { type Piece, piecesIn, type SharedOut, sharedOut } from './shared.ts';
import {
  cutTo,
  type LandHere,
  reachOf,
  type Span,
  type UsedRound,
  usedRound,
  type WayOfYears,
  whileOver,
  without,
  yearAt,
} from './uses.ts';

/*
 * The land round the villages of a globe: its fields, what lies between them, the lanes, and the ground of each village.
 *
 * It is told tile by tile and anew for every level, and each finer one tells more of the same. All of it is laid out on the
 * faces of the cube round the globe, in metres from the lower left corner of a face.
 */

/** Something that lies on the land. */
export interface Laid extends Span {
  /** The line round it, or that through the middle of a way, in metres on the face. */
  readonly line: Line;
  /** How wide a way is, in metres. Left out for a patch. */
  readonly wide?: number;
  /** The name of what covers the ground there. */
  readonly cover: string;
  /** Which lies over which: a higher one over a lower one, from 0 up to `LAYERS_OF_LAND`. */
  readonly over: number;
  /** The way of its rows. */
  readonly way: Offset;
  /** A number from 0 up to 1 that is its own, on every tile and every level. */
  readonly chance: number;
  /** It is there only where each of these places is ground that can be worked. They may lie beside the tile. */
  readonly restsOn: () => readonly Offset[];
}

const [FIELDS, BOUNDS, LANES, GROUNDS] = [0, 1, 2, 3] as const;
/** So many lie over each other. */
export const LAYERS_OF_LAND = 4;

/** What people have made of a place. */
export type UsedAs = 'field' | 'pasture' | 'lane' | 'village' | 'town';

export interface LandThere {
  /** All that lies on the land of a tile of this face. What matters most comes first. */
  laidOn(tile: Tile): readonly Laid[];
  /**
   * What a place of the face is used for at some time in the years that are told of, or nothing. Whoever knows the ground may
   * say of a field that it is not laid there. Then nobody uses its place.
   */
  usedAt(place: Offset, isLaid?: (field: Piece, restsOn: Laid['restsOn']) => boolean): UsedAs | undefined;
}

/** A village, from when to when it was there. One that people came back to is another one. */
export interface VillageThere extends Span {
  readonly at: Pair;
  /** The same place in metres on the face. */
  readonly onFace: Offset;
  readonly reach: number;
  readonly seed: number;
}

export interface LandToMake {
  readonly rules: WorkedLand;
  readonly seed: number;
  readonly radius: number;
  readonly here: LandHere;
  /** The towns that reach near. No field lies in one while it is there. */
  readonly towns: readonly TownBeside[];
}

export type TownBeside = Pick<Settled, 'at' | 'grew'>;

/** A piece of land is told by itself where it is at least so many squares of the tile's net wide. */
const LEAST_SQUARES = 3.2;
export const SQUARES_OF_TILE = 64;
/** A line bends once in so many squares, and no more often than once in so many metres. */
const [SIDE_SQUARES, SHORTEST_SIDE] = [5, 25] as const;
/** A way that is narrower than so many squares is not told, and none is drawn thinner than so many. */
const [TOLD_FROM, THINNEST] = [0.14, 0.3] as const;
/** So many squares beside the tile are told as well. */
const BESIDE = 1;

/** The seed of all that lies on the land. It lies apart from those of the ground itself. */
const LAND = 200_000;

/** How long the side of a face is, in metres: a quarter of the round of the globe. */
export function sideOf(radius: number): number {
  return (radius * Math.PI) / 2;
}

/** The nets that were asked for last, with the lands that they found and how those are shared out. */
const NETS = new Map<string, Lattice>();
const SHARED = new WeakMap<Land, Map<number, SharedOut>>();

export function landThere({ rules, seed, radius, here, towns }: LandToMake, face: number): LandThere {
  const rule = rules.villages[here.villages] as Villages;
  const side = sideOf(radius);
  const whole = WHOLE[face] as Tile;
  const furthest = rule.bends * FURTHEST_BENT;
  const { net, bends } = netThere(seed, face, side, rule);
  const near = towns.map((town) => townOn(town, face, side));
  const met = new Map<Place, UsedRound>();
  const year = (date: number) => yearAt(here, date);

  function usedRoundOf(place: Place): UsedRound {
    const known = met.get(place);
    if (known) return known;
    const [x, y] = place.at;
    const used = usedRound(here, rules, pairOf(directionIn(whole, x / side, y / side)), place.seed);
    // No village stands where a town does.
    const settled = used.settled.map((over, date) =>
      Math.min(over, openAt(bent(place.at, bends, rule.bends), date)),
    );
    met.set(place, { ...used, settled });
    return { ...used, settled };
  }

  /** How many metres a place lies outside of every town at a date, or 1 where that is more. */
  function openAt(at: Offset, date: number): number {
    return near.reduce((least, town) => {
      const far = distance(town.at, at);
      return far > town.furthest ? least : Math.min(least, far - reachIn(town.town, year(date)));
    }, 1);
  }

  /** The way to the north at a place of the face, with the length 1. */
  function northAt([x, y]: Offset): Offset {
    const [longitude, latitude] = pairOf(directionIn(whole, x / side, y / side));
    const ahead = latitude > 0 ? -A_STEP_NORTH : A_STEP_NORTH;
    const [u, v] = placeOn(face, side, [longitude, latitude + ahead]);
    const far = distance([x, y], [u, v]) * Math.sign(ahead);
    return [(u - x) / far, (v - y) / far];
  }

  function sharedBy(land: Land, { use, which }: WayOfYears): SharedOut {
    const known = SHARED.get(land) ?? new Map<number, SharedOut>();
    SHARED.set(land, known);
    const shared = known.get(which) ?? sharedOut(land, { ...use, north: northAt(land.place.at) }, which);
    known.set(which, shared);
    return shared;
  }

  /** When something on the land of a village is there: while the village is, while no town is, and while `own` says so. */
  function spansOf(
    { settled }: UsedRound,
    middle: Offset,
    years: WayOfYears,
    own: (date: number) => number,
  ): readonly Span[] {
    const over = settled.map((has, date) => (has > 0 ? Math.min(has, own(date), openAt(middle, date)) : has));
    return whileOver(over, year).flatMap((span) => cutTo(span, years, here.years));
  }

  /** Nearness to the village and chance say which of its fields are farmed first, and which are grazed after those. */
  function whenUsed(used: UsedRound, { line, rank }: Pick<Piece, 'line' | 'rank'>, years: WayOfYears) {
    const middle = middleOf(line);
    const farmed = (date: number) => used.farmed[date] as number;
    const either = spansOf(
      used,
      middle,
      years,
      (date) => farmed(date) + (used.grazed[date] as number) - rank,
    );
    return {
      either,
      farmed: either.length ? spansOf(used, middle, years, (date) => farmed(date) - rank) : [],
    };
  }

  function isInYears({ from, until }: WayOfYears): boolean {
    return from < Math.max(here.years[1], here.years[0] + 1) && until > here.years[0];
  }

  function laidOn(tile: Tile): readonly Laid[] {
    const wide = side / 2 ** tile.level;
    const square = wide / SQUARES_OF_TILE;
    const [left, low] = [tile.x * wide, tile.y * wide];
    const margin = BESIDE * square;
    const box: Box = [left - margin, low - margin, left + wide + margin, low + wide + margin];
    const around = widened(box, furthest);
    const longest = Math.max(SHORTEST_SIDE, SIDE_SQUARES * square);
    const [grounds, lanes, fields, bounds]: [Laid[], Laid[], Laid[], Laid[]] = [[], [], [], []];
    for (const place of net.near(around)) {
      const used = usedRoundOf(place);
      if (!used.settled.some((over) => over > 0)) continue;
      const land = net.landOf(place);
      if (!meet(boxOf(land.bounds), around)) continue;
      layGround(place, used);
      for (const years of used.ways) {
        if (!isInYears(years)) continue;
        layLanes(land, used, years);
        layFields(land, used, years);
      }
    }
    // Whatever goes beyond what a page may hold is taken from the end of this. So that hits here and there.
    const byChance = (one: Laid, other: Laid) => other.chance - one.chance;
    return [...grounds, ...lanes, ...fields.sort(byChance), ...bounds.sort(byChance)];

    function layGround(place: Place, { settled }: UsedRound): void {
      const reach = reachOf(rule, place.seed);
      const at = bent(place.at, bends, rule.bends);
      if (!meet(widened([...at, ...at], WIDEST_GROUND * reach), box)) return;
      const line = inBox(groundOf(place, at, reach), box);
      if (line.length < 3) return;
      const same = {
        line,
        cover: rule.ground,
        over: GROUNDS,
        way: AHEAD,
        chance: thrown(place.seed, 11),
        restsOn: () => [at],
      };
      for (const span of whileOver(settled, year)) grounds.push({ ...same, ...span });
    }

    function layLanes({ place, lanes: all }: Land, { settled }: UsedRound, years: WayOfYears): void {
      const { cover, wide } = years.use.lane;
      if (wide < TOLD_FROM * square) return;
      for (const { to, crosses } of all) {
        const there = usedRoundOf(to).settled;
        const both = settled.map((own, date) => Math.min(own, there[date] as number));
        const spans = whileOver(both, year).flatMap((span) => cutTo(span, years, here.years));
        layWay(
          lanes,
          [place.at, crosses],
          { cover, wide, over: LANES, chance: thrown(place.seed, 12) },
          spans,
        );
      }
    }

    function layFields(land: Land, used: UsedRound, years: WayOfYears): void {
      const { use } = years;
      for (const one of piecesIn(sharedBy(land, years), around, LEAST_SQUARES * square)) {
        if ('bank' in one) {
          const { ends, seed, rank } = one.bank;
          const between = taken(use.between, thrown(seed, 9));
          if (!between || between.wide < TOLD_FROM * square) continue;
          const { either } = whenUsed(used, { line: ends, rank }, years);
          layWay(bounds, ends, { ...between, over: BOUNDS, chance: thrown(seed, 11) }, either);
          continue;
        }
        const { line, seed, way } = one.piece;
        const { either, farmed } = whenUsed(used, one.piece, years);
        if (either.length === 0) continue;
        const laid = inBox(bentLine(line, bends, rule.bends, longest), box);
        if (laid.length < 3) continue;
        const same = {
          line: laid,
          over: FIELDS,
          way: bentWay(middleOf(line), way),
          chance: thrown(seed, 11),
          restsOn: () => placesUnder(line),
        };
        for (const span of farmed) fields.push({ ...same, cover: cropOf(use, one.piece), ...span });
        for (const span of without(either, farmed)) fields.push({ ...same, cover: use.grazed, ...span });
      }
    }

    /** Lays a way, cut to what of it lies on the tile. */
    function layWay(
      into: Laid[],
      ends: Line,
      { cover, wide, over, chance }: Pick<Laid, 'cover' | 'over' | 'chance'> & { readonly wide: number },
      spans: readonly Span[],
    ): void {
      if (spans.length === 0) return;
      const same = { cover, over, chance, way: AHEAD, wide: Math.max(wide, THINNEST * square) };
      const line = bentLine(ends, bends, rule.bends, longest, false);
      let run: Offset[] = [];
      for (const [at, corner] of line.entries()) {
        const next = line[at + 1];
        if (next && meet(boxOf([corner, next]), box)) {
          run.push(corner);
          continue;
        }
        const told = [...run, corner];
        const all = { ...same, line: told, restsOn: () => told };
        if (run.length > 0) for (const span of spans) into.push({ ...all, ...span });
        run = [];
      }
    }
  }

  /** The middle and the corners of a field, once the land is bent. */
  function placesUnder(line: Line): readonly Offset[] {
    return [middleOf(line), ...line].map((place) => bent(place, bends, rule.bends));
  }

  /** Which way the rows of a field run once the land is bent. */
  function bentWay([x, y]: Offset, [ahead, up]: Offset): Offset {
    if (rule.bends === 0) return [ahead, up];
    const from = bent([x - A_WAY * ahead, y - A_WAY * up], bends, rule.bends);
    const to = bent([x + A_WAY * ahead, y + A_WAY * up], bends, rule.bends);
    const long = distance(from, to);
    return [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  }

  function usedAt(place: Offset, isLaid?: Parameters<LandThere['usedAt']>[1]): UsedAs | undefined {
    if (near.some(({ town, at }) => distance(at, place) < furthestIn(town, here.years))) return 'town';
    const straight = straightened(place, bends, rule.bends);
    const own = nearestTo(straight, net.near([...straight, ...straight]));
    if (!own) return undefined;
    const used = usedRoundOf(own);
    if (!used.settled.some((over) => over > 0)) return undefined;
    if (distance(bent(own.at, bends, rule.bends), place) < reachOf(rule, own.seed)) return 'village';
    const land = net.landOf(own);
    let isGrazed = false;
    for (const years of used.ways) {
      if (!isInYears(years)) continue;
      if (land.lanes.some(({ crosses }) => besides(straight, own.at, crosses) < years.use.lane.wide))
        return 'lane';
      const field = sharedBy(land, years).fieldAt(straight);
      const { either, farmed } = field ? whenUsed(used, field, years) : NEVER;
      if (field && either.length > 0 && isLaid?.(field, () => placesUnder(field.line)) === false) continue;
      if (farmed.length > 0) return 'field';
      isGrazed ||= either.length > 0;
    }
    return isGrazed ? 'pasture' : undefined;
  }

  return { laidOn, usedAt };
}

/**
 * The villages whose ground reaches into a box on a face, each with the times in which it was there. The fields, the lanes and
 * the ground of a village lie round the same place, which follows from the rules and from the seed of the globe alone.
 */
export function villagesIn(
  {
    rules,
    seed,
    radius,
    villages,
  }: Pick<LandToMake, 'rules' | 'seed' | 'radius'> & Pick<LandHere, 'villages'>,
  face: number,
  box: Box,
  settled: (place: Pair, seed: number) => readonly Span[],
): readonly VillageThere[] {
  const rule = rules.villages[villages] as Villages;
  const side = sideOf(radius);
  const { net, bends } = netThere(seed, face, side, rule);
  const pairAt = ([x, y]: Offset) => pairOf(directionIn(WHOLE[face] as Tile, x / side, y / side));
  return net.near(widened(box, rule.bends * FURTHEST_BENT)).flatMap((place): VillageThere[] => {
    const reach = reachOf(rule, place.seed);
    const onFace = bent(place.at, bends, rule.bends);
    if (!meet(widened([...onFace, ...onFace], WIDEST_GROUND * reach), box)) return [];
    const at = pairAt(onFace);
    return settled(pairAt(place.at), place.seed).map((span, nth) => {
      return { at, onFace, reach, seed: seedIn(seedIn(place.seed, 13), nth), ...span };
    });
  });
}

/** Each face of the cube as one tile. */
const WHOLE: readonly Tile[] = FACES.map((_, face) => ({ face, level: 0, x: 0, y: 0 }));

/** The net that the villages of a face lie on, and the seed of the bends in it. */
function netThere(seed: number, face: number, side: number, rule: Villages) {
  const own = seedIn(seed, LAND);
  return { net: netOf(seedIn(own, face), side, rule), bends: seedIn(own, 77) };
}

const NEVER = { either: [], farmed: [] } as const;
/** So many degrees of latitude lie between two places by which the way to the north is told, */
const A_STEP_NORTH = 0.01;
/** and so many metres to each side by which the way of some rows is. */
const A_WAY = 40;
const AHEAD: Offset = [1, 0];

function netOf(seed: number, side: number, { apart, strays }: Villages): Lattice {
  const net = { side, many: Math.max(1, Math.round(side / apart)), strays };
  const word = JSON.stringify([seed, net]);
  const lattice = NETS.get(word) ?? latticeOn(seed, net);
  if (NETS.size > 8) NETS.clear();
  NETS.set(word, lattice);
  return lattice;
}

/** A town with its middle on a face, and the furthest that it ever reached. */
interface TownOnFace {
  readonly town: TownBeside;
  readonly at: Offset;
  readonly furthest: number;
}

function townOn(town: TownBeside, face: number, side: number): TownOnFace {
  const furthest = town.grew.reduce((most, { reach }) => Math.max(most, reach), 0);
  return { town, at: placeOn(face, side, town.at), furthest };
}

/** Where a place on the globe lies on a face, in metres. It may lie a little beyond its edge. */
function placeOn(face: number, side: number, place: Pair): Offset {
  const { middle, right, up } = FACES[face] as Face;
  const way = directionOf(place);
  const along = (axis: typeof middle) =>
    side * (angleOfTangent(dot(way, axis) / dot(way, middle)) / 90 + 0.5);
  return [along(right), along(up)];
}

function furthestIn(town: TownBeside, [from, until]: LandHere['years']): number {
  const between = town.grew.filter(({ year }) => year > from && year < until);
  return Math.max(reachIn(town, from), reachIn(town, until), ...between.map(({ reach }) => reach));
}

function distance([x, y]: Offset, [u, v]: Offset): number {
  return Math.sqrt((u - x) * (u - x) + (v - y) * (v - y));
}

/** How far a place lies from the way between two others. */
function besides([x, y]: Offset, [u, v]: Offset, [s, t]: Offset): number {
  const [ahead, up] = [s - u, t - v];
  const share = ((x - u) * ahead + (y - v) * up) / (ahead * ahead + up * up);
  const on = Math.max(0, Math.min(1, share));
  return distance([x, y], [u + on * ahead, v + on * up]);
}

function nearestTo(at: Offset, places: readonly Place[]): Place | undefined {
  let [best, least]: [Place | undefined, number] = [undefined, Infinity];
  for (const place of places) {
    const far = distance(place.at, at);
    if (far < least) [best, least] = [place, far];
  }
  return best;
}

function widened([left, low, right, high]: Box, by: number): Box {
  return [left - by, low - by, right + by, high + by];
}

/** Of all fields so many have another crop than the rest of their sector. */
const OTHERWISE = 0.1;

function cropOf({ crops, cropsBy }: LandUse, { seed, sector }: Piece): string {
  const isAsAllRound = cropsBy === 'sector' && thrown(seed, 8) >= OTHERWISE;
  if (isAsAllRound) return (crops[sector % crops.length] as CropHere).cover;
  const all = crops.reduce((sum, { share }) => sum + share, 0);
  return (taken(crops, all * thrown(seed, 7)) ?? (crops.at(-1) as CropHere)).cover;
}

/** The one that a number falls on when all lie end to end, each as long as its share. Past the last there is none. */
function taken<Of extends { readonly share: number }>(all: readonly Of[], number: number): Of | undefined {
  let past = 0;
  for (const one of all) {
    past += one.share;
    if (number < past) return one;
  }
  return undefined;
}

/** The line round the ground of a village. It lies this much further out than the village reaches, at most. */
const WIDEST_GROUND = 1.2;

function groundOf({ seed }: Place, [x, y]: Offset, reach: number): Line {
  return ROUND.map(([u, v], at): Offset => {
    const by = reach * (0.8 + (WIDEST_GROUND - 0.8) * thrown(seed, 40 + at));
    return [x + by * u, y + by * v];
  });
}

/** Sixteen corners round a middle, one unit away. */
const ROUND: readonly Offset[] = Array.from({ length: 16 }, (_, at): Offset => {
  const [x, y] = [
    [1, 0],
    [0.92388, 0.382683],
    [Math.SQRT1_2, Math.SQRT1_2],
    [0.382683, 0.92388],
  ][at % 4] as [number, number];
  return [[x, y] as const, [-y, x] as const, [-x, -y] as const, [y, -x] as const][
    Math.floor(at / 4)
  ] as Offset;
});
