import {
  firstStepFrom,
  type LivesEntry,
  type LivesOutside,
  levelOfStay,
  type StaysPage,
  sizeOfStep,
} from '../../contract/lives.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { compareDates, type ExactDate, inSeconds, type Stretch } from '../../contract/time/dates.ts';
import type { Notches } from '../../contract/time/notches.ts';
import type { Known } from '../plan/known.ts';
import { reachedBy } from './reach.ts';
import type { Standing } from './standing.ts';
import { beginsAt, isTileSeen } from './tiles.ts';

/*
 * Which pages of stays can serve one picture. The directory says which dates a page is responsible for. The rows of the
 * page give the full lives of its stays, including the parts of those lives that fall on other pages.
 */

/** A page that a picture shows something of. */
export interface PageSeen {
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
export interface PageHere extends PageSeen {
  readonly instead?: readonly PageName[];
  /** Said of covers on a made ground that lie right beneath those that the picture asks for, until these are out. */
  readonly isBeneath?: true;
}

/**
 * Borrow pages on either side of a missing one, within the room left by the requested date. A page can contain several
 * hundred stays. Decide ownership here for whole pages. The chip tests each row at the requested instant as usual.
 */
export function inPlaceOf(
  known: Known,
  standing: Standing,
  pages: readonly PageSeen[],
  date: ExactDate,
  room: number,
): readonly PageHere[] {
  if (room <= 0) return [];
  const missing: StaysPage[] = [];
  const held: StaysPage[] = [];
  for (const { page } of pages) (known.stays(page.page) ? held : missing).push(page);
  if (missing.length === 0) return [];
  const begin = eachOnce(missing.map(({ dates }) => dates.from));
  const end = eachOnce(missing.map(({ dates }) => dates.to));
  const others = pagesOn(standing, (entry) => {
    return besideIn(entry, begin, end).filter((page) => {
      const dates = known.stays(page.page)?.stays.dates;
      if (!dates || isBefore(date, dates[0])) return false;
      // With a finite longest life, every row has ended by the last notch.
      return !page.longest || isBefore(date, dates.at(-1));
    });
  });
  const borrowed: PageHere[] = [];
  for (const other of others) {
    const instead = missing.filter((page) => isNextInTime(page, other.page, standing.lives));
    if (instead.length === 0 || held.some((page) => mayRepeat(known, date, page, other.page))) continue;
    borrowed.push({ ...other, instead: instead.map(({ page }) => page) });
    held.push(other.page);
    if (borrowed.length === room) break;
  }
  return borrowed;
}

/**
 * The cook gives a stay one page at any instant. Two copies must therefore serve disjoint dates, on overlapping tiles
 * and in the same role. Both must know its exact start, before the earlier page ended and by the date of the picture.
 * A shared notch alone cannot prove identity. Where a copy is possible, keep the requested page or the first neighbour
 * in directory order, and leave the other detail pending.
 */
function mayRepeat(known: Known, date: ExactDate, one: StaysPage, other: StaysPage): boolean {
  if (one.page === other.page) return true;
  if (one.standsFor !== other.standsFor) return false;
  if (isBefore(one.dates.from, other.dates.to) && isBefore(other.dates.from, one.dates.to)) return false;
  if (!haveMet(one.tile, other.tile)) return false;
  const left = known.stays(one.page);
  const right = known.stays(other.page);
  if (!left || !right) return false;
  const first = firstShared(left.stays.dates, right.stays.dates);
  return (
    first !== null &&
    !isBefore(date, first) &&
    isBefore(first, one.dates.to) &&
    isBefore(first, other.dates.to)
  );
}

/** Look through two ordered date indexes once, only for neighbours that could otherwise supply a duplicate. */
const SHARED = new WeakMap<Notches, WeakMap<Notches, ExactDate | null>>();

function firstShared(left: Notches, right: Notches): ExactDate | null {
  let others = SHARED.get(left);
  if (!others) {
    others = new WeakMap();
    SHARED.set(left, others);
  }
  const found = others.get(right);
  if (found !== undefined) return found;
  let first: ExactDate | null = null;
  let [a, b] = [0, 0];
  while (a < left.length && b < right.length) {
    const date = left[a] as ExactDate;
    const order = compareDates(date, right[b] as ExactDate);
    if (order < 0) a += 1;
    else if (order > 0) b += 1;
    else {
      first = date;
      break;
    }
  }
  others.set(right, first);
  return first;
}

/**
 * Whether another page may hold what a page holds, right before it in time or right after it. A page that has room for them
 * holds things of several sizes, so the other may hold larger ones too.
 */
function isNextInTime(page: StaysPage, other: StaysPage, { radius }: LivesOutside): boolean {
  const follows = (first: Stretch, next: Stretch) => compareDates(first.to, next.from) === 0;
  if (!follows(page.dates, other.dates) && !follows(other.dates, page.dates)) return false;
  if (page.standsFor !== other.standsFor || !haveMet(page.tile, other.tile)) return false;
  return levelOfStay(radius, other.largest) <= levelOfStay(radius, page.largest);
}

/** Whether two tiles have any ground in common. Drop the finer steps to compare them at the coarser level. */
export function haveMet(one: Tile, other: Tile): boolean {
  if (one.face !== other.face) return false;
  const level = Math.min(one.level, other.level);
  const a = one.level - level;
  const b = other.level - level;
  return one.x >> a === other.x >> b && one.y >> a === other.y >> b;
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
