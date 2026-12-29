import { type ClimateHeld, climateHeldAt } from '../../../../contract/climate-page.ts';
import type { ClimateHere } from '../../../../contract/climates.ts';
import { dot } from '../../../../contract/directions.ts';
import { CELL, PARTS_ACROSS, type TownsMade } from '../../../../contract/made.ts';
import { compassAt, offsetOf, pairOf } from '../../../../contract/plane.ts';
import { type Settled, settledNear, type TownsOnPage } from '../../../../contract/settled.ts';
import { directionIn, pixelAt, TILE_PIXELS, type Tile } from '../../../../contract/tiles.ts';
import { type Days, furthestIn, type TownHere } from './town.ts';

/*
 * Which towns reach into a piece of a globe, and what a page of its ground has to know of each of them.
 *
 * Somebody has told where the towns were (`contract/settled.ts`). Here each gets its climate, and its years become days. All
 * of that goes into the name of every page of the ground that the town reaches. So a page can be made from its name alone,
 * and where no town ever came, no date gives the ground another name.
 */

/** The towns that reach into a part of the ground, as the name of a page carries them. */
export interface TownsHere extends Days {
  /** The one that reached furthest comes first. */
  readonly all: readonly TownHere[];
}

/** What the towns of a piece are worked out from. */
export interface ToFindTowns {
  /** The towns that may reach there, the one that reached furthest first. */
  readonly settled: readonly Settled[];
  readonly radius: number;
  readonly climate?: ClimateHeld | undefined;
  /** The first day of a year, as exact dates count them. */
  readonly dayOf: (year: number) => number;
  /** The villages that ever reached into each part, part by part. */
  readonly villages: readonly (readonly TownHere[])[];
}

/** A house at the edge of a town may stick out so far, in metres. */
export const STICKS_OUT = 30;

/** The most towns that one part of the ground is told of, and a whole piece. Only the edges of the least of them are missed. */
const [MOST_IN_A_PART, MOST_IN_ALL] = [6, 24] as const;

/** The towns that may ever have reached into a piece of the level `CELL`, the one that reached furthest first. */
export function settledRound(towns: TownsOnPage, radius: number, piece: Tile): readonly Settled[] {
  const middle = pairOf(directionIn(piece, 0.5, 0.5));
  return settledNear(towns, radius, middle, 0.75 * pixelAt(radius, CELL) * TILE_PIXELS + STICKS_OUT);
}

/**
 * The towns that reach into a piece of the level `CELL` at any time in some days, or nothing where none does. A part is told
 * of every town that ever reached into it, once one of them is there. So whoever lays them out can see which came first. After
 * those come the villages that are there in these days.
 */
export function townsInParts(tile: Tile, days: Days, given: ToFindTowns): TownsMade | undefined {
  const { settled, radius, villages } = given;
  const near = settled.map((town) => {
    const here = asHere(town, given);
    const now = furthestIn(here, days);
    const ever = here.grew.reduce((most, [, reach]) => Math.max(most, reach), 0);
    return {
      here,
      now: now > 0 ? now + STICKS_OUT : 0,
      ever: ever + STICKS_OUT,
      compass: compassAt(town.at),
    };
  });
  // Nothing of a part lies further from its middle than this.
  const half = (0.75 * pixelAt(radius, CELL) * TILE_PIXELS) / PARTS_ACROSS;
  const inWords = (all: readonly TownHere[]) => {
    return JSON.stringify({ ...days, all } satisfies TownsHere);
  };
  const hereOf = (all: typeof near) => all.map(({ here }) => here);
  const met = new Set<(typeof near)[number]>();
  const words = new Map<string, number>();
  const inTowns: string[] = [];
  const texts = Array.from({ length: PARTS_ACROSS * PARTS_ACROSS }, (_, part): string => {
    const [x, y] = [part % PARTS_ACROSS, Math.floor(part / PARTS_ACROSS)];
    const middle = directionIn(tile, (x + 0.5) / PARTS_ACROSS, (y + 0.5) / PARTS_ACROSS);
    let isAnyThere = false;
    const there = near.filter(({ now, ever, compass }) => {
      if (dot(compass.up, middle) < BESIDE_THE_GLOBE) return false;
      const [right, up] = offsetOf(compass, middle, radius);
      const far = Math.max(0, Math.sqrt(right * right + up * up) - half);
      if (now > 0 && far < now) isAnyThere = true;
      return far < ever;
    });
    const towns = isAnyThere ? hereOf(there) : [];
    const small = (villages[part] ?? []).filter((village) => furthestIn(village, days) > 0);
    if (towns.length + small.length === 0) return '';
    const text = inWords([...towns, ...small].slice(0, MOST_IN_A_PART));
    if (!isAnyThere) return text;
    for (const town of there) met.add(town);
    inTowns.push(text);
    return text;
  });
  // Those with a town come first. So whoever asks for more than one part sees whether any of them has one.
  for (const text of [...inTowns, ...texts]) if (text && !words.has(text)) words.set(text, words.size + 1);
  if (words.size === 0) return undefined;
  const all = near.filter((town) => met.has(town)).slice(0, MOST_IN_ALL);
  return {
    parts: Uint16Array.from(texts, (text) => words.get(text) ?? 0),
    texts: [inWords(hereOf(all)), ...words.keys()],
    withTowns: new Set(inTowns).size,
  };
}

/** A place whose way out of the globe leans away from that of a town by more than this has no place on its sheet. */
const BESIDE_THE_GLOBE = 0.5;

/** A place is told to one part in so many of a degree. That is some tenths of a metre. */
const OF_A_DEGREE = 1e6;

function asHere({ at, grew, chance, part }: Settled, { climate, dayOf }: ToFindTowns): TownHere {
  const told = grew.map(({ year, reach }) => [Math.floor(dayOf(year)), Math.round(reach)] as const);
  // Where it stays as it is from one year to the next and on to the one after, the one between says nothing.
  const needed = told.filter(([, reach], nth) => {
    return reach !== told[nth - 1]?.[1] || reach !== (told[nth + 1]?.[1] ?? reach);
  });
  const [longitude, latitude] = at;
  return {
    at: [Math.round(longitude * OF_A_DEGREE) / OF_A_DEGREE, Math.round(latitude * OF_A_DEGREE) / OF_A_DEGREE],
    grew: needed,
    // A seed is a whole number. What a town has of its own is told to one part in 2 ** 24.
    seed: Math.round(chance * 2 ** 24),
    region: part,
    climate: climateOf(at, told, climate),
  };
}

/** A climate for a globe of which nobody knows any. */
const NO_CLIMATE: ClimateHere = { coldest: 0, warmest: 0, rain: 0 };

/**
 * A town keeps one climate for all its time: the one that it had when it reached furthest. Else its old houses would turn
 * into others whenever the climate changes a little.
 */
function climateOf(at: Settled['at'], grew: TownHere['grew'], climate: ClimateHeld | undefined): ClimateHere {
  if (!climate) return NO_CLIMATE;
  const [day] = grew.reduce((most, one) => (one[1] > most[1] ? one : most), grew[0] ?? [0, 0]);
  const { coldest, warmest, rain } = climateHeldAt(climate, { day, nanoseconds: 0 }, at);
  return { coldest: Math.round(coldest), warmest: Math.round(warmest), rain: Math.round(rain) };
}
