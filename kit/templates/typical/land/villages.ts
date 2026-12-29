import { type ClimateHeld, climateHeldAt } from '../../../../contract/climate-page.ts';
import { type KnownOnPage, usedBetween } from '../../../../contract/known-ground.ts';
import { CELL, PARTS_ACROSS } from '../../../../contract/made.ts';
import { thrown } from '../../../../contract/seeds.ts';
import { partAt } from '../../../../contract/settled.ts';
import type { Tile } from '../../../../contract/tiles.ts';
import type { ExactDate } from '../../../../contract/time/dates.ts';
import { dateOfYear } from '../../../../contract/time/years.ts';
import type { TownPlan } from '../../../../contract/towns.ts';
import type { TypicalGround } from '../../../../contract/typical.ts';
import { suitedIn, type TownHere, takenBy } from '../town/town.ts';
import { cellsUnder, rulesForVillages, sharesOf, type ToFindLand, yearTold } from './here.ts';
import { sideOf, type VillageThere, villagesIn } from './land.ts';
import { PARTS_USED, settledOver, type UsedOverYears, usedBy } from './uses.ts';

/*
 * The villages between the fields, told as towns are. So their streets, houses and trees follow by the same rules as those
 * of the towns that somebody has told of.
 *
 * A village lies where the rules lay it out, and it is there as long as the maps say that enough of the ground round it was
 * used (`land.ts`). That is worked out for all years at once. So its first day is the same on every page, and its houses stay
 * as they are whatever the date that somebody comes from.
 *
 * A town keeps the streets that it began with. A village does not: once people come to live in another way, it is laid out
 * anew. From then on it is told as another town at the same place.
 */

/** What it goes by. */
export interface ToFindVillages extends ToFindLand {
  readonly radius: number;
}

/** The ground of a village may reach into a part by so many metres more than the village does, as houses stick out of it. */
const STICKS_OUT = 30;

const FOUND = new WeakMap<KnownOnPage, Map<string, readonly (readonly TownHere[])[]>>();
/** The villages of so many pieces are kept. A picture shows a few of them, and each is asked for anew every few years. */
const KEPT = 32;

/** The villages that ever reached into each part of a piece of the level `CELL`, part by part as `contract/made.ts` counts them. */
export function villagesInParts(tile: Tile, by: ToFindVillages): readonly (readonly TownHere[])[] {
  const kept = FOUND.get(by.known) ?? new Map<string, readonly (readonly TownHere[])[]>();
  FOUND.set(by.known, kept);
  const word = `${by.rules.seed} ${by.radius} ${tile.face} ${tile.x} ${tile.y}`;
  const known = kept.get(word);
  if (known) return known;
  const found = villagesOf(tile, by);
  if (kept.size >= KEPT) kept.delete(kept.keys().next().value as string);
  kept.set(word, found);
  return found;
}

function villagesOf(tile: Tile, by: ToFindVillages): readonly (readonly TownHere[])[] {
  const { rules, radius, known } = by;
  const parts = Array.from({ length: PARTS_ACROSS * PARTS_ACROSS }, (): TownHere[] => []);
  const { land } = rules;
  const villages = land && rules.towns ? rulesForVillages(land, known, tile) : -1;
  const over = land && villages >= 0 ? usedOverYears(tile, rules, by) : undefined;
  if (!land || !over) return parts;
  const wide = sideOf(radius) / 2 ** CELL;
  const [left, low] = [tile.x * wide, tile.y * wide];
  const part = wide / PARTS_ACROSS;
  const all = villagesIn(
    { rules: land, seed: rules.seed, radius, villages },
    tile.face,
    [left, low, left + wide, low + wide],
    (place, seed) => settledOver(over, place, seed),
  );
  for (const village of all) {
    const { onFace, reach } = village;
    const [across, up] = [onFace[0] - left, onFace[1] - low];
    const [first, last] = partsAlong(across, reach + STICKS_OUT, part);
    const [bottom, top] = partsAlong(up, reach + STICKS_OUT, part);
    if (first > last || bottom > top) continue;
    const here = laidAnew(asTown(village, over.years[0] as number, by), rules.towns?.plans ?? []);
    for (let y = bottom; y <= top; y += 1) {
      for (let x = first; x <= last; x += 1) (parts[y * PARTS_ACROSS + x] as TownHere[]).push(...here);
    }
  }
  return parts;
}

/** The first and the last part that something reaches into along one side of the piece. */
function partsAlong(at: number, reach: number, part: number): readonly [number, number] {
  return [
    Math.max(0, Math.floor((at - reach) / part)),
    Math.min(PARTS_ACROSS - 1, Math.floor((at + reach) / part)),
  ];
}

/** How much of the ground was used round a piece at each date that a map tells of. */
function usedOverYears(tile: Tile, { land }: TypicalGround, by: ToFindVillages): UsedOverYears | undefined {
  const { known, yearZero } = by;
  const dates = known.used.dates.map(({ date }) => date);
  const [first] = dates;
  const across = first && usedBetween(known, first)?.across;
  const cells = across === undefined ? undefined : cellsUnder(tile, across);
  if (!land || !cells || across === undefined || dates.length < 2) return undefined;
  const used = dates.map((date) => usedBetween(known, date));
  return {
    years: dates.map((date) => yearTold(date, yearZero)),
    map: [across, cells.column, cells.row, cells.across],
    cells: Array.from({ length: cells.across * cells.down }, (_, at) => {
      const [column, row] = [cells.column + (at % cells.across), cells.row + Math.floor(at / cells.across)];
      return used.map((then) => {
        if (!then) return 0;
        const [farmed, , grazed] = sharesOf(land, then, column, row);
        return usedBy(farmed / PARTS_USED, grazed / PARTS_USED);
      });
    }),
  };
}

/** A place is told to one part in so many of a degree. That is some tenths of a metre. */
const OF_A_DEGREE = 1e6;

function asTown(
  { at, reach, seed, from, until }: VillageThere,
  firstYear: number,
  { known, climate, yearZero }: ToFindVillages,
): TownHere {
  const dayOf = (year: number) => dateOfYear(year, yearZero).day;
  const founded = dayOf(from ?? firstYear);
  const wide = Math.round(reach);
  const left = until === undefined ? undefined : Math.max(founded + 2, dayOf(until));
  const place = at.map(
    (degrees) => Math.round(degrees * OF_A_DEGREE) / OF_A_DEGREE,
  ) as unknown as TownHere['at'];
  return {
    at: place,
    grew: [
      [founded, wide],
      ...(left === undefined
        ? []
        : ([
            [left - 1, wide],
            [left, 0],
          ] as const)),
    ],
    seed,
    region: known.towns ? partAt(known.towns, place) : '',
    climate: climateOf(climate, { day: founded, nanoseconds: 0 }, place),
    isVillage: true,
  };
}

/** The seed of how long it takes a village to do as others do, and the most days that this takes. */
const [WAITS, LONGEST_WAIT] = [31, 45_000] as const;

/** A village as one town after the other, each with the plan that is taken for it in its time. */
function laidAnew(village: TownHere, plans: readonly TownPlan[]): readonly TownHere[] {
  const { grew, seed } = village;
  const [[founded, reach]] = grew as readonly [readonly [number, number]];
  const left =
    grew.at(-1)?.[1] === 0 ? (grew.at(-1) as readonly [number, number])[0] : Number.POSITIVE_INFINITY;
  const suited = suitedIn(plans, village);
  const waits = Math.floor(LONGEST_WAIT * thrown(seed, WAITS));
  const turns = new Set(suited.flatMap(({ days: { from, to } }) => [from, to]));
  const days = [...turns]
    .filter((day) => day > founded && day + waits < left)
    .sort((one, other) => one - other);
  let plan = takenBy(village, suited, founded);
  const begins = [founded];
  for (const day of days) {
    const next = takenBy(village, suited, day);
    if (next === plan) continue;
    plan = next;
    begins.push(day + waits);
  }
  return begins.map((from, nth): TownHere => {
    const until = begins[nth + 1] ?? left;
    const ends =
      until === Number.POSITIVE_INFINITY
        ? []
        : ([
            [until - 1, reach],
            [until, 0],
          ] as const);
    return { ...village, grew: [[from, reach], ...ends] };
  });
}

/** A village keeps the climate in which it was founded. Else its old houses would turn into others whenever that changes. */
function climateOf(climate: ClimateHeld | undefined, on: ExactDate, at: TownHere['at']): TownHere['climate'] {
  if (!climate) return { coldest: 0, warmest: 0, rain: 0 };
  const { coldest, warmest, rain } = climateHeldAt(climate, on, at);
  return { coldest: Math.round(coldest), warmest: Math.round(warmest), rain: Math.round(rain) };
}
