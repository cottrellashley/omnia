import { type ClimateHeld, climateHeldAt } from '../../../../contract/climate-page.ts';
import {
  type KnownOnPage,
  knownAt,
  type UsedBetween,
  usedBetween,
} from '../../../../contract/known-ground.ts';
import type { LandUse, WorkedLand } from '../../../../contract/land.ts';
import type { LandMade } from '../../../../contract/made.ts';
import type { Pair } from '../../../../contract/places.ts';
import { pairOf } from '../../../../contract/plane.ts';
import { partAt } from '../../../../contract/settled.ts';
import { directionIn, type Tile } from '../../../../contract/tiles.ts';
import type { ExactDate } from '../../../../contract/time/dates.ts';
import { yearOf } from '../../../../contract/time/years.ts';
import type { TypicalGround } from '../../../../contract/typical.ts';
import { suitedTo } from '../../../typical.ts';
import { type CellOfLand, COMES_WITHIN, type LandHere, PARTS_USED } from './uses.ts';

/*
 * What the maps of the known ground say of the land under a piece of a globe: how much of it people farmed and grazed, and
 * which of the ways to work it they knew there.
 *
 * It becomes a part of the name of each page of that ground. So the page can lay out the fields from its name alone.
 */

/** What it goes by. */
export interface ToFindLand {
  readonly rules: TypicalGround;
  readonly known: KnownOnPage;
  readonly climate?: ClimateHeld | undefined;
  /** The day on which the year 0 begins. */
  readonly yearZero: number;
}

/** The villages of a piece reach for their neighbours, and those lie no further from it than so much of its width. */
const BESIDE = 0.27;
/** The rim of a piece is looked at in so many places each way. */
const PLACES = 5;
/** Further from the equator than this nobody works any land, in degrees. */
const FURTHEST_FIELD = 80;
/** A way to work the land is known where the climate suits it at least so well. */
const SUITS_FROM = 0.5;
/** A year is told so exactly. */
const PARTS_OF_A_YEAR = 100;

/** The land of a piece of the level `CELL` at a date, or nothing where nobody works any of it in all the years round that. */
export function landMadeOn(tile: Tile, when: ExactDate, by: ToFindLand): Omit<LandMade, 'on'> | undefined {
  const { rules, known, yearZero } = by;
  const { land, kinds } = rules;
  const used = usedBetween(known, when);
  if (!land || !used) return undefined;
  const villages = rulesForVillages(land, known, tile);
  const cells = cellsUnder(tile, used.across);
  if (villages < 0 || !cells) return undefined;
  const { column, row, across, down } = cells;
  const years = [used.from, used.to].map((date) => yearTold(date, yearZero)) as [number, number];
  const all = Array.from({ length: across * down }, (_, at) => {
    return cellOf(land, used, years, by, column + (at % across), row + Math.floor(at / across));
  });
  if (all.every(([farmed, later, grazed, last]) => farmed + later + grazed + last === 0)) return undefined;
  const barren = known.used.notOn.flatMap((name) => {
    const which = kinds.findIndex((kind) => kind.name === name);
    return which < 0 ? [] : [which];
  });
  const map = [used.across, column, row, across] as const;
  const [from, until] = years;
  const year = Math.min(until, Math.max(from, yearTold(when, yearZero)));
  const gone = until > from ? (year - from) / (until - from) : 0;
  const now = all.map(([farmed, later, grazed, last, ...uses]): CellOfLand => {
    const [field, pasture] = [farmed + gone * (later - farmed), grazed + gone * (last - grazed)].map(
      Math.round,
    );
    return [field, field, pasture, pasture, ...uses] as unknown as CellOfLand;
  });
  const told = (years: LandHere['years'], cells: readonly CellOfLand[]) => {
    return JSON.stringify({ years, villages, map, cells, barren } satisfies LandHere);
  };
  return { inYears: told(years, all), onDate: told([year, year], now) };
}

/** Which of the rules for the villages goes for a piece, by its place in the list, or -1 where none does. */
export function rulesForVillages(
  { villages }: Pick<WorkedLand, 'villages'>,
  { towns }: Pick<KnownOnPage, 'towns'>,
  tile: Tile,
): number {
  const part = towns ? partAt(towns, pairOf(directionIn(tile, 0.5, 0.5))) : '';
  return villages.findIndex(({ parts }) => parts.includes(part));
}

export function yearTold(date: ExactDate, yearZero: number): number {
  return Math.round(yearOf(date, yearZero) * PARTS_OF_A_YEAR) / PARTS_OF_A_YEAR;
}

/** Some cells of a map that lie side by side. */
export interface Cells {
  readonly column: number;
  readonly row: number;
  readonly across: number;
  readonly down: number;
}

/** The cells whose middles lie round all places of a piece, and round those a little beside it. */
export function cellsUnder(tile: Tile, across: number): Cells | undefined {
  const [middle] = pairOf(directionIn(tile, 0.5, 0.5));
  let [west, east, south, north] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let place = 0; place < PLACES * PLACES; place += 1) {
    const [x, y] = [place % PLACES, Math.floor(place / PLACES)].map((at) => {
      return (at / (PLACES - 1)) * (1 + 2 * BESIDE) - BESIDE;
    }) as [number, number];
    const [longitude, latitude] = pairOf(directionIn(tile, x, y));
    // The piece may lie on both sides of the line where the longitudes begin again.
    const near = longitude + 360 * Math.round((middle - longitude) / 360);
    [west, east] = [Math.min(west, near), Math.max(east, near)];
    [south, north] = [Math.min(south, latitude), Math.max(north, latitude)];
  }
  if (Math.max(-south, north) > FURTHEST_FIELD) return undefined;
  const cellAt = (degrees: number) => Math.floor((degrees / 360) * across - 0.5);
  const [column, last] = [cellAt(west + 180), cellAt(east + 180) + 1];
  const [row, lowest] = [cellAt(90 - north), cellAt(90 - south) + 1];
  return { column, row, across: last - column + 1, down: lowest - row + 1 };
}

/** The shares of a cell that are farmed at the start and at the end of a stretch, and then those that are grazed. */
export function sharesOf(
  { farmed, grazed }: Pick<WorkedLand, 'farmed' | 'grazed'>,
  used: UsedBetween,
  column: number,
  row: number,
): [number, number, number, number] {
  const inParts = (kind: string) =>
    used.shareIn(kind, column, row).map((share) => Math.round(PARTS_USED * share));
  return [...inParts(farmed), ...inParts(grazed)] as [number, number, number, number];
}

function cellOf(
  { farmed, grazed, uses }: WorkedLand,
  used: UsedBetween,
  years: LandHere['years'],
  { known, climate }: ToFindLand,
  column: number,
  row: number,
): CellOfLand {
  const shares = sharesOf({ farmed, grazed }, used, column, row);
  if (shares.every((share) => share === 0)) return shares;
  const longitude = ((column + 0.5) / used.across) * 360 - 180;
  const middle: Pair = [
    longitude - 360 * Math.round(longitude / 360),
    90 - ((row + 0.5) / used.across) * 360,
  ];
  const part = known.towns ? partAt(known.towns, middle) : '';
  const there =
    knownAt(known, used.from, middle)?.climate ?? (climate && climateHeldAt(climate, used.from, middle));
  const goes = ({ parts, from = -Infinity, until = Infinity, ...suits }: LandUse) => {
    if (!parts.includes(part) || (there && suitedTo(suits, there) < SUITS_FROM)) return false;
    return from - COMES_WITHIN < years[1] && until + COMES_WITHIN > years[0];
  };
  return [...shares, ...uses.flatMap((use, which) => (goes(use) ? [which] : []))];
}
