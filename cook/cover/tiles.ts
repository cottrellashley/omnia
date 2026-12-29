import { sineAndCosine } from '../../contract/angles.ts';
import { goesOver } from '../../contract/change.ts';
import { dot } from '../../contract/directions.ts';
import type { TileEntry } from '../../contract/directory.ts';
import type { Cut, MapOutside } from '../../contract/outside.ts';
import { type PageLink, tilesUnder } from '../../contract/pages.ts';
import type { MapKey } from '../../contract/parts.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { type Outline, timesRound } from '../../contract/shapes.ts';
import { type Direction, directionIn, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import {
  compareDates,
  type ExactDate,
  isDuring,
  nanosecondsInDigits,
  type Stretch,
} from '../../contract/time/dates.ts';
import { type Notches, notchAt, shareGone } from '../../contract/time/notches.ts';
import type { Directory } from '../directory/reader.ts';
import { tilePagesOf } from '../directory/tiles.ts';
import { type OnTheWay, ringsOnTheWay, WHOLE_WAY } from '../globe/growth.ts';
import {
  type Edge,
  edgeBetween,
  edgesOf,
  minus,
  type Ring,
  ringOf,
  sineSquared,
  unit,
} from '../globe/ring.ts';
import { wordOf } from '../map/entries.ts';
import { carriedBy } from '../map/keys.ts';
import type { MapToCut, Sheet } from '../map/sheets.ts';
import { earlier, later } from './areas.ts';
import { tilesPassed } from './passed.ts';

/*
 * What the directory says of the tiles of a map, held against the recipe of the map.
 *
 * Each tile has to have something for every date on which the map is there. Where an outline passes through it, that is
 * a page. Elsewhere it may be a word instead, and the recipe says which: `whole` inside the outlines, and `nothing`
 * outside all of them. So a gap cannot be hidden by the word "nothing".
 *
 * The directory does not say what a page shows. But no page is right both before and after an outline in it has moved, so
 * one that goes on all the same is found as well. The recipe also says whether one goes over into the next, or gives way
 * to it at once.
 */

/** Something that the directory leaves out or says wrongly, of one tile and for some dates. */
export interface TileFault {
  readonly sheet: Sheet;
  readonly tile: Tile;
  readonly dates: Stretch;
  readonly said: string;
}

/** `pieces` says how the lists of the tiles are cut by date, as the outside of the map in the directory has it. */
export async function faultsInTiles(
  directory: Directory,
  cut: MapToCut,
  { pieces }: Pick<MapOutside, 'pieces'> = {},
): Promise<TileFault[]> {
  const { map, lasts, finest, sheets } = cut;
  const read = await tilePagesOf(directory, {
    of: map.of,
    name: map.name,
    finest,
    pieces,
  });
  const pages = read.map(({ from = lasts.from, to = lasts.to, ...page }) => ({
    ...page,
    dates: { from, to },
    tiles: tilesUnder(page.over).filter(({ level }) => level <= finest),
  }));
  return sheets.flatMap((sheet) => {
    const missing = pages.flatMap(({ tiles, dates, fault: said }): TileFault[] => {
      return said === undefined ? [] : tiles.map((tile) => ({ sheet, tile, dates, said }));
    });
    const told = pages.flatMap(({ tiles, dates, entries }) => {
      return entries ? toldBy(entries, tiles, sheet).map((told) => ({ ...told, dates })) : [];
    });
    return [...missing, ...faultsInSheet(cut, sheet, told)];
  });
}

/** A tile that a page has to speak of, with all that the page says of it in one sheet. */
interface Told {
  readonly tile: Tile;
  readonly entries: readonly TileEntry[];
  /** The dates that the page is asked for. */
  readonly dates: Stretch;
}

/** What a page says of each of its tiles. If it speaks of any other, that counts for nothing: nobody looks for it there. */
function toldBy(
  entries: readonly TileEntry[],
  tiles: readonly Tile[],
  { layer, carrier }: Sheet,
): Omit<Told, 'dates'>[] {
  const ofSheet = entries.filter(({ layer: name, plate = NO_PLATE }) => {
    return name === layer.name && plate === carrier;
  });
  const byTile = Map.groupBy(ofSheet, ({ tile }) => wordOf(tile));
  return tiles.map((tile) => ({ tile, entries: byTile.get(wordOf(tile)) ?? [] }));
}

function faultsInSheet(cut: MapToCut, sheet: Sheet, told: readonly Told[]): TileFault[] {
  return [...Map.groupBy(told, ({ tile }) => tile.level)].flatMap(([level, told]) => {
    const entries = told.flatMap(({ entries }) => entries);
    const truth = truthAt(cut, sheet, level, entries);
    return told.flatMap((tile) => faultsInTile(sheet, tile, truth));
  });
}

/** What is true of the tiles of a level at some dates, worked out from the recipe. */
interface Truth {
  /** Every date at which the recipe has another key, or at which anything on the level changes, in order. */
  readonly dates: Notches;
  /** What a tile has to show at a date. */
  of(tile: Tile, date: ExactDate): 'page' | 'whole' | 'nothing';
  /** Whether an outline in a tile lies so far from all that are there at another date that no page is right on both. */
  differs(tile: Tile, date: ExactDate, other: ExactDate): boolean;
  /** Whether the outlines go over into others from a date on, and whether they have done so up to it. */
  goesOver(date: ExactDate): { readonly from: boolean; readonly upTo: boolean };
  /** Whether a tile may go over from "whole" to "nothing", or back, with no outline in it on the way. */
  readonly mayTurn: boolean;
}

/** By how many pixels an outline has moved when its old page is wrong. The numbers of a grid tell far less apart. */
const APART = 2;

/** The outlines of a sheet at a date, the lines at which they end, and the tiles of a level that those pass through. */
interface Lay {
  readonly rings: readonly Reaching[];
  readonly edges: readonly Edge[];
  readonly passed: ReturnType<typeof tilesPassed>;
}

function truthAt({ lasts }: MapToCut, sheet: Sheet, level: number, entries: readonly TileEntry[]): Truth {
  const ofRecipe = sheet.layer.keys.flatMap(({ date }) => (date ? [date.date] : []));
  const ofCuts = entries.flatMap(({ cuts }) => cuts.map(({ from }) => from));
  const all = [...ofRecipe, ...ofCuts].sort(compareDates);
  const dates = all.filter((date, at) => at === 0 || compareDates(all[at - 1] as ExactDate, date) < 0);
  const known = new Map<string, Lay>();
  const at = (date: ExactDate) => {
    const word = `${date.day} ${nanosecondsInDigits(date)}`;
    const held = known.get(word);
    if (held) return held;
    const shown = shownBy(sheet, date, lasts.from);
    const rings = ringsOnTheWay(shown);
    const edges = shown.borders ? shown.borders.flatMap(borderOf) : rings.flatMap(edgesOf);
    const found = { rings: rings.map(reaching), edges, passed: tilesPassed(edges, level) };
    known.set(word, found);
    return found;
  };
  const [apart] = sineAndCosine((APART * 90) / TILE_PIXELS / 2 ** level);
  const isFar = (place: Direction, { edges }: Lay) => {
    return edges.every((edge) => sineSquared(place, edge) > apart * apart);
  };
  return {
    dates,
    of(tile, date) {
      const { rings, passed } = at(date);
      if (passed.has(wordOf(tile))) return 'page';
      const middle = directionIn(tile, 0.5, 0.5);
      return rings.some((ring) => isRound(ring, middle)) ? 'whole' : 'nothing';
    },
    differs(tile, date, other) {
      const [one, two] = [at(date), at(other)];
      const inTile = ({ passed }: Lay) => passed.get(wordOf(tile)) ?? [];
      return inTile(one).some((place) => isFar(place, two)) || inTile(two).some((place) => isFar(place, one));
    },
    // What grows passes each half pixel on its way. What blends knows of the two keys alone.
    mayTurn: sheet.layer.change === 'blends',
    goesOver(date) {
      const { keys } = sheet.layer;
      // They set out at the first key, and come to rest at the last.
      const [first, last] = [keys[0], keys.at(-1)].map((key) => key?.date?.date ?? lasts.from) as [
        ExactDate,
        ExactDate,
      ];
      const [sinceFirst, untilLast] = [compareDates(first, date), compareDates(date, last)];
      const isOnItsWay = goesOver(sheet.layer) && sinceFirst <= 0 && untilLast <= 0;
      return { from: isOnItsWay && untilLast < 0, upTo: isOnItsWay && sinceFirst < 0 };
    },
  };
}

/** The edge along a line at which shapes end that run into one another. */
function borderOf(outline: Outline): Edge[] {
  const [from, to] = ringOf(outline);
  const edge = from && to && edgeBetween(from, to);
  return edge ? [edge] : [];
}

/** A ring with a circle that holds all that it goes round, so that most places are told to lie outside of it at once. */
interface Reaching {
  readonly ring: Ring;
  readonly middle: Direction;
  /** The square of how far the circle reaches from its middle, in a straight line. */
  readonly reach: number;
}

/** A ring this wide or wider can go round anything. The number is the square of a straight line through a globe of 1. */
const WIDE = 0.25;

function reaching(ring: Ring): Reaching {
  let [x, y, z] = [0, 0, 0];
  for (const corner of ring) [x, y, z] = [x + corner[0], y + corner[1], z + corner[2]];
  const middle = unit([x, y, z]);
  let reach = 0;
  for (const corner of ring) {
    const way = minus(corner, middle);
    reach = Math.max(reach, dot(way, way));
  }
  // Where the corners are spread all round, their middle is nowhere, and the reach is no number.
  return { ring, middle, reach: reach < WIDE ? reach * 1.0001 : Number.POSITIVE_INFINITY };
}

function isRound({ ring, middle, reach }: Reaching, place: Direction): boolean {
  const way = minus(place, middle);
  return !(dot(way, way) > reach) && timesRound(ring, place) !== 0;
}

/** What the recipe says that a sheet shows at a date. */
function shownBy({ layer, carrier }: Sheet, date: ExactDate, start: ExactDate): OnTheWay {
  const { keys, change } = layer;
  const outlines = (key: MapKey | undefined) => (key ? carriedBy(carrier, key) : []);
  const dateOf = ({ date }: MapKey) => date?.date ?? start;
  const at = keys.findLastIndex((key) => compareDates(dateOf(key), date) <= 0);
  const [key, next] = [keys[at], keys[at + 1]];
  if (change !== 'grows' || !key || !next) {
    const { borders } = key ?? {};
    return { from: outlines(key), gone: 0, ...(borders && { borders }) };
  }
  const share = shareGone(dateOf(key), dateOf(next), date);
  return { from: outlines(key), to: outlines(next), gone: Math.round(share * WHOLE_WAY) };
}

/** What is wrong with what a page of the directory says of a tile, at every level in time, on the dates of the page. */
function faultsInTile(sheet: Sheet, { tile, entries, dates: lasts }: Told, truth: Truth): TileFault[] {
  // What a page says of dates outside of its own is asked of the page that they belong to.
  const fault = (from: ExactDate, to: ExactDate, said: string): TileFault => {
    return { sheet, tile, dates: { from: later(from, lasts.from), to: earlier(to, lasts.to) }, said };
  };
  if (!entries.some(({ halved }) => halved === 0)) {
    return [fault(lasts.from, lasts.to, 'The directory says nothing of it.')];
  }
  return entries.flatMap(({ halved, cuts, end }) => {
    const first = cuts[0]?.from ?? end;
    const isLate = compareDates(lasts.from, first) < 0;
    const isShort = compareDates(end, lasts.to) < 0;
    return [
      ...(isLate ? [fault(lasts.from, first, 'Nothing serves it yet.')] : []),
      ...(isShort ? [fault(end, lasts.to, 'Nothing serves it any more.')] : []),
      ...cuts.flatMap((cut, at) => {
        const next = cuts[at + 1];
        const until = next?.from ?? end;
        // A coarser level in time leaves out dates on purpose.
        const passed = halved === 0 ? datesBetween(truth.dates, cut.from, until, lasts) : [];
        const wrong =
          whatIsWrong(tile, cut, next, halved, passed, truth) ?? howItGoesOver(cut, next, halved, truth);
        return wrong ? [fault(wrong.from, until, wrong.said)] : [];
      }),
    ];
  });
}

/** The dates of a list that come after one and before another, and lie in a stretch. */
function datesBetween(dates: Notches, from: ExactDate, to: ExactDate, lasts: Stretch): readonly ExactDate[] {
  const [first, last] = [notchAt(dates, later(from, lasts.from)), notchAt(dates, earlier(to, lasts.to))];
  return dates.slice(Math.max(0, first), last + 1).filter((date) => {
    return isDuring(date, lasts) && compareDates(from, date) < 0 && compareDates(date, to) < 0;
  });
}

/** What the recipe says of a tile, against a word in the directory that says something else. */
const HOW_IT_LIES = {
  page: 'An outline passes through it',
  whole: 'It lies inside the outlines',
  nothing: 'It lies outside the outlines',
} as const;

/** What is wrong with a cut, and from when on. */
interface Wrong {
  readonly from: ExactDate;
  readonly said: string;
}

/**
 * What is wrong with how a cut goes over into the next one, if anything. While a layer grows or blends, it goes over into
 * whatever else the next one shows. Anywhere else it holds, and the next one takes its place at once.
 */
function howItGoesOver(
  cut: Cut<PageLink>,
  next: Cut<PageLink> | undefined,
  halved: number,
  truth: Truth,
): Wrong | undefined {
  const { from, blends } = cut;
  const isOnItsWay = truth.goesOver(from).from;
  if (blends) {
    if (isOnItsWay) return undefined;
    return { from, said: 'It goes over into what comes next, and its layer keeps still then.' };
  }
  if (!next || wordFor(cut) === wordFor(next)) return undefined;
  // A coarser level in time may leave out the date on which the change begins, and holds until the next one that it keeps.
  const wasOnItsWay = halved === 0 && truth.goesOver(next.from).upTo;
  if (!isOnItsWay && !wasOnItsWay) return undefined;
  return { from, said: 'It jumps to what comes next, and its layer goes over into that bit by bit.' };
}

/** What a cut shows, in one word. */
function wordFor(cut: Cut<PageLink>): string {
  if ('page' in cut) return cut.page;
  return 'whole' in cut ? 'whole' : 'nothing';
}

/**
 * What is wrong with one cut of a tile, if anything, and from when on. It is looked at on its own date, and on every date
 * that it passes on its way to the next one.
 */
function whatIsWrong(
  tile: Tile,
  cut: Cut<PageLink>,
  next: Cut<PageLink> | undefined,
  halved: number,
  passed: readonly ExactDate[],
  truth: Truth,
): Wrong | undefined {
  const { from } = cut;
  if (cut.blends) {
    const hasPage = 'page' in cut || (next && 'page' in next);
    // What grows can cover a whole tile between two keys that a coarser level in time keeps. That level knows nothing of
    // the way there, so all of the tile changes at once, halfway.
    if (!hasPage && halved === 0 && !truth.mayTurn) {
      return { from, said: 'It goes over from one word to another.' };
    }
    if (passed.length > 0) {
      return { from, said: 'It goes past a date at which the outlines are to be shown.' };
    }
  }
  if ('page' in cut) {
    const late = passed.find((date) => truth.differs(tile, from, date));
    return (
      late && { from: late, said: 'An outline has moved, and it goes on showing what was there before.' }
    );
  }
  const shows = 'whole' in cut ? 'whole' : 'nothing';
  const wrong = [from, ...passed].find((date) => truth.of(tile, date) !== shows);
  if (!wrong) return undefined;
  return { from: wrong, said: `${HOW_IT_LIES[truth.of(tile, wrong)]}, and the directory says "${shows}".` };
}
