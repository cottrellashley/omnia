import type { Style } from '../../../../contract/buildings.ts';
import { stepOfSize } from '../../../../contract/lives.ts';
import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import type { TypicalHouse, TypicalTowns } from '../../../../contract/towns.ts';
import { dressOfAll } from '../../building/dress.ts';
import type { ShapedStyle } from '../../building/from-recipe.ts';
import { solidOn } from '../../building/from-recipe.ts';
import { bytesOf, UNSEEN } from '../../building/packed.ts';
import { areaOf, planOf } from '../../building/polygon.ts';
import { placedIn } from '../placed.ts';
import { type Shaped, shapeOf } from './houses.ts';
import type { Block, PartOfQuarter, Quarter, TownLaid } from './plan.ts';
import { middleOf } from './plan.ts';
import { housesOn, type Plot, plotsOf } from './plots.ts';
import {
  boxOf,
  dressOfHouse,
  FACES_OF_ROOF,
  type HouseMade,
  inShade,
  looksSouth,
  type OnTile,
  OVER_ROOFS,
  STEEPEST,
  stylesOf,
  type UnderHouses,
} from './solids.ts';
import { type Days, type Suited, suitedIn, whenWithin } from './town.ts';

/*
 * The houses of a town put together, a row of them as one solid. They stand for the houses in a picture in which one house
 * is too small to be seen.
 *
 * Nobody works out all houses of a city for that. A few plots of each row say what stands in it, how deep and how high it
 * is, and in which colours.
 */

/** One solid stands for the houses on so many square metres of plots, or on up to twice as many. */
const EACH_FOR = 3_000;
/** Two rows whose backs lie nearer to each other than this, in metres, are one solid. */
const YARD = 6;
/** A row is looked at in so many places. */
const LOOKS = 3;

/** The rows of houses of a town whose middle lies in a tile, and which stand there at any time in some days. */
export function* rowsOnTile(
  rules: TypicalTowns,
  { town, quartersIn }: TownLaid,
  on: OnTile,
  under: UnderHouses,
  asked: Days,
): Generator<HouseMade> {
  const suited = suitedIn(rules.houses, town.of);
  const styles = stylesOf(rules);
  for (const quarter of quartersIn(boxOf(town, on.tile, 0))) {
    for (const strip of stripsOf(quarter)) {
      const middle = middleOf(quarter, strip);
      const way = town.wayOf(middle);
      const at = on.inTile(way);
      if (!at || at[0] < 0 || at[1] < 0 || at[0] >= 1 || at[1] >= 1 || !under.isOpen(way, at)) continue;
      for (const { from, to } of whenWithin(town.of, town.needs(middle))) {
        if (from >= asked.to || to <= asked.from) continue;
        const day = Math.min(to - 1, Math.max(from + 1, (asked.from + asked.to) / 2));
        const rows = rowsOf(strip, (block) => plotsOf(town, quarter, block));
        const looked = rows.map((row) => lookedAt(row, quarter, (plot) => houseOn(plot, day)));
        for (const one of solidsOf(quarter, strip, looked)) {
          const made = asMade(one, { town, on, under, styles });
          if (made) yield { ...made, from, to, chance: thrown(strip.seed, one.nth) };
        }
      }
    }
  }

  function houseOn(plot: Plot, day: number) {
    const [house] = housesOn(town, plot, suited as readonly Suited<TypicalHouse>[], { from: day, to: day });
    return house;
  }
}

/** Some blocks beside each other with the lanes between them, large enough for one solid. */
interface Strip extends PartOfQuarter {
  readonly seed: number;
  readonly blocks: readonly Block[];
}

function* stripsOf({ blocks, long, wide }: Quarter): Generator<Strip> {
  let own: Block[] = [];
  let area = 0;
  const strip = (): Strip => {
    const [first, last] = [own[0] as Block, own.at(-1) as Block];
    return { seed: first.seed, blocks: own, along: [first.along[0], last.along[1]], across: first.across };
  };
  for (const block of blocks) {
    const isBeside = own[0]?.across[0] === block.across[0];
    if (own.length > 0 && (!isBeside || block.isSquare || area >= EACH_FOR)) {
      yield strip();
      [own, area] = [[], 0];
    }
    if (block.isSquare) continue;
    own.push(block);
    area += (block.along[1] - block.along[0]) * long * (block.across[1] - block.across[0]) * wide;
  }
  if (own.length > 0) yield strip();
}
