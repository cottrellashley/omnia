import type { Plate } from '../../contract/parts.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';

/** How far a plate has turned at a date, in degrees. Between two dates it turns at one speed, and elsewhere it rests. */
export function degreesOfPlate({ turns }: Pick<Plate, 'turns'>, date: ExactDate): number {
  const after = turns.findIndex((turn) => compareDates(turn.date.date, date) > 0);
  const [before, next] = [turns[after < 0 ? turns.length - 1 : after - 1], turns[after]];
  if (!before || !next) return (before ?? next)?.by ?? 0;
  return before.by + (next.by - before.by) * shareGone(before.date.date, next.date.date, date);
}
