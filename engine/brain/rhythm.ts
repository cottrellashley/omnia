import { dot } from '../../contract/directions.ts';
import { inSeconds } from '../../contract/time/dates.ts';
import type { Rhythm } from '../plan/plan.ts';
import { lightOf } from './balls.ts';
import type { Here } from './round.ts';

/**
 * How fast the days and the years of a body go by, while so many seconds of the block pass in a second of watching. A body
 * has days where its ground turns, and years where it goes round what gives it its light. A moon has the years of its
 * planet. `things` are all that is there round the picture.
 */
export function rhythmOf(here: Here, things: readonly Here[], pace: number): Rhythm | undefined {
  const { outside, fixed } = here;
  const { turn } = outside.frame;
  if (pace === 0 || !turn) return undefined;
  const often = Math.abs(pace);
  const { outside: round, fixed: lies } = whatGoesRound(here, things);
  const year = round.place && 'orbit' in round.place && inSeconds(round.place.orbit.period);
  const upright = lies.circle ? dot(lies.circle[2], fixed.axes[2]) : 1;
  return {
    // From one noon to the next a body turns a little further than once, for it has gone on along its circle meanwhile.
    days: often * Math.abs(1 / inSeconds(turn.period) - (year ? Math.sign(upright) / year : 0)),
    years: year ? often / year : 0,
    lean: Math.sqrt(Math.max(0, 1 - upright * upright)),
  };
}

/** The body itself, or the planet where it is a moon. */
function whatGoesRound(here: Here, things: readonly Here[]): Here {
  const parent = things.find(({ outside }) => outside.id === here.outside.parent);
  return parent?.ball && !lightOf(parent.ball) ? whatGoesRound(parent, things) : here;
}
