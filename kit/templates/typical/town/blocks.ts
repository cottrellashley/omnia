import type { Style } from '../../../../contract/buildings.ts';
import { stepOfSize } from '../../../../contract/lives.ts';
import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import type { TypicalHouse, TypicalTowns } from '../../../../contract/towns.ts';
import { dressOfAll } from '../../building/dress.ts';
import { lineOfRoof, solidOn } from '../../building/from-recipe.ts';
import { bytesOf, UNSEEN } from '../../building/packed.ts';
import { areaOf, planOf } from '../../building/polygon.ts';
import { placedIn } from '../placed.ts';
import { ROW_COUNTS } from '../sets.ts';
import { type Shaped, shapeOf } from './houses.ts';
import { type Block, middleOf, type PartOfQuarter, type Quarter, type TownLaid } from './plan.ts';
import { housesOn, type Plot, type RowOfPlots, rowsOf } from './plots.ts';
import {
  boxOf,
  dressOfHouse,
  type HouseMade,
  inShade,
  looksSouth,
  type OnTile,
  OVER_ROOFS,
  STEEPEST,
  stylesOf,
  type UnderHouses,
} from './solids.ts';
import { type Days, type Suited, suitedIn, type Town, whenWithin } from './town.ts';

/*
 * The houses of a town put together, a row of them as one solid. They stand for the houses in a picture in which one house
 * is too small to be seen.
 *
 * Nobody works out all houses of a city for that. A few plots of each row say what stands in it: how much of the row has a
 * roof, how deep and how high its houses are, and in which colours. The solids of a row have as much roof as all of its houses
 * together, and each has the colours of one of them. So from further up a town is as dense and as light as from close by.
 */

/**
 * One solid stands for the houses on so many square metres of plots. A tile of the level that they lie on is up to 1.5 square
 * kilometres large, and its page has room for 512. So a town that never grew large has smaller ones: as many as this for all
 * the ground that it ever reached, down to the least.
 */
const EACH_FOR = { most: 2_800, least: 700, inTown: 300 } as const;
/** Two rows whose backs lie nearer to each other than this, in metres, are one solid. */
const YARD = 6;
/** A row is looked at in so many places, and one with only a few plots at each of them. */
const [LOOKS, FEW] = [3, 8] as const;

/** The seeds of the order in which the rows of a strip are left out, where a page has no room for all, of their colours and of
 * their places. */
const [LEFT_OUT, COLOURS, PLACES] = [41, 42, 43] as const;

/** The rows of houses of a town whose middle lies in a tile, and which stand there at any time in some days. */
export function* rowsOnTile(
  rules: TypicalTowns,
  laid: TownLaid,
  on: OnTile,
  under: UnderHouses,
  asked: Days,
): Generator<HouseMade> {
  const { town } = laid;
  const [suited, styles] = [suitedIn(rules.houses, town.of), stylesOf(rules)];
  const each = eachFor(town);
  for (const quarter of laid.quartersIn(boxOf(town, on.tile, 0))) {
    for (const strip of stripsOf(quarter, 2 * each)) {
      const middle = middleOf(quarter, strip);
      const way = town.wayOf(middle);
      const at = on.inTile(way);
      if (!at || at[0] < 0 || at[1] < 0 || at[0] >= 1 || at[1] >= 1 || !under.isOpen(way, at)) continue;
      const rows = rowsOfStrip(town, quarter, strip);
      for (const { from, to } of whenWithin(town.of, needsFor(laid.town, quarter, strip))) {
        if (from >= asked.to || to <= asked.from) continue;
        // One day tells of the whole time. From so far up nobody sees one house make room for the next.
        const day = Math.min(to - 1, Math.max(from + 1, (asked.from + asked.to) / 2));
        const looked = rows.map((row) => lookedAt(row, { town, quarter, suited, styles, day }));
        for (const [nth, one] of partsOf(quarter, strip, looked, each).entries()) {
          const made = asMade(one, quarter, { town, on, under });
          if (made) yield { ...made, from, to, chance: thrown(seedIn(strip.seed, LEFT_OUT), nth) };
        }
      }
    }
  }
}

/** Some blocks beside each other with the lanes between them. */
interface Strip extends PartOfQuarter {
  readonly seed: number;
  readonly blocks: readonly Block[];
}

function eachFor({ of: { grew } }: Town): number {
  const furthest = grew.reduce((most, [, reach]) => Math.max(most, reach), 0);
  const { most, least, inTown } = EACH_FOR;
  return Math.min(most, Math.max(least, (Math.PI * furthest * furthest) / inTown));
}

/** How far the town has to reach until the first plots of a strip lie within it. */
function needsFor(town: Town, { placeOf }: Quarter, { along, across }: PartOfQuarter): number {
  const [first, last] = [along[0], along[1]];
  const ways = [first, (first + last) / 2, last];
  const [low, high] = [across[0], across[1]];
  return Math.min(
    ...ways.flatMap((way) => [low, (low + high) / 2, high].map((back) => town.needs(placeOf(way, back)))),
  );
}

/** Puts blocks that lie beside each other together, until they have so many square metres. */
function* stripsOf({ blocks, long, wide }: Quarter, enough: number): Generator<Strip> {
  let own: Block[] = [];
  let area = 0;
  const strip = (): Strip => {
    const [first, last] = [own[0] as Block, own.at(-1) as Block];
    return { seed: first.seed, blocks: own, along: [first.along[0], last.along[1]], across: first.across };
  };
  for (const block of blocks) {
    const isBeside = own[0]?.across[0] === block.across[0];
    if (own.length > 0 && (!isBeside || block.isSquare || area >= enough)) {
      yield strip();
      [own, area] = [[], 0];
    }
    if (block.isSquare) continue;
    own.push(block);
    area += (block.along[1] - block.along[0]) * long * (block.across[1] - block.across[0]) * wide;
  }
  if (own.length > 0) yield strip();
}

/** The plots of a strip: those with their fronts on its first street, and then those on the other one, if it has two rows. */
function rowsOfStrip(town: Town, quarter: Quarter, { blocks }: Strip): readonly (readonly RowOfPlots[])[] {
  const ofBlocks = blocks.map((block) => rowsOf(town, quarter, block));
  return [0, 1].map((nth) => ofBlocks.flatMap((rows) => rows[nth] ?? [])).filter(({ length }) => length > 0);
}

/** What a few of its plots say of a row. All lengths are in metres, and all but `roof` are means. */
interface LookedAt {
  /** How much of its ground lies under a roof, in square metres. */
  readonly roof: number;
  /** How many of its plots have a house, as a share, and how many houses that makes. */
  readonly built: number;
  readonly houses: number;
  /** How far the plots go back from the street, how far the houses do, and how far before them the street begins. */
  readonly plots: number;
  readonly deep: number;
  readonly front: number;
  /** Half of a roof that slopes counts as wall. */
  readonly height: number;
  /** How far it is to the houses opposite. */
  readonly street: number;
  readonly isFree: boolean;
  readonly dresses: readonly Uint8Array[];
}

interface ToLook {
  readonly town: Town;
  readonly quarter: Quarter;
  readonly suited: readonly Suited<TypicalHouse>[];
  readonly styles: ReadonlyMap<string, Style>;
  readonly day: number;
}

function lookedAt(
  row: readonly RowOfPlots[],
  { town, quarter, suited, styles, day }: ToLook,
): LookedAt | undefined {
  const many = row.reduce((sum, { many }) => sum + many, 0);
  const looks = many <= FEW ? many : LOOKS;
  const found = Array.from({ length: looks }, (_, look) => {
    const plot = plotIn(row, Math.floor(((look + 0.5) / looks) * many));
    const [house] = housesOn(town, plot, suited, { from: day, to: day });
    return house && shapeOf(quarter, plot, house, styles);
  }).flatMap((house) => house ?? []);
  if (found.length === 0) return undefined;
  const mean = (told: (house: Shaped) => number) => {
    return found.reduce((sum, house) => sum + told(house), 0) / found.length;
  };
  const built = found.length / looks;
  const styleOf = ({ of }: Shaped) => styles.get(of.style) as Style;
  return {
    roof:
      many *
      built *
      mean(({ outline, yard }) => {
        return Math.abs(areaOf(outline)) - (yard ? Math.abs(areaOf(yard)) : 0);
      }),
    built,
    houses: many * built,
    plots: (row[0] as RowOfPlots).deep,
    deep: mean(({ deep }) => deep),
    front: mean(({ plot, deep, behind }) => Math.max(0, plot.deep - deep - behind / 2)),
    height: mean((house) => {
      const { outline, height } = house;
      return height + lineOfRoof({ outline, height }, styleOf(house).roof).height / 2;
    }),
    street: mean(({ street }) => street),
    isFree: found.every(({ of }) => of.stands === 'free'),
    dresses: found.map((house) => dressOfHouse(house, styleOf(house))),
  };
}

function plotIn(row: readonly RowOfPlots[], at: number): Plot {
  let left = at;
  for (const { many, plotAt } of row) {
    if (left < many) return plotAt(left);
    left -= many;
  }
  throw new RangeError(`There is no plot ${at} in this row.`);
}

/** What one solid covers of a strip. */
interface Together extends PartOfQuarter {
  readonly height: number;
  readonly street: number;
  readonly dress: Uint8Array;
}

/** Cuts a strip into the parts that have a solid each, by what stands in its rows. */
function partsOf(
  { long, wide }: Quarter,
  { seed, along: [left, right], across: [low, high] }: Strip,
  looked: readonly (LookedAt | undefined)[],
  each: number,
): Together[] {
  const [length, across] = [(right - left) * long, (high - low) * wide];
  const parts: Together[] = [];
  /** Puts down solids beside each other that cover so many square metres and go so far back, from so far behind a street. */
  const put = (rows: readonly LookedAt[], from: number, deep: number, onPlots: number) => {
    const roof = rows.reduce((sum, row) => sum + row.roof, 0);
    const mean = (told: (row: LookedAt) => number) => {
      return rows.reduce((sum, row) => sum + row.roof * told(row), 0) / roof;
    };
    const houses = rows.reduce((sum, row) => sum + row.houses, 0);
    const many = Math.max(1, Math.round(Math.min(houses, (length * onPlots) / each)));
    const half = Math.min(length, roof / deep) / many / 2 / long;
    // Where little of a row is built on, a solid leaves room. They would all stand in one line in the middle of a quarter.
    const room = (right - left) / many - 2 * half;
    const dresses = rows.flatMap(({ dresses }) => dresses);
    for (let part = 0; part < many; part += 1) {
      const strays = room * (thrown(seedIn(seed, PLACES), parts.length) - 0.5);
      const middle = left + ((part + 0.5) / many) * (right - left) + strays;
      const which = Math.floor(thrown(seedIn(seed, COLOURS), parts.length) * dresses.length);
      parts.push({
        along: [middle - half, middle + half],
        across: [low + from / wide, low + (from + deep) / wide],
        height: mean(({ height }) => height),
        street: mean(({ street }) => street),
        dress: dressOfAll([dresses[which] as Uint8Array], [1]),
      });
    }
  };
  const deepOf = ({ isFree, roof, built, deep, plots }: LookedAt) => {
    return Math.min(plots, isFree ? deep : roof / (built * length));
  };
  const [first, second] = looked;
  if (first && second && !first.isFree && !second.isFree) {
    const built = Math.max(first.built, second.built);
    const deep = Math.min(across, (first.roof + second.roof) / (built * length));
    if (across - deep < YARD) {
      put([first, second], (across - deep) / 2, deep, across);
      return parts;
    }
  }
  for (const [nth, row] of looked.entries()) {
    if (!row) continue;
    const deep = deepOf(row);
    const from = Math.min(row.front, row.plots - deep);
    put([row], nth === 0 ? from : across - from - deep, deep, row.plots);
  }
  return parts;
}

/** The colours are those of the houses, painted on a solid with a flat roof. */
const PLAIN = { roof: { shape: 'flat' } } as const;

/** Where streets wind, a solid has a corner every so many metres along its street, but no more than this many. */
const [EACH, MOST_CORNERS] = [35, 3] as const;

function asMade(
  { along: [left, right], across: [low, high], height, street, dress }: Together,
  { placeOf, plan: { winds }, long }: Quarter,
  { town, on, under }: { readonly town: Town; readonly on: OnTile; readonly under: UnderHouses },
): Omit<HouseMade, 'from' | 'to' | 'chance'> | undefined {
  const steps = winds === 0 ? 1 : Math.min(MOST_CORNERS, Math.ceil(((right - left) * long) / EACH));
  const side = (across: number) => {
    return Array.from({ length: steps + 1 }, (_, at) =>
      placeOf(left + (at / steps) * (right - left), across),
    );
  };
  const round = [...side(low), ...side(high).reverse()];
  const line = areaOf(round) > 0 ? round : round.reverse();
  const at = on.inTile(town.wayOf(placeOf((left + right) / 2, (low + high) / 2)));
  if (!at) return undefined;
  const { sheet, ...place } = placedIn(on.tile, at, on.radius);
  const outline = line.map((corner) => sheet.offsetOf(town.wayOf(corner)));
  const plan = planOf(outline);
  if (!plan) return undefined;
  const ground = under.heightAt(at);
  const lowest = line.reduce((least, corner) => {
    return Math.min(least, under.heightAt(on.inTile(town.wayOf(corner)) ?? at));
  }, ground);
  if (ground - lowest > STEEPEST * Math.sqrt(areaOf(plan.outline))) return undefined;
  const solid = solidOn(plan, { outline, height }, PLAIN, { falls: ground - lowest, chance: 0 });
  const seen = inShade(height, street);
  const isWhole = plan.outline.length === line.length;
  return {
    ...place,
    height: ground,
    size: stepOfSize(ROW_COUNTS),
    own: dress,
    shape: bytesOf(solid, {
      walls: plan.outline.map((_, at) => {
        // A corner that lay in one line with those beside it is not in the plan. Then nobody can say which wall is which.
        const [from, to] = [line[at], line[(at + 1) % line.length]] as [Offset, Offset];
        return !isWhole || looksSouth(from, to) ? seen : UNSEEN;
      }),
      roof: OVER_ROOFS,
    }),
    // A flat roof with so many corners takes fewer faces than it has walls.
    faces: 2 * plan.outline.length,
  };
}
