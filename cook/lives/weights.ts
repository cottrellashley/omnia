import type { StaysPage } from '../../contract/lives.ts';
import { rowOf } from '../../contract/lives-rows.ts';
import { compareDates, type Stretch } from '../../contract/time/dates.ts';
import type { Named } from './by-date.ts';

/*
 * What the pages of stays that are named for one tile take in its page of the directory. Each has a row of its own there.
 * The dates, the spans and the models that the rows speak of stand once. So each of those weighs once too, for as long as
 * any row that speaks of it is there.
 */

/** What one page of stays adds: its row, and what it shares with others. */
export interface Weight {
  readonly dates: Stretch;
  readonly row: number;
  readonly shares: readonly Shared[];
}

interface Shared {
  /** The same for two pages that share it. */
  readonly called: string;
  readonly bytes: number;
}

/** A page of the directory has no room for more dates or models than this has digits. So no row is longer than it counts. */
const LAST = 9_999;
const AT_THE_END = { date: () => LAST, span: () => LAST, model: () => LAST };

export function weightOf(page: StaysPage): Weight {
  const { dates, longest, models } = page;
  const shared = (sort: string, value: unknown): Shared => {
    const written = JSON.stringify(value);
    return { called: `${sort} ${written}`, bytes: written.length + 1 };
  };
  return {
    dates,
    row: JSON.stringify(rowOf(page, AT_THE_END)).length + 1,
    shares: [
      shared('date', dates.from),
      shared('date', dates.to),
      ...(longest ? [shared('span', longest)] : []),
      ...models.map((model) => shared('model', model)),
    ],
  };
}

/** What some pages take together, date by date. */
export function together(weights: readonly Weight[]): Named[] {
  const shared = new Map<string, { readonly bytes: number; readonly dates: Stretch[] }>();
  for (const { dates, shares } of weights) {
    for (const { called, bytes } of shares) {
      const known = shared.get(called);
      if (known) known.dates.push(dates);
      else shared.set(called, { bytes, dates: [dates] });
    }
  }
  return [
    ...weights.map(({ row, dates }) => ({ bytes: row, dates })),
    ...[...shared.values()].flatMap(({ bytes, dates }) => joined(dates).map((dates) => ({ bytes, dates }))),
  ];
}

/** The most that some pages can take on any date. */
export function atMost(weights: readonly Weight[]): number {
  const ofShares = ({ shares }: Weight) => shares.reduce((sum, { bytes }) => sum + bytes, 0);
  return weights.reduce((sum, weight) => sum + weight.row + ofShares(weight), 0);
}

/** Some stretches of dates, with those that overlap or touch made into one. */
function joined(dates: readonly Stretch[]): Stretch[] {
  const apart: Stretch[] = [];
  for (const { from, to } of dates.toSorted((a, b) => compareDates(a.from, b.from))) {
    const last = apart.at(-1);
    if (last && compareDates(from, last.to) <= 0) {
      if (compareDates(to, last.to) > 0) apart[apart.length - 1] = { from: last.from, to };
    } else apart.push({ from, to });
  }
  return apart;
}
