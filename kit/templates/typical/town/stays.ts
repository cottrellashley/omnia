import { stepOfSize } from '../../../../contract/lives.ts';
import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { type Direction, directionIn, type Tile } from '../../../../contract/tiles.ts';
import type { StandsHere, TypicalThing } from '../../../../contract/typical.ts';
import { numberOfCrowd } from '../../../looks/crowds.ts';
import { bytesOfTrees, type TreeStood } from '../../crowd/packed.ts';
import { placedIn, type StayMade } from '../placed.ts';
import { levelOfCrowd, sizeOfCrowd, timesCoarser } from '../sets.ts';
import { onFace, placeIn } from '../surfaces.ts';
import type { GroundThere, GroundToMake } from '../there.ts';
import { solidsOnTile } from './blocks.ts';
import type { TownsOnGround } from './ground.ts';
import type { TownLaid } from './plan.ts';
import { housesOn, type Plot, plotsOf, ROOM } from './plots.ts';
import { boxOf, housesOnTile, type OnTile, reachesInto, type UnderHouses } from './solids.ts';
import { suitedIn } from './town.ts';

/*
 * What stands in the towns on a tile of made ground: the houses, and the trees behind them.
 */

/**
 * The houses that stand in a tile at any time in the days that its towns are told for. On all levels but the finest that is
 * one solid for some of them.
 */
export function* housesOfTowns(
  { radius }: Pick<GroundToMake, 'radius'>,
  there: GroundThere,
  tile: Tile,
): Generator<StayMade> {
  const { towns } = there;
  if (!towns) return;
  const coarser = timesCoarser(radius, tile.level);
  const housesOn = coarser === 0 ? housesOnTile : solidsOnTile(coarser);
  const on = onTileOf(tile, radius);
  const heightAt = heightsOn(there, tile);
  for (const [at, laid] of towns.all.entries()) {
    const isOpen = openTo(there, towns, at, tile);
    for (const { from, to, ...house } of housesOn(towns.rules, laid, on, { heightAt, isOpen }, towns)) {
      // A town that is told for one day stays as it was on that day.
      yield towns.from === towns.to ? house : { ...house, from, to };
    }
  }
}

/** Where the ways from the middle of a globe come through a tile. */
export function onTileOf(tile: Tile, radius: number): OnTile {
  const far = (from: Offset, to: Offset) => {
    const [a, b] = [directionIn(tile, ...from), directionIn(tile, ...to)];
    return radius * Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2);
  };
  const many = 2 ** tile.level;
  return {
    tile,
    radius,
    metres: [far([0, 0.5], [1, 0.5]), far([0.5, 0], [0.5, 1])],
    inTile(way) {
      const { face, across, up } = onFace(way);
      return face === tile.face ? [across * many - tile.x, up * many - tile.y] : undefined;
    },
  };
}

/** Houses keep so far from water and from ice, in metres. */
const FROM_WATER = 9;

/** Whether a town may build at a place: on ground that people can use, and where no other town came before it. */
function openTo(there: GroundThere, towns: TownsOnGround, town: number, tile: Tile): UnderHouses['isOpen'] {
  return (way, inTile) => {
    there.goTo(placeIn(tile, ...inTile));
    return there.isToUse(FROM_WATER) && towns.isOf(town, way);
  };
}

/** The heights under a tile are told on a net with so many squares across. Between its corners the ground is taken as even. */
const NET = 16;

/** How high the ground lies in a tile, for whoever asks about many places in it. */
function heightsOn(there: GroundThere, tile: Tile): UnderHouses['heightAt'] {
  const across = NET + 3;
  const heights = Float64Array.from({ length: across * across }, (_, at) => {
    there.goTo(placeIn(tile, ((at % across) - 1) / NET, (Math.floor(at / across) - 1) / NET));
    return there.height();
  });
  return ([x, y]) => {
    const [right, up] = [x, y].map((share) => Math.min(across - 1.001, Math.max(0, share * NET + 1))) as [
      number,
      number,
    ];
    const [column, row] = [Math.floor(right), Math.floor(up)];
    const at = row * across + column;
    const [a, b] = [heights[at] as number, heights[at + 1] as number];
    const [c, d] = [heights[at + across] as number, heights[at + across + 1] as number];
    const low = a + (right - column) * (b - a);
    return low + (up - row) * (c + (right - column) * (d - c) - low);
  };
}

/** Trees that stand close together are one stay. A tile has so many times as many of those, both ways. */
const GROVES = 8;

/** The seeds of what grows on a plot lie apart from those of its houses. */
const [GROWS, WHICH, HIGH, WIDE] = [201, 202, 203, 204] as const;

/** The trees in the yards and gardens of the towns that are kept under a tile. */
export function* treesOfTowns(
  { rules, radius }: GroundToMake,
  there: GroundThere,
  tile: Tile,
): Generator<StayMade> {
  const { towns, kinds } = there;
  if (!towns) return;
  const on = onTileOf(tile, radius);
  const under = towns.grounds.map(({ name }) => kinds.findIndex(({ of }) => of.name === name));
  const all = under.flatMap((own) => (kinds[own]?.of.stands ?? []).map((stands) => ({ own, stands })));
  for (const { own, stands } of all) {
    if (levelOfCrowd(radius, stands) !== tile.level) continue;
    const size = stepOfSize(sizeOfCrowd(rules, stands));
    const heightAt = heightsOn(there, tile);
    const groves = new Map<
      number,
      Map<number, { readonly at: Offset; readonly tree: Omit<TreeStood, 'at' | 'up'> }[]>
    >();
    for (const [nth, laid] of towns.all.entries()) {
      for (const { way, seed, room } of gardensIn(towns, laid, stands, on)) {
        const at = on.inTile(way);
        if (!at || at[0] < 0 || at[1] < 0 || at[0] >= 1 || at[1] >= 1) continue;
        there.goTo(placeIn(tile, ...at));
        if (!there.isToUse(FROM_WATER) || (there.inside[own] as number) <= 0 || !towns.isOf(nth, way))
          continue;
        const thing = there.thing(own, stands.sort, thrown(seed, WHICH));
        const one = thing === undefined ? undefined : (rules.things[thing] as TypicalThing);
        const look = one && numberOfCrowd(one.look);
        if (!one || look === undefined) continue;
        const [tall, broad] = [thrown(seed, HIGH), thrown(seed, WIDE)];
        const wide = one.wide.least + (one.wide.most - one.wide.least) * (0.7 * tall + 0.3 * broad);
        // A tree that has little room stays small.
        const small = Math.min(1, (2 * room) / wide);
        if (small < SMALLEST) continue;
        const high = small * (one.high.least + (one.high.most - one.high.least) * tall);
        const grove = Math.floor(at[1] * GROVES) * GROVES + Math.floor(at[0] * GROVES);
        const byLook = groves.get(grove) ?? new Map();
        groves.set(grove, byLook);
        byLook.set(look, [...(byLook.get(look) ?? []), { at, tree: { high, wide: small * wide } }]);
      }
    }
    for (const [grove, byLook] of groves) {
      const middle: Offset = [((grove % GROVES) + 0.5) / GROVES, (Math.floor(grove / GROVES) + 0.5) / GROVES];
      const { sheet, ...place } = placedIn(tile, middle, radius);
      const height = heightAt(middle);
      for (const [look, trees] of byLook) {
        const stood = trees.map(({ at, tree }): TreeStood => {
          return { ...tree, at: sheet.offsetOf(directionIn(tile, ...at)), up: heightAt(at) - height };
        });
        yield {
          ...place,
          height,
          size,
          own: Uint8Array.of(look, 0, 0, 0, 0),
          shape: bytesOfTrees(stood),
          faces: Math.ceil(stood.length / 2),
        };
      }
    }
  }
}

/** A tree that would have to stay smaller than this share of its kind does not grow there at all. */
const SMALLEST = 0.35;

interface Garden {
  readonly way: Direction;
  readonly seed: number;
  /** How far it is from there to the next wall, in metres. */
  readonly room: number;
}

/** The plots of a town that have a tree on a day, by how far apart trees stand. */
function* gardensIn(
  { rules, day }: TownsOnGround,
  { town, quartersIn }: TownLaid,
  { apart }: StandsHere,
  on: OnTile,
): Generator<Garden> {
  const suited = suitedIn(rules.houses, town.of);
  for (const quarter of quartersIn(boxOf(town, on.tile, 0))) {
    for (const block of quarter.blocks) {
      if (block.isSquare || !reachesInto(on, town, quarter, block)) continue;
      for (const plot of plotsOf(town, quarter, block).flat()) {
        const seed = seedIn(plot.seed, GROWS);
        if (thrown(seed, 0) >= (plot.wide * plot.deep) / (apart * apart)) continue;
        const [house] = housesOn(town, plot, suited, { from: day, to: day });
        const { along, back, room } = placeOfTree(plot, house?.of);
        const {
          along: [left, right],
          across: [low, high],
          isFrontLow,
        } = plot;
        const share = isFrontLow
          ? high - (back / plot.deep) * (high - low)
          : low + (back / plot.deep) * (high - low);
        yield { way: town.wayOf(quarter.placeOf(left + along * (right - left), share)), seed, room };
      }
    }
  }
}

/** Where on its plot a tree stands: how far along it as a share, how far from its back in metres, and how much room it has. */
function placeOfTree(
  plot: Plot,
  house:
    | {
        readonly stands: string;
        readonly wide: { readonly most: number };
        readonly deep?: { readonly most: number };
      }
    | undefined,
) {
  if (!house) return { along: 0.5, back: plot.deep / 2, room: Math.min(plot.wide, plot.deep) / 2 };
  const behind = plot.deep - (house.deep ?? house.wide).most;
  if (house.stands !== 'free') return { along: 0.5, back: behind / 2, room: behind / 2 };
  // A house that stands free leaves the most room in the corner of its plot, where three others meet it.
  return { along: 0, back: 0, room: Math.max((plot.wide - house.wide.most) / 2, (behind - ROOM) / 2) };
}
