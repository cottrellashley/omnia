import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import type { World } from '../../contract/world.ts';
import { inOne } from './time.ts';

/** Every thing and every happening that is there at a date, found by asking all of them in turn. */
export function whatExists(
  { things, happenings }: World,
  date: ExactDate,
): { readonly things: readonly Id[]; readonly happenings: readonly Id[] } {
  const isThere = ({ life }: { readonly life: Life }) => isDuring(life, date);
  return {
    things: things.filter(isThere).map(({ id }) => id),
    happenings: happenings.filter(isThere).map(({ id }) => id),
  };
}

/** From its start on, and until its end. At the instant of its end it is gone. */
export function isDuring({ start, end }: Life, date: ExactDate): boolean {
  if (inOne(date) < inOne(start.date)) return false;
  return end === undefined || inOne(date) < inOne(end.date);
}
