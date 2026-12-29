import { mapsAt } from '../../contract/climate-page.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { ClimateSeen } from '../plan/plan.ts';
import { shareOut } from './coming.ts';
import { isAnyOpen } from './layers.ts';

/*
 * The climate that the land of a ball takes its colours from.
 *
 * One page holds that of a globe for all dates. A picture of the ground has colours of its own. So the page is asked for where
 * the layers of a map lie open. Until it is here, the land goes by the latitude alone.
 */

/** The page with the climate of a ball, where the layers on it take their colours from one. */
export function climateShownOn(outside: Outside, view: View): PageName | undefined {
  const { climate } = outside;
  return climate !== undefined && isAnyOpen(outside, view) ? climate : undefined;
}

/** What a plan says of such a climate, once its page is held. */
export function climateSeen(known: Known, page: PageName, date: ExactDate): ClimateSeen | undefined {
  const held = known.climate(page);
  return held && { page, ...mapsAt(held, date), come: shareOut(known.late?.get(page) ?? Infinity) };
}
