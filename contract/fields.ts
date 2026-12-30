import { kelvin } from './amounts.ts';
import { andThen, optional, type Reader, record, say, words } from './reading.ts';
import type { DateWithDoubt } from './time/given.ts';
import { type Dating, date, inOrder } from './time/life.ts';

/** A prepared frame of a luminous cloud. X changes fastest, then Y, then Z. Sample centres fill its bounding cube. */
export interface Field {
  readonly date: DateWithDoubt;
  readonly kelvin: number;
  /** A relative intensity from 0 to 2 at each sample. The midpoint is the original glow. */
  readonly grid?: string;
}

export const SIDE = 16;
export const LEVELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function fields(terms: Dating): Reader<readonly Field[]> {
  const grid = words('one letter of the 64 levels for each of the 4096 samples', /^[A-Za-z0-9_-]{4096}$/);
  const frames = inOrder(record<Field>({ date: date(terms), kelvin, grid: optional(grid) }));
  return andThen(frames, (keys, given) => {
    if (keys.length < 2 || keys.length > 20) return say(given, 'Give from two to twenty dates of the field.');
    if (!keys[0]?.grid || !keys.at(-1)?.grid)
      return say(given, 'Give a grid on at least the first and last dates.');
    return keys;
  });
}
