import { acrossGrid, asDifferences, LOOK_PIXELS } from '../../contract/grids.ts';
import type { LooksLink } from '../../contract/looks.ts';
import type { LookEntry } from '../../contract/outside.ts';
import { type PageLink, VERSION } from '../../contract/pages.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import { FACES } from '../../contract/tiles.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import { addSpan, compareDates, type ExactDate, type Stretch } from '../../contract/time/dates.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type FaceRings, makeDrawer, seenFrom } from '../globe/grid.ts';
import { type OnTheWay, ringsOnTheWay } from '../globe/growth.ts';
import { squareOf } from '../globe/square.ts';
import { cutsOf, type Shown } from '../map/cuts.ts';
import type { MapWithKeys } from '../map/draw.ts';
import { endOf, type Key, levelsInTime } from '../map/keys.ts';
import { plateOf } from '../map/sheets.ts';
import { contentPage, type PageFile } from '../page.ts';
import { hashOf } from '../pieces.ts';
import { inKiB } from '../words.ts';

/** The grids of a page of outsides, in order. One that is there already is not put there twice. */
export interface Grids {
  /** The place of a grid in the page. */
  add(grid: Uint8Array): number;
  readonly all: readonly Uint8Array[];
}

export function emptyGrids(): Grids {
  const all: Uint8Array[] = [];
  const places = new Map<string, number>();
  return {
    all,
    add(grid) {
      const word = Buffer.from(grid).toString('latin1');
      const place = places.get(word) ?? all.length;
      if (place === all.length) all.push(grid);
      places.set(word, place);
      return place;
    },
  };
}

const draw = makeDrawer(acrossGrid(LOOK_PIXELS));
const WHOLE_FACE = squareOf({ level: 0, x: 0, y: 0 }, LOOK_PIXELS);

/** What a page tells of the coarse look of a map. A cut names its grid by the place in the list. */
export interface Looks {
  readonly entries: readonly LookEntry[];
  readonly grids: readonly Uint8Array[];
}

/** The look of a map from a date on, up to the next page or to the date on which the page of the parent begins. */
export interface LooksOnPage extends Looks {
  readonly from: ExactDate;
}

/** The coarse look of a map, shared out over pages. */
export interface LooksOfMap {
  /** What the page of the parent holds: the look on all dates, on the last ones where that is too much, or on none. */
  readonly inside: Looks;
  /** The pages for all dates before that, in order of date and by level in time, and where they end. */
  readonly earlier?: { readonly until: ExactDate; readonly levels: readonly (readonly LooksOnPage[])[] };
}

/**
 * So much room the look of one map has in the page of its parent, by the reckoning of `weighing`. It is enough for one
 * layer of rough coasts on two dates. Whatever the look on the last date takes, that is held there. It is the same
 * whatever else lies in the parent. So no page with the looks of one thing changes as another thing does.
 */
const INSIDE = 24 * 1024;

/**
 * And so much where the map has ended before the present. Most views are of the present, and nobody should wait there for
 * the look of an age that is over. Where even its last date takes more, all of it is on pages of its own.
 */
const INSIDE_OVER = 2 * 1024;

/** And so much on a page of its own. The rest up to the limit is there because the reckoning is a rough one. */
const ON_A_PAGE = 0.75 * limits.line.looks.atMostKiB * 1024;

/** The grids of such a page take no more than this once they are unpacked. So 32 pages fit in the 8 MiB of D-0163. */
const IN_MEMORY = 256 * 1024;

/** All that the coarse look of a map follows from, in plain data. So any processor can work it out. */
export interface FromAfar extends Pick<MapOnGlobe, 'of' | 'name'> {
  readonly lasts: Stretch;
  readonly isOver: boolean;
  /** How a page names each sheet, from the lowest layer to the highest, and the keys that it has at this size. */
  readonly sheets: readonly (Pick<LookEntry, 'layer' | 'plate'> & { readonly keys: readonly Key[] })[];
}

export function fromAfar({ map: { of, name }, lasts, isOver, sheets, looks }: MapWithKeys): FromAfar {
  return {
    of,
    name,
    lasts,
    isOver,
    sheets: sheets.map((sheet, at) => {
      return { layer: sheet.layer.name, ...plateOf(sheet), keys: looks[at] ?? [] };
    }),
  };
}

/** Draws the coarse look of a map at all the keys that its sheets have at this size, and shares it out. */
export function looksOf(map: FromAfar): LooksOfMap {
  const grids = emptyGrids();
  const shownBy = drawnOnce(grids);
  const faces = map.sheets.flatMap((sheet) => facesOf(map, sheet, shownBy));
  const [weigh, weighAlone] = [weighing(grids.all, false), weighing(grids.all, true)];
  const inTime = (halved: number) => faces.map((levels) => levels[halved] ?? (levels.at(-1) as LookEntry));

  const all = inTime(0);
  const dates = datesOf(all, map.lasts.from);
  const room = map.isOver ? INSIDE_OVER : INSIDE;
  const isTooMuch = (count: number) => {
    return weigh(all.map((entry) => during(entry, dates.at(-count) as ExactDate))) > room;
  };
  const since = map.isOver && isTooMuch(1) ? 0 : mostThatFit(dates.length, isTooMuch);
  const start = dates[dates.length - since] ?? map.lasts.to;
  const inside = onPage(since === 0 ? [] : all.map((entry) => during(entry, start)), grids.all);
  if (since === dates.length) return { inside };
  const levels: LooksOnPage[][] = [];
  // At its coarsest a sheet has one key left, so in the end one page tells all.
  while (levels.at(-1)?.length !== 1) {
    levels.push(byDate(inTime(levels.length), { from: map.lasts.from, to: start }, grids.all, weighAlone));
  }
  return { inside, earlier: { until: start, levels } };
}

type OnFace = Shown<{ readonly grid: number }>;

/** Draws what a key shows on each face of the globe. What comes and goes many times over is drawn once. */
function drawnOnce(grids: Grids): (shows: OnTheWay) => readonly OnFace[] {
  const drawn = new Map<string, readonly OnFace[]>();
  return (shows) => {
    const word = hashOf(shows);
    const known = drawn.get(word);
    if (known) return known;
    const rings = ringsOnTheWay(shows);
    const faces = [...FACES.keys()].map((face) => shownOn(seenFrom(face, rings), grids));
    drawn.set(word, faces);
    return faces;
  };
}

/** What a page says of each face of a sheet, by level in time. */
function facesOf(
  { name, lasts }: FromAfar,
  { keys, ...named }: FromAfar['sheets'][number],
  shownBy: (shows: OnTheWay) => readonly OnFace[],
): LookEntry[][] {
  const drawn = keys.map(({ shows }) => shownBy(shows));
  const end = endOf(keys, lasts);
  const inTime = levelsInTime(keys, end);
  return [...FACES.keys()].map((face) => {
    const shown = drawn.map((faces) => faces[face] as OnFace);
    return inTime.map((kept) => ({
      map: name,
      ...named,
      face,
      cuts: cutsOf(keys, kept, shown),
      end,
    }));
  });
}

function shownOn(rings: FaceRings, grids: Grids): OnFace {
  const drawn = draw(WHOLE_FACE, rings);
  if (drawn === 'whole') return { whole: true };
  if (drawn === 'nothing') return { nothing: true };
  return { grid: grids.add(asDifferences(drawn, acrossGrid(LOOK_PIXELS))) };
}

/** Some entries with the grids that they name, and no others, in the order in which they are named. */
function onPage(entries: readonly LookEntry[], all: readonly Uint8Array[]): Looks {
  const grids = emptyGrids();
  return { entries: entries.map((entry) => counted(entry, all, grids)), grids: grids.all };
}

/** An entry whose grids stand in another list, where they are put if they are not there yet. */
export function counted(entry: LookEntry, from: readonly Uint8Array[], grids: Grids): LookEntry {
  const cuts = entry.cuts.map((cut) => {
    return 'grid' in cut ? { ...cut, grid: grids.add(from[cut.grid] as Uint8Array) } : cut;
  });
  return { ...entry, cuts };
}

/** What a cut takes on a page once it is packed, in bytes: mostly its date. */
const CUT = 20;

/** About how many bytes some entries take on a page once it is packed. */
type Weigh = (entries: readonly LookEntry[]) => number;

/**
 * Two machines may pack a page to two sizes, and both have to cut in the same places. So this goes by what is on the page
 * alone. A grid counts 4 bytes for every 5 numbers in it that are not as the one over them. The looks of smooth and of
 * rough coasts, and of many small islands, take from 0.68 to 0.79 bytes for each.
 *
 * On a page of its own, none counts for less than the share that it takes of `IN_MEMORY` once it is unpacked. So the page
 * is no burden in the memory of the engine, however plain its grids are and however well they pack.
 */
function weighing(grids: readonly Uint8Array[], isAlone: boolean): Weigh {
  const across = acrossGrid(LOOK_PIXELS);
  const weights = grids.map((grid) => {
    const changes = grid.reduce((count, number, at) => (number === grid[at - across] ? count : count + 1), 0);
    return Math.max(0.8 * changes, isAlone ? (grid.length / IN_MEMORY) * ON_A_PAGE : 0);
  });
  return (entries) => {
    const cuts = entries.flatMap(({ cuts }) => cuts);
    const named = new Set(cuts.flatMap((cut) => ('grid' in cut ? [cut.grid] : [])));
    return [...named].reduce((sum, grid) => sum + (weights[grid] ?? 0), CUT * cuts.length);
  };
}

/** Cuts some entries into pages by date, for a stretch. A page takes in one date after another while it has room. */
function byDate(
  entries: readonly LookEntry[],
  { from: first, to: end }: Stretch,
  all: readonly Uint8Array[],
  weigh: Weigh,
): LooksOnPage[] {
  const dates = [...datesOf(entries, first).filter((date) => compareDates(date, end) < 0), end];
  const pages: LooksOnPage[] = [];
  for (let at = 0; at < dates.length - 1; ) {
    const from = dates[at] as ExactDate;
    const told = (count: number) => entries.map((entry) => during(entry, from, dates[at + count]));
    const count = mostThatFit(dates.length - 1 - at, (count) => weigh(told(count)) > ON_A_PAGE);
    pages.push({ from, ...onPage(told(count), all) });
    at += count;
  }
  return pages;
}

/** The first date of a map, and every later one on which any of its looks changes. */
function datesOf(entries: readonly LookEntry[], first: ExactDate): ExactDate[] {
  const later = entries.flatMap(({ cuts }) => cuts.map(({ from }) => from)).sort(compareDates);
  return [first, ...later].filter((date, at, all) => {
    return at === 0 || compareDates(all[at - 1] as ExactDate, date) < 0;
  });
}

/** The largest count up to `most` that is not too much yet, or 1. One more never makes it less. */
function mostThatFit(most: number, isTooMuch: (count: number) => boolean): number {
  let [fits, over] = [1, most + 1];
  while (over - fits > 1) {
    const middle = (fits + over) >> 1;
    if (isTooMuch(middle)) over = middle;
    else fits = middle;
  }
  return fits;
}

/** What an entry says of the dates from one up to another, or for good. What it goes over into then is told as well. */
function during(entry: LookEntry, from: ExactDate, to?: ExactDate): LookEntry {
  const { cuts } = entry;
  const first = Math.max(
    0,
    cuts.findLastIndex((cut) => compareDates(cut.from, from) <= 0),
  );
  const later = to ? cuts.findIndex((cut) => compareDates(cut.from, to) >= 0) : -1;
  const next = cuts[later];
  if (!next) return { ...entry, cuts: cuts.slice(first) };
  const told = cuts.slice(first, later);
  if (!told.at(-1)?.blends) return { ...entry, cuts: told, end: next.from };
  const { blends: _, ...then } = next;
  return { ...entry, cuts: [...told, then], end: addSpan(next.from, { days: 0, nanoseconds: 1 }) };
}

/** The coarse look of a map once its pages are made, in plain data. */
export interface LooksMade {
  /** What the page of the parent holds. Each grid is text in base 64. */
  readonly inside: { readonly entries: readonly LookEntry[]; readonly grids: readonly string[] };
  /** The pages for all dates before that, as in `LooksOfMap`. */
  readonly earlier?: {
    readonly until: ExactDate;
    readonly levels: readonly (readonly (LooksLink & PageLink)[])[];
  };
}

/** Draws the coarse look of a map, and makes the pages with that of its earlier dates. */
export async function makeLooks(
  map: FromAfar,
): Promise<{ readonly made: LooksMade; readonly files: readonly PageFile[] }> {
  const {
    inside: { entries, grids },
    earlier,
  } = looksOf(map);
  const inside = { entries, grids: grids.map((grid) => Buffer.from(grid).toString('base64')) };
  if (!earlier) return { made: { inside }, files: [] };
  const levels = await Promise.all(
    earlier.levels.map((pages) => {
      return Promise.all(
        pages.map(async (onPage) => ({ from: onPage.from, page: await pageOfLooks(map, onPage) })),
      );
    }),
  );
  return {
    made: {
      inside,
      earlier: {
        until: earlier.until,
        levels: levels.map((pages) => {
          return pages.map(({ from, page: { name, file } }) => ({ from, page: name, bytes: file.length }));
        }),
      },
    },
    files: levels.flat().map(({ page }) => page),
  };
}

/** What the page of the parent holds of a map, out of what was made of it. */
export function insideOf({ inside: { entries, grids } }: LooksMade): Looks {
  return { entries, grids: grids.map((grid) => Uint8Array.from(Buffer.from(grid, 'base64'))) };
}

/** A page with the coarse look of a map for some of its dates. */
export function pageOfLooks(
  { of, name: part }: Pick<MapOnGlobe, 'of' | 'name'>,
  { entries, grids }: Looks,
): Promise<PageFile> {
  const [count, ofGrids] = [entries.length, grids.length];
  return contentPage(
    { contract: VERSION, holds: 'looks', of, part, entries: count, grids: ofGrids },
    entries,
    grids,
  );
}

const MOST_KIB = limits.line.looks.atMostKiB;

/** What is wrong with a page of looks where it is too large. Only the look at one date can be, which cannot be cut. */
export function looksTooLarge(
  { of, name }: Pick<MapOnGlobe, 'of' | 'name'>,
  from: ExactDate,
  bytes: number,
  calendar: Calendar | undefined,
): string | undefined {
  if (bytes <= MOST_KIB * 1024) return undefined;
  return [
    `The coarse look of the map "${name}" of "${of}" takes ${inKiB(bytes)} on ${calendar?.inWords(from)}, and one page of it may take no more than ${MOST_KIB} KiB.`,
    'Let fewer plates carry its layers. Or put some of the layers into a map of their own.',
  ].join('\n');
}
