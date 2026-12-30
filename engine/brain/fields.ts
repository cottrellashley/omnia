import type { Field } from '../../contract/fields.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';
import type { CloudSeen } from '../plan/plan.ts';

/** Keep the same pair while the clock is between these keys, even when travelling backwards. */
export function fieldAt(frames: readonly Field[], date: ExactDate): NonNullable<CloudSeen['field']> {
  const last = frames.findIndex((frame) => compareDates(frame.date.date, date) > 0);
  const index = last < 0 ? frames.length - 1 : Math.max(1, last);
  const a = frames[index - 1] as Field;
  const b = frames[index] as Field;
  const between = (from: Field, to: Field) =>
    last === -1 ? 1 : last === 0 ? 0 : shareGone(from.date.date, to.date.date, date);
  // Heat can change considerably while a large structure is almost still. The first and last always have a grid.
  let left = index - 1;
  let right = index;
  while (left > 0 && !frames[left]?.grid) left--;
  while (right < frames.length - 1 && !frames[right]?.grid) right++;
  const first = frames[left] as Field;
  const next = frames[right] as Field;
  return {
    first: first.grid as string,
    next: next.grid as string,
    share: between(first, next),
    kelvin: a.kelvin + between(a, b) * (b.kelvin - a.kelvin),
  };
}
