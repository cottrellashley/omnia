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
import { sizeOfHouses } from '../sets.ts';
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
  roomFor,
  STEEPEST,
  stylesOf,
  type UnderHouses,
} from './solids.ts';
import { type Days, type Suited, suitedIn, type Town, whenWithin } from './town.ts';

/*
 * The houses of a town put together, some of them as one solid. They stand for the houses in a picture in which one house is
 * too small to be seen: first for some houses in a row, then for some blocks, and from furthest up for four times as many.
 *
 * Nobody works out all houses of a city for that. A few plots say what stands in a part of a quarter: how much of it has a
 * roof, how deep and how high its houses are, and in which colours. Its solids have as much roof as all of its houses
 * together, and each has the colours of one of them. So from further up a town is as dense and as light as from close by.
 */

/**
 * The finest of them stand for the houses on so many square metres of plots. A tile of the level that they lie on is up to
 * 0.37 square kilometres large, and its page has room for 512. A town that never grew large has smaller ones: as many as this
 * for all the ground that it ever reached, down to the least.
 */
const EACH_FOR = { most: 700, least: 175, inTown: 1_200 } as const;
/** So many of them lie beside each other in a part of a row that is looked at as one. */
const TOGETHER = 4;
/** Two rows whose backs lie nearer to each other than this, in metres, are one solid. */
const YARD = 6;
/** What a solid stands for is looked at in so many places, and what has only a few plots at each of them. */
const [LOOKS, FEW] = [3, 8] as const;

/** The seeds of the order in which the rows of a strip are left out, their houses, and their places. */
const [LEFT_OUT, HOUSES, PLACES] = [41, 42, 43] as const;

/**
 * The solids that stand for the houses of a town, made coarser so many times. They are those whose middle lies in a tile, and
 * which stand there at any time in some days.
 */
export function solidsOnTile(coarser: number) {
  return (rules: TypicalTowns, laid: TownLaid, on: OnTile, under: UnderHouses, asked: Days) => {
    return solidsOf(rules, laid, { on, under, asked, coarser });
  };
}

interface ToStand {
  readonly on: OnTile;
  readonly under: UnderHouses;
  readonly asked: Days;
  readonly coarser: number;
}

function* solidsOf(
  rules: TypicalTowns,
  laid: TownLaid,
  { on, under, asked, coarser }: ToStand,
): Generator<HouseMade> {
  const { town } = laid;
  const [suited, styles] = [suitedIn(rules.houses, town.of), stylesOf(rules)];
  // What is made coarser once more goes twice as far to every side.
  const each = eachFor(town) * 4 ** (coarser - 1);
  for (const quarter of laid.quartersIn(boxOf(town, on.tile, 0))) {
    const strips = coarser === 1 ? stripsOf(quarter, TOGETHER * each) : bandsOf(quarter, Math.sqrt(each));
    for (const strip of strips) {
      const middle = middleOf(quarter, strip);
      const way = town.wayOf(middle);
      const at = on.inTile(way);
      if (!at || at[0] < 0 || at[1] < 0 || at[0] >= 1 || at[1] >= 1 || !under.isOpen(way, at, 0)) continue;
      const rows = rowsOfStrip(town, quarter, strip);
      const goes = under.goesOn?.(way) ?? Number.POSITIVE_INFINITY;
      for (const { from, to: left } of whenWithin(town.of, needsFor(laid.town, quarter, strip))) {
        const to = Math.min(left, goes);
        if (from >= asked.to || to <= Math.max(from, asked.from)) continue;
        // One day tells of the whole time. From so far up nobody sees one house make room for the next.
        const day = Math.min(to - 1, Math.max(from + 1, (asked.from + asked.to) / 2));
        const looked = rows.map((row) => lookedAt(row, { town, quarter, suited, styles, day }));
        for (const [nth, one] of partsOf(quarter, strip, looked, each).entries()) {
          const made = asMade(one, quarter, { town, on, under, coarser });
          if (made) yield { ...made, from, to, chance: thrown(seedIn(strip.seed, LEFT_OUT), nth) };
        }
      }
    }
  }
}

/** Some blocks beside each other with the lanes between them, and in a band some behind each other too. */
interface Strip extends PartOfQuarter {
  readonly seed: number;
  readonly blocks: readonly Block[];
  readonly isBand: boolean;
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
    const along = [first.along[0], last.along[1]] as const;
    return { seed: first.seed, blocks: own, along, across: first.across, isBand: false };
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

/** Puts whole rows of blocks that lie behind each other together, until they go back about so many metres. */
function* bandsOf(quarter: Quarter, enough: number): Generator<Strip> {
  let own: Strip[] = [];
  const band = (): Strip => {
    const [first, last] = [own[0] as Strip, own.at(-1) as Strip];
    const across = [first.across[0], last.across[1]] as const;
    return { ...first, blocks: own.flatMap(({ blocks }) => blocks), across, isBand: true };
  };
  for (const row of stripsOf(quarter, Number.POSITIVE_INFINITY)) {
    const [first] = own;
    if (first) {
      // The last row of a band may go over by half of itself. One beside the square is shorter, and lies by itself.
      const deep = ((row.across[0] + row.across[1]) / 2 - first.across[0]) * quarter.wide;
      if (deep > enough || !isAsLong(first, row)) {
        yield band();
        own = [];
      }
    }
    own.push(row);
  }
  if (own.length > 0) yield band();
}

function isAsLong({ along: one }: Strip, { along: other }: Strip): boolean {
  return one.every((end, at) => Math.abs(end - (other[at] as number)) < 1e-6);
}

/**
 * The plots of a strip: those with their fronts on its first street, and then those on the other one, if it has two rows. A
 * band has all of its plots in one.
 */
function rowsOfStrip(
  town: Town,
  quarter: Quarter,
  { blocks, isBand }: Strip,
): readonly (readonly RowOfPlots[])[] {
  const ofBlocks = blocks.map((block) => rowsOf(town, quarter, block));
  if (isBand) return [ofBlocks.flat(2)].filter(({ length }) => length > 0);
  return [0, 1].map((nth) => ofBlocks.flatMap((rows) => rows[nth] ?? [])).filter(({ length }) => length > 0);
}

/** What a few of its plots say of a row. All lengths are in metres, and all but `roof` are means. */
interface LookedAt {
  /** How much of its ground lies under a roof, in square metres. */
  readonly roof: number;
  /** Share of the street front occupied by houses, and square metres of plots excluding streets. */
  readonly frontage: number;
  readonly land: number;
  readonly houses: number;
  /** How far the plots go back from the street, how far the houses do, and how far before them the street begins. */
  readonly plots: number;
  readonly deep: number;
  readonly front: number;
  /** How far it is to the houses opposite. */
  readonly street: number;
  readonly isFree: boolean;
  readonly examples: readonly Example[];
}

/** Keep the height and colours of each sampled house together. Half of a sloping roof counts as wall. */
interface Example {
  readonly height: number;
  readonly dress: Uint8Array;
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
    frontage: built * mean(({ plot, leaves }) => 1 - leaves / plot.wide),
    land: row.reduce((area, plots) => area + plots.long * plots.deep, 0),
    houses: many * built,
    plots: (row[0] as RowOfPlots).deep,
    deep: mean(({ deep }) => deep),
    front: mean(({ plot, deep, behind }) => Math.max(0, plot.deep - deep - behind / 2)),
    examples: found.map((house) => {
      const { outline, yard, height } = house;
      const told = { outline, height, ...(yard && { yards: [yard], roofGoesRound: true }) };
      const style = styleOf(house);
      return { height: height + lineOfRoof(told, style.roof).height / 2, dress: dressOfHouse(house, style) };
    }),
    street: mean(({ street }) => street),
    isFree: found.every(({ of }) => of.stands === 'free'),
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
  { seed, along: [left, right], across: [low, high], isBand }: Strip,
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
    const examples = rows.flatMap(({ examples }) => examples);
    const average = mean(({ examples }) => meanHeight(examples));
    const picked = Array.from({ length: many }, (_, part) => {
      const choice = thrown(seedIn(seed, HOUSES), parts.length + part);
      return examples[Math.floor(choice * examples.length)] as Example;
    });
    const skyline = heightsOfParts(average, examples, picked);
    for (const [part, { dress }] of picked.entries()) {
      const strays = room * (thrown(seedIn(seed, PLACES), parts.length) - 0.5);
      const middle = left + ((part + 0.5) / many) * (right - left) + strays;
      parts.push({
        along: [middle - half, middle + half],
        across: [low + from / wide, low + (from + deep) / wide],
        height: skyline[part] as number,
        street: mean(({ street }) => street),
        dress: dressOfAll([dress], [1]),
      });
    }
  };
  const deepOf = ({ isFree, roof, frontage, deep, plots }: LookedAt) => {
    return Math.min(plots, isFree ? deep : roof / (frontage * length));
  };
  const [first, second] = looked;
  if (isBand && first) {
    // A house on every plot still leaves gaps between detached houses. Also keep
    // room for the streets swallowed by a band, split across both dimensions.
    // Shortening the front deepens each part by the same factor, keeping its roof.
    const plots = Math.sqrt(Math.min(1, first.land / (length * across)));
    const deep = Math.min(across, first.roof / (first.frontage * plots * length));
    put([first], (across - deep) / 2, deep, across);
    return parts;
  }
  if (first && second && !first.isFree && !second.isFree) {
    const frontage = Math.max(first.frontage, second.frontage);
    const deep = Math.min(across, (first.roof + second.roof) / (frontage * length));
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

type Height = Pick<Example, 'height'>;

function meanHeight(houses: readonly Height[]): number {
  return houses.reduce((sum, one) => sum + one.height, 0) / houses.length;
}

/**
 * Each equal strip of roof follows the house that gives it its colours. Shift their heights towards the highest or
 * lowest sample until the row has its old mean, weighted by roof area. Even one solid keeps the volume of the row.
 */
export function heightsOfParts(
  average: number,
  samples: readonly Height[],
  picked: readonly Height[],
): number[] {
  const middle = meanHeight(picked);
  const heights = samples.map(({ height }) => height);
  const end = middle < average ? Math.max(...heights) : Math.min(...heights);
  const scale = middle === end ? 0 : (end - average) / (end - middle);
  return picked.map(({ height }) => average + scale * (height - middle));
}

/** The colours are those of the houses, painted on a solid with a flat roof. */
const PLAIN = { roof: { shape: 'flat' } } as const;

/** Where streets wind, a solid has a corner every so many metres along its street, but no more than this many. */
const [EACH, MOST_CORNERS] = [35, 3] as const;

function asMade(
  { along: [left, right], across: [low, high], height, street, dress }: Together,
  { placeOf, plan: { winds }, long }: Quarter,
  { town, on, under, coarser }: Omit<ToStand, 'asked'> & { readonly town: Town },
): Omit<HouseMade, 'from' | 'to' | 'chance'> | undefined {
  const steps = winds === 0 ? 1 : Math.min(MOST_CORNERS, Math.ceil(((right - left) * long) / EACH));
  const side = (across: number) => {
    return Array.from({ length: steps + 1 }, (_, at) =>
      placeOf(left + (at / steps) * (right - left), across),
    );
  };
  const round = [...side(low), ...side(high).reverse()];
  const line = areaOf(round) > 0 ? round : round.reverse();
  // A long row can run well out to sea even when the middle of its strip lies on land.
  const middle = placeOf((left + right) / 2, (low + high) / 2);
  const way = town.wayOf(middle);
  const at = on.inTile(way);
  if (!at || !under.isOpen(way, at, roomFor(middle, line))) return undefined;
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
    size: stepOfSize(sizeOfHouses(coarser)),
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
