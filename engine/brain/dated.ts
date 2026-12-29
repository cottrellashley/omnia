import { dot } from '../../contract/directions.ts';
import type { GroundByDate } from '../../contract/ground-by-date.ts';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Globe, GroundAtDate, Lamp, Spot } from '../plan/plan.ts';
import { heightAt, shareThere } from './by-date.ts';
import type { Here } from './round.ts';
import { seasonOver } from './season.ts';
import type { Stand } from './stand.ts';

/* What the ground of a globe is like at a date: how its lamp stands over it, and how much of what comes and goes is there. */

/** Says of a globe with a picture of its ground what that is like at the date. */
export function atItsDate(
  globe: Globe,
  lamps: readonly Lamp[],
  things: ReadonlyMap<Id, Here>,
  stand: Stand,
): Globe {
  const { picture, of, axes } = globe;
  const here = things.get(of);
  if (!picture || !here) return globe;
  const told = here.outside.maps.find(({ name }) => name === picture.map)?.picture ?? {};
  const { lamp, season, evened } = seasonOver(here, lamps, things, stand);
  return {
    ...globe,
    dated: {
      lamp: axes.map((axis) => dot(axis, lamp)) as unknown as Spot,
      season,
      evened,
      ...grownBy(told, stand.rounds.date),
    },
  };
}

/** How much of what comes and goes over many years is there at a date. */
function grownBy(
  { lamps, ice, sea }: GroundByDate,
  date: ExactDate,
): Pick<GroundAtDate, 'lit' | 'ice' | 'sea'> {
  return { lit: shareThere(lamps, date), ice: ice ? shareThere(ice, date) : 0, sea: heightAt(sea, date) };
}
