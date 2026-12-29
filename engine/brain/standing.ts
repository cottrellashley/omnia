import {
  firstStepFrom,
  type Heights,
  type LivesEntry,
  type LivesOutside,
  levelOfStay,
  type StaysPage,
  sizeOfStep,
} from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { FINEST, pixelAt, type Tile } from '../../contract/tiles.ts';
import { pieceWith } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate, inSeconds } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import type { View, Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { quarterOf } from './entries.ts';
import { paceOf } from './flow.ts';
import type { BallSeen } from './globe.ts';
import { type GroundOnBall, heightsShown } from './land.ts';
import { axesOfPlate } from './layers.ts';
import { inPlaceOfMade, type MadeGround, pagesOfMade, type StaysOnMade } from './made-ground.ts';
import { between, bothHeights, reachedBy } from './reach.ts';
import { isNextInTime, type Rising, risingIn } from './rising.ts';
import { halvesOf } from './shares.ts';
import { type Among, beginsAt, isTileSeen, type Sight, tilesUpTo } from './tiles.ts';
import { risenAt } from './widths.ts';

/*
 * What a picture asks for of all that stands on the ground.
 *
 * `contract/lives.ts` says how all of it is cut into pages: by size, by how long it lasts, by place and by date. A
 * picture asks for what is large enough to be seen in it, and lasts long enough at the pace of the view. One level of the
 * directory names all of that, so a few pages say what is there at any date.
 */

const { pictures, fastTime, line } = limits;

/** Something begins to come out as soon as it is so large, in widths of the picture. */
const COMES_OUT = pictures.standing.fromPixels / pictures.size.highPixels;

/** Whatever is over in less than so many seconds of watching is not drawn by itself. */
const TOO_SHORT = fastTime.tooShort.seconds;

/**
 * How many pages a picture may have. Where a place needs more, the smallest things are left out. Toward the edge of the
 * picture something has to be up to twice as large as in its middle, as it has to be from twice as far away.
 */
const MOST_PAGES = line.stays.atMostPages;
const TO_THE_EDGE = 2;

/** Over the last part of the way to the edge of the picture, a page comes to count for nothing. */
const AT_THE_EDGE = 1 / 20;

/**
 * How many tiles of the directory a picture may ask about. One from above asks about a few. Near the edge of a large globe
 * the tiles lie almost on edge to the eye, and there it asks about coarser ones.
 */
const FEW: Among = { shareOf: () => 'all', most: 4 * line.directoryOfLives.atMostPages };
/** On a made ground nobody asks for a tile without a town. So a picture may look for houses in more tiles than that. */
const FOR_HOUSES: Among = { ...FEW, most: MOST_PAGES / 2 };

/** What stands on one plate of a ball, or on none, as far as the directory tells of it in a picture. */
export interface Standing {
  readonly ball: BallSeen;
  readonly lives: LivesOutside;
  /** Which of the shortest pieces of the directory the date lies in. */
  readonly piece: number;
  /** How the tiles lie in the picture, at the height of the ball. */
  readonly sight: Sight;
  /** How long a metre is, in widths, and how far the ground has risen out of the picture from above. */
  readonly metre: number;
  readonly risen: number;
  /** What is smaller than this in metres is not drawn by itself, and neither is what lasts less long, in seconds. */
  readonly seenFrom: number;
  readonly shortest: number;
  /** What the directory says of each tile in the picture, from its middle outward. */
  readonly entries: readonly LivesEntry[];
  /** The pages of the directory that say it, and those that may say more and are not held. */
  readonly read: readonly PageAddress[];
  readonly missing: readonly PageAddress[];
  /** Said of what lies and stands on ground that is made by rules. No directory tells of that. */
  readonly made?: MadeGround;
}

/** What stands on some balls, as far as a picture can show it, and on those of their `grounds` that are made. */
export function standingOn(
  known: Known,
  view: View,
  window: Window,
  balls: readonly BallSeen[],
  grounds: readonly GroundOnBall[] = [],
): readonly Standing[] {
  const { date } = view;
  const halves = halvesOf(window);
  // The table of a page tells how long something lasts as a small number, so the two are held against each other as such.
  const shortest = Math.fround(TOO_SHORT * Math.abs(inSeconds(paceOf(known, view))));
  const onMade = grounds.flatMap((on) => standingOnMade(known, view, window, on, shortest) ?? []);
  const onBalls = balls.flatMap((ball) => {
    const { outside, at, radius, perspective, wide, metre, gone } = ball;
    const risen = risenAt(wide / metre);
    if (gone === 0 || risen === 0) return [];
    // What is so large in metres begins to come out, where the ground is nearest to the eye.
    const comesOut = (COMES_OUT * wide) / metre;
    return (outside.lives ?? []).flatMap((lives): Standing[] => {
      const piece = notchAt(lives.pieces.starts, date);
      const level = Math.min(levelOfStay(lives.radius, comesOut), lives.finest);
      if (piece < 0 || level < lives.coarsest) return [];
      const axes = axesOfPlate(lives.plate, outside, ball.axes, date);
      const sight = { axes, at, radius, halves, perspective };
      const said = directoryOf(known, outside.id, lives, piece);
      const found = foundIn(sight, metre * risen, lives, level, said);
      if (!found) return [];
      // The pages of a coarser level do not name what is kept under the finer ones.
      const left = found.level < level ? pixelAt(lives.radius, found.level + 1) : 0;
      const seenFrom = Math.max(comesOut, left);
      return [{ ball, lives, piece, sight, metre, risen, seenFrom, shortest, ...found }];
    });
  });
  return [...onMade, ...onBalls];
}

/**
 * What lies and stands on a made ground. The rules say it for every tile, so nobody asks the directory. A page of it may
 * hold any height that the rules can make. To an eye that leans back that would be a long row of tiles, up in the picture and
 * down out of it, and close by more than a picture may have. So the tiles are found by the heights of the land that it
 * shows.
 */
function standingOnMade(
  known: Known,
  view: View,
  window: Window,
  on: GroundOnBall,
  shortest: number,
): Standing | undefined {
  const { ball, place, made } = on;
  const { outside, at, radius, perspective, wide, metre, gone } = ball;
  const risen = risenAt(wide / metre);
  if (!made || gone === 0 || risen === 0) return undefined;
  const plate = place.plate ?? NO_PLATE;
  const seenFrom = (COMES_OUT * wide) / metre;
  const axes = axesOfPlate(plate, outside, ball.axes, view.date);
  const sight = { axes, at, radius, halves: halvesOf(window), perspective };
  const heights = heightsShown(known, view, window, on);
  const pages = pagesOfMade(known, { ...made, heights }, seenFrom, (sort, { level, reach }) => {
    const reached = reachedBy({ heights, reach }, sight, metre, risen);
    return tilesUpTo(reached, level, sort === 'houses' ? FOR_HOUSES : FEW);
  });
  const { dates } = made;
  const pieces = { starts: [dates.from], together: [] };
  const lives = { plate, radius: radius / metre, heights, coarsest: 0, finest: FINEST, pieces };
  const entries: readonly LivesEntry[] = [{ pages, heights, below: [false, false, false, false] }];
  return {
    ball,
    lives,
    piece: 0,
    sight,
    metre,
    risen,
    seenFrom,
    shortest,
    entries,
    read: [],
    missing: [],
    made,
  };
}

/**
 * Finds the tiles that a picture shows any part of, and what the directory says of them.
 *
 * To an eye that leans back, high ground lies further up in the picture than low ground. How high it is here, the
 * directory alone can say. So this begins with the ground in the middle of the picture. Whatever the directory says of
 * the heights in the tiles there leads on to the tiles beside them, until no other height comes up. `metre` is how long a
 * metre of height is.
 */
function foundIn(
  sight: Sight,
  metre: number,
  { coarsest, heights: [lowest, highest] }: LivesOutside,
  finest: number,
  saidOf: (tile: Tile) => Said,
): (Pick<Standing, 'entries' | 'read' | 'missing'> & { readonly level: number }) | undefined {
  // The middle of the picture lies on the ground, where the ground is in front.
  const middle = (Math.hypot(...sight.at) - sight.radius) / metre;
  const start = Math.min(highest, Math.max(lowest, middle));
  let level = finest;
  let heights: Heights = [start, start];
  while (level >= coarsest) {
    const tiles = tilesUpTo(between(sight, heights, metre), level, FEW);
    if (!tiles) {
      level -= 1;
      continue;
    }
    const said = tiles.map(saidOf);
    const by = [...new Set(said.flatMap(({ by }) => by ?? []))];
    const entries = by.flatMap(({ entry }) => entry ?? []);
    const [low, high] = entries.reduce<Heights>((all, { heights }) => bothHeights(all, heights), heights);
    if (low === heights[0] && high === heights[1]) {
      const missing = [...new Set(said.flatMap(({ missing }) => missing))];
      return { level, entries, read: by.map(({ address }) => address), missing };
    }
    heights = [low, high];
  }
  return undefined;
}

/** What is known of all that stands in one tile. */
interface Said {
  /** The page that says it. While others are missing, it is the finest that is held, and names only what is larger. */
  readonly by?: { readonly address: PageAddress; readonly entry?: LivesEntry };
  /** The pages that are not held and may say more, the coarsest first. */
  readonly missing: readonly PageAddress[];
}

/** What the directory says of any tile in one of the shortest pieces of the dates, as far as it is held. */
function directoryOf(
  known: Known,
  of: Id,
  { plate, coarsest, pieces }: LivesOutside,
  shortest: number,
): (tile: Tile) => Said {
  const { name: release } = known.release;
  const met = new Map<string, Said>();

  function said(tile: Tile): Said {
    const { face, level, x, y } = tile;
    const key = `${level} ${face} ${x} ${y}`;
    const found = met.get(key) ?? look(tile);
    met.set(key, found);
    return found;
  }

  function look(tile: Tile): Said {
    const piece = pieceWith(pieces, shortest, tile.level);
    const address: PageAddress = { release, holds: 'lives', of, part: plate, tile, piece };
    const own = known.lives(of, plate, tile, piece);
    if (own !== undefined && own !== 'none') return { by: { address, entry: own }, missing: [] };
    const quarter = tile.level > coarsest ? quarterOf(tile) : undefined;
    if (!quarter) return own === 'none' ? { by: { address }, missing: [] } : { missing: [address] };
    // Where a tile has no page, what the page of the tile over it says holds for it too.
    const over = said(quarter);
    const isKnown = over.missing.length === 0 && !namesPageOf(over, tile);
    return own === 'none' || isKnown ? over : { ...over, missing: [...over.missing, address] };
  }

  return said;
}

/** Whether what is known of the tile over a tile says that this one has a page of its own. */
function namesPageOf({ by }: Said, { level, x, y }: Tile): boolean {
  const isRightOver = by?.address.tile?.level === level - 1;
  return isRightOver && by?.entry?.below[(x & 1) + 2 * (y & 1)] === true;
}

/** A page that a picture shows something of. */
interface PageSeen {
  readonly page: StaysPage;
  /** How far out in the picture it begins: 0 in the middle, and 1 where it only just reaches in. */
  readonly out: number;
}

/** The pages of an entry that serve one date, and the first instant and the end of the time in which they are the same. */
interface Serving {
  readonly pages: readonly StaysPage[];
  readonly from?: ExactDate | undefined;
  readonly to?: ExactDate | undefined;
}

/** An entry names the pages of all dates, and most of them do not serve this one. So the last answer is kept. */
const SERVING = new WeakMap<LivesEntry, Serving>();

/** The pages of an entry that serve a date. */
export function servingIn(entry: LivesEntry, date: ExactDate): readonly StaysPage[] {
  const known = SERVING.get(entry);
  if (known && !isBefore(date, known.from) && (!known.to || isBefore(date, known.to))) return known.pages;
  let [from, to]: (ExactDate | undefined)[] = [];
  const pages = entry.pages.filter(({ dates }) => {
    const [isYetToCome, isOver] = [isBefore(date, dates.from), !isBefore(date, dates.to)];
    const [before, after] = [isOver ? dates.to : dates.from, isYetToCome ? dates.from : dates.to];
    if (!isYetToCome && !isBefore(before, from)) from = before;
    if (!isOver && (!to || isBefore(after, to))) to = after;
    return !isYetToCome && !isOver;
  });
  SERVING.set(entry, { pages, from, to });
  return pages;
}

/** Whether one date lies before another. None lies before one that is not there. */
function isBefore(one: ExactDate, other: ExactDate | undefined): boolean {
  return other !== undefined && compareDates(one, other) < 0;
}

/**
 * Of the pages that the directory names, those of `pagesIn` each entry that hold anything to be drawn by itself. Each comes
 * once: those of the middle of the picture first, and among them the largest things before the smaller ones.
 */
export function pagesOn(
  { entries, sight, metre, risen, seenFrom, shortest }: Standing,
  pagesIn: (entry: LivesEntry) => readonly StaysPage[],
): readonly PageSeen[] {
  const least = sizeOfStep(firstStepFrom(seenFrom));
  const met = new Set<PageName>();
  const seen: PageSeen[] = [];
  for (const entry of entries) {
    for (const page of pagesIn(entry)) {
      if (met.has(page.page)) continue;
      met.add(page.page);
      if (page.largest < least) continue;
      if (page.longest && Math.fround(inSeconds(page.longest)) < shortest) continue;
      const reached = reachedBy(page, sight, metre, risen);
      const out = beginsAt(reached, page.tile);
      if (isTileSeen(reached, page.tile, out)) seen.push({ page, out });
    }
  }
  return seen;
}

/** One that serves the date, or one that stands in the place of others until they are here. */
interface PageHere extends PageSeen {
  readonly instead?: readonly PageName[];
  /** Said of covers on a made ground that lie right beneath those that the picture asks for, until these are out. */
  readonly isBeneath?: true;
}

/** A page that a picture asks for. */
export interface PageAsked extends StaysPage, Rising, Pick<PageHere, 'instead' | 'isBeneath'> {
  /** What is smaller than this in metres is not drawn out of it by itself. */
  readonly seenFrom: number;
}

/** What a picture asks for of what stands on one plate. */
export interface Asked extends Standing {
  /** The pages that serve its date, and those that stand in the place of any of them until it is here. */
  readonly pages: readonly PageAsked[];
}

/**
 * What a picture asks for of all that stands on its balls. Where that is too much, it leaves out the smallest things.
 *
 * Nearly every page of one level holds something as large as that level takes. So if the size alone said what is left out,
 * a whole level of houses would be there all at once as soon as it fits. Instead a page counts by the largest thing in it,
 * and by how far out in the picture it begins. The first page that has no room then says how large something has to be to
 * come out, here and at any other place. That changes evenly as the view moves, and nothing shows yet of a page that has
 * only just found room.
 */
export function staysAsked(
  known: Known,
  view: View,
  window: Window,
  balls: readonly BallSeen[],
  grounds: readonly GroundOnBall[] = [],
): readonly Asked[] {
  const { date } = view;
  const all = standingOn(known, view, window, balls, grounds).map((standing) => {
    const pages = pagesOn(standing, (entry) => servingIn(entry, date));
    const { made } = standing;
    const others = made ? underMade(known, made, pages) : inPlaceOf(known, standing, pages);
    return { standing, pages: [...pages, ...others] };
  });
  // What has sunk still counts here. So nothing else gets its room at once, and jumps out of the ground there.
  const isTooMuch = all.reduce((sum, { pages }) => sum + pages.length, 0) > MOST_PAGES;
  if (!isTooMuch) return all.map(({ standing, pages }) => askedOf(known, standing, pages, 0));
  const sizes = all.flatMap(({ pages }) => pages.map(sizeOf));
  const [left = 0] = sizes.sort((a, b) => b - a).slice(MOST_PAGES);
  return all.map(({ standing, pages }) => {
    const haveRoom = pages.filter((seen) => sizeOf(seen) > left);
    return askedOf(known, standing, haveRoom, left);
  });
}

/**
 * What is drawn where pages of a date are not here: those that are, of the same ground right before the date or right after
 * it. They show it as it was at their end, or at their beginning. So whoever moves the date sees nothing go that stays.
 */
function inPlaceOf(known: Known, standing: Standing, pages: readonly PageSeen[]): readonly PageHere[] {
  const missing = pages.map(({ page }) => page).filter(({ page }) => !known.stays(page));
  if (missing.length === 0) return [];
  const [begin, end] = [
    eachOnce(missing.map(({ dates }) => dates.from)),
    eachOnce(missing.map(({ dates }) => dates.to)),
  ];
  const others = pagesOn(standing, (entry) => {
    return besideIn(entry, begin, end).filter((page) => {
      return known.stays(page.page) && missing.some((one) => isNextInTime(one, page, standing.lives));
    });
  });
  return others.flatMap((other) => {
    const instead = missing.filter((page) => isNextInTime(page, other.page, standing.lives));
    return instead.length === 0 ? [] : [{ ...other, instead: instead.map(({ page }) => page) }];
  });
}

/** The same on a made ground, where every page serves all dates and what changes gets another one. */
function underMade(known: Known, made: MadeGround, pages: readonly PageSeen[]): readonly PageHere[] {
  const met = new Set(pages.map(({ page }) => page.page));
  return pages.flatMap(({ page: wanted, out }): PageHere[] => {
    const found = inPlaceOfMade(known, made, wanted as StaysOnMade);
    if (!found || met.has(found.page.page)) return [];
    met.add(found.page.page);
    return [{ page: found.page, out, ...found.how }];
  });
}

/** The pages of an entry that end where others begin, and those that begin where others end. */
interface Beside {
  readonly begin: readonly ExactDate[];
  readonly end: readonly ExactDate[];
  readonly pages: readonly StaysPage[];
}

/** The last answer is kept here as well, because one picture after the other asks about the same dates. */
const BESIDE = new WeakMap<LivesEntry, Beside>();

function besideIn(
  entry: LivesEntry,
  begin: readonly ExactDate[],
  end: readonly ExactDate[],
): readonly StaysPage[] {
  const known = BESIDE.get(entry);
  if (known && areSame(known.begin, begin) && areSame(known.end, end)) return known.pages;
  const pages = entry.pages.filter(({ dates: { from, to } }) => {
    return begin.some((date) => isSame(date, to)) || end.some((date) => isSame(date, from));
  });
  BESIDE.set(entry, { begin, end, pages });
  return pages;
}

function areSame(dates: readonly ExactDate[], others: readonly ExactDate[]): boolean {
  return dates.length === others.length && dates.every((date, at) => isSame(date, others[at] as ExactDate));
}

function eachOnce(dates: readonly ExactDate[]): readonly ExactDate[] {
  return dates.filter((date, at) => dates.findIndex((other) => isSame(date, other)) === at);
}

function isSame(one: ExactDate, other: ExactDate): boolean {
  return compareDates(one, other) === 0;
}

/** What is asked for on one plate, where something in the middle of the picture has to be larger than `left` to come out. */
function askedOf(known: Known, standing: Standing, pages: readonly PageHere[], left: number): Asked {
  // What stands in for others stays until those are out at the edge of the picture as well.
  const outFrom = Math.max(standing.seenFrom, left * TO_THE_EDGE);
  const risingOf = risingIn(
    known,
    standing,
    pages.map(({ page }) => page),
    outFrom,
  );
  return {
    ...standing,
    seenFrom: Math.max(standing.seenFrom, left),
    pages: pages.flatMap(({ page, out, instead, isBeneath }) => {
      const rising = risingOf(page);
      if (rising.gone === 1) return [];
      const least = left === 0 ? 0 : left / countsFrom(out);
      const from = Math.max(standing.seenFrom, least);
      const how = { ...(instead && { instead }), ...(isBeneath && { isBeneath }) };
      return [{ ...page, ...rising, ...how, seenFrom: from }];
    }),
  };
}

/** By how much a page counts where not all have room: the size of the largest thing in it, and less toward the edge. */
function sizeOf({ page, out }: PageSeen): number {
  return page.largest * countsFrom(out);
}

/** How much a page counts beside one that begins in the middle of the picture. */
function countsFrom(begins: number): number {
  const out = Math.min(1, begins);
  return (1 - out * (1 - 1 / TO_THE_EDGE)) * Math.min(1, (1 - out) / AT_THE_EDGE);
}
