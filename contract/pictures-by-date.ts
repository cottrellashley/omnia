import type { TilesOfSheet } from './pictures.ts';
import { addSpan, compareDates, type ExactDate, type Span } from './time/dates.ts';

/*
 * Which of the sheets that hold a tile shows there, and when.
 *
 * A sheet with a life shows from its start to its end. A sheet without one shows the usual look of the ground: on every
 * date on which no other does. Each change begins on the date on which one sheet takes over from another. It lasts as long
 * as the sheet that comes says, or, where the usual look comes back, as long as the one that goes had taken to come.
 */

/** When a sheet shows, and how long it takes to come in. */
export type SheetInTime = Pick<TilesOfSheet, 'life' | 'takes'>;

/** What shows on a tile from a date on. */
export interface Turn {
  /** Left out for the first, which shows since the map began. */
  readonly from?: ExactDate;
  /** The place of the sheet in the list of all that hold the tile. Left out where no sheet says how the ground looks. */
  readonly sheet?: number;
  /** How long the change takes. Left out where it is over at once. */
  readonly takes?: Span;
}

/** All that a tile shows, in order of date. No two of the sheets may have a life at one time. */
export function turnsOf(sheets: readonly SheetInTime[]): Turn[] {
  const usual = sheets.findIndex(({ life }) => !life);
  const usually = usual < 0 ? {} : { sheet: usual };
  const dated = [...sheets.entries()].filter(([, { life }]) => life);
  dated.sort(([, one], [, other]) => {
    const [begins, later] = [one.life?.start?.date, other.life?.start?.date];
    if (!begins || !later) return Number(later === undefined) - Number(begins === undefined);
    return compareDates(begins, later);
  });
  const turns: Turn[] = dated.length === 0 || dated[0]?.[1].life?.start ? [usually] : [];
  for (const [at, [sheet, { life, takes }]] of dated.entries()) {
    const slowly = takes ? { takes } : {};
    turns.push({ ...(life?.start && { from: life.start.date }), sheet, ...slowly });
    const next = dated[at + 1]?.[1].life?.start?.date;
    if (!life?.end || (next && compareDates(next, life.end.date) <= 0)) continue;
    turns.push({ from: life.end.date, ...usually, ...slowly });
  }
  return turns;
}

/** The first turn that begins before the change to the one before it is over. */
export function tooSoon(turns: readonly Turn[]): Turn | undefined {
  return turns.find(({ from }, at) => {
    const before = turns[at - 1];
    if (!from || !before?.from || !before.takes) return false;
    return compareDates(addSpan(before.from, before.takes), from) > 0;
  });
}
