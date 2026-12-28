import type { Widths } from '../../contract/directory.ts';
import { compareDates, type ExactDate, type Stretch } from '../../contract/time/dates.ts';

/** A piece of date and scale: all the widths between two, on every date of a stretch. */
export interface Area {
  readonly dates: Stretch;
  readonly widths: Widths;
}

/** A piece of an area, and whether anything covers it. */
export interface Covered extends Area {
  readonly isCovered: boolean;
}

/** Cuts an area into pieces that are covered whole or not at all, in order of date and then of width. */
export function coverOf(whole: Area, by: readonly Area[]): Covered[] {
  return bandsOf(whole, by).flatMap(({ dates, covered }) => {
    const pieces = [
      ...covered.map((widths) => ({ dates, widths, isCovered: true })),
      ...gapsIn(whole.widths, covered).map((widths) => ({ dates, widths, isCovered: false })),
    ];
    return pieces.sort((a, b) => a.widths.from - b.widths.from);
  });
}

/** The pieces of an area that nothing covers. */
export function holesIn(whole: Area, by: readonly Area[]): Area[] {
  return coverOf(whole, by).flatMap(({ isCovered, ...area }) => (isCovered ? [] : [area]));
}

/** What two areas share, if anything. */
export function sharedBy(one: Area, other: Area): Area | undefined {
  const from = later(one.dates.from, other.dates.from);
  const to = earlier(one.dates.to, other.dates.to);
  const least = Math.max(one.widths.from, other.widths.from);
  const most = Math.min(topOf(one.widths), topOf(other.widths));
  if (compareDates(from, to) >= 0 || least >= most) return undefined;
  return { dates: { from, to }, widths: widthsBetween(least, most) };
}

/** What lies in an area, each piece of it cut off at the edges. */
export function within<Any extends Area>(whole: Area, areas: readonly Any[]): Any[] {
  return areas.flatMap((area) => {
    const shared = sharedBy(whole, area);
    return shared ? [{ ...area, ...shared }] : [];
  });
}

/** The end of some widths. Those that go up to the top of the ruler end nowhere. */
export function topOf({ to = Number.POSITIVE_INFINITY }: Widths): number {
  return to;
}

export function widthsBetween(from: number, to: number): Widths {
  return Number.isFinite(to) ? { from, to } : { from };
}

/** A stretch of dates on which the same widths are covered, and those widths, from the narrowest up. */
interface Band {
  readonly dates: Stretch;
  readonly covered: readonly Widths[];
}

/** Cuts the dates wherever something starts or ends, so that between two cuts the same widths are covered. */
function bandsOf(whole: Area, by: readonly Area[]): Band[] {
  const inside = widestOf(by.flatMap((area) => sharedBy(whole, area) ?? []));
  const dates = inside
    .flatMap(({ dates }) => [dates.from, dates.to])
    .concat(whole.dates.from, whole.dates.to)
    .sort(compareDates)
    .filter((date, at, all) => at === 0 || compareDates(all[at - 1] as ExactDate, date) < 0);
  const bands: Band[] = [];
  for (const [at, to] of dates.entries()) {
    const from = dates[at - 1];
    if (!from) continue;
    const covered = joined(
      inside.filter(({ dates }) => isWithin({ from, to }, dates)).map(({ widths }) => widths),
    );
    const before = bands.at(-1);
    // Where nothing changes for the zoom, two bands are one.
    if (before && JSON.stringify(before.covered) === JSON.stringify(covered)) {
      bands[bands.length - 1] = { dates: { from: before.dates.from, to }, covered };
    } else {
      bands.push({ dates: { from, to }, covered });
    }
  }
  return bands;
}

/** The areas that cover as much as all of them do. One that lies whole in another adds nothing, and there may be many. */
function widestOf(areas: readonly Area[]): Area[] {
  const widest: Area[] = [];
  for (const area of areas.toSorted((a, b) => a.widths.from - b.widths.from)) {
    const isInAnother = widest.some(({ dates, widths }) => {
      return topOf(area.widths) <= topOf(widths) && isWithin(area.dates, dates);
    });
    if (!isInAnother) widest.push(area);
  }
  return widest;
}

function isWithin(inner: Stretch, outer: Stretch): boolean {
  return compareDates(outer.from, inner.from) <= 0 && compareDates(inner.to, outer.to) <= 0;
}

/** Widths that touch or overlap, made one. */
function joined(all: readonly Widths[]): Widths[] {
  const whole: Widths[] = [];
  for (const next of all.toSorted((a, b) => a.from - b.from)) {
    const last = whole.at(-1);
    if (!last || topOf(last) < next.from) whole.push(next);
    else whole[whole.length - 1] = widthsBetween(last.from, Math.max(topOf(last), topOf(next)));
  }
  return whole;
}

/** What some widths leave open in others. */
function gapsIn(whole: Widths, covered: readonly Widths[]): Widths[] {
  const starts = [whole.from, ...covered.map(topOf)];
  const ends = [...covered.map(({ from }) => from), topOf(whole)];
  return starts.flatMap((from, at) => {
    const to = ends[at] as number;
    return from < to ? [widthsBetween(from, to)] : [];
  });
}

export function later(a: ExactDate, b: ExactDate): ExactDate {
  return compareDates(a, b) < 0 ? b : a;
}

export function earlier(a: ExactDate, b: ExactDate): ExactDate {
  return compareDates(a, b) < 0 ? a : b;
}
