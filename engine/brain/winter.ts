import { COLDER, EDGE_OF_SNOW, liesBy, SEASON, towardPole } from '../../contract/ground-by-date.ts';
import type { Outside } from '../../contract/outside.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { WinterSeen } from '../plan/plan.ts';
import { shareThere } from './by-date.ts';
import type { YearHere } from './year.ts';

/*
 * What a winter lays over a ground that is made by rule: snow, and ice on its water.
 *
 * The globe is drawn by the same number of the same place and by the same rule (`kit/shaders/by-date.wgsl`). So the ground
 * that comes out of a white globe is white, and in spring both get green on the same day.
 */

/** The same for the middle of a picture, by the number of snow there, and by how much of the most ice lies on the world. */
export function winterAt(
  { north, season: { season, evened } }: YearHere,
  number: number,
  ice: number,
): WinterSeen | undefined {
  const [now, before] = season;
  const covers = (lag: number, colder: number) => {
    const stood = now * Math.cos(2 * Math.PI * lag) + before * Math.sin(2 * Math.PI * lag);
    const by = liesBy(number, (1 - evened) * towardPole(north, stood), colder, ice);
    const share = Math.min(1, Math.max(0, (by / EDGE_OF_SNOW + 1) / 2));
    const lies = share * share * (3 - 2 * share);
    if (evened === 0) return lies;
    // Where rounds pass too fast to be followed, it is as white as the share of a round in which it is covered.
    const part = Math.min(1, Math.max(-1, by / Math.max(Math.hypot(now, before), 0.001)));
    return lies + evened * (0.5 + Math.asin(part) / Math.PI - lies);
  };
  const winter = { snow: covers(SEASON.snow, COLDER.snow), frozen: covers(SEASON.ice, COLDER.ice) };
  return winter.snow > 0 || winter.frozen > 0 ? winter : undefined;
}

/** How much of the most ice that there ever was lies on a globe at a date, by the picture of its ground. */
export function iceOn({ maps }: Pick<Outside, 'maps'>, date: ExactDate): number {
  const ice = maps.flatMap(({ picture }) => (picture?.ice ? [picture.ice] : []))[0];
  return ice ? shareThere(ice, date) : 0;
}
