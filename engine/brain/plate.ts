import { directionOf } from '../../contract/directions.ts';
import { type LayerOutlines, pageOfOutlinesAt } from '../../contract/outlines.ts';
import type { MapOutside, Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { MapShape } from '../../contract/parts.ts';
import type { Carrier, Pair } from '../../contract/places.ts';
import { timesRound } from '../../contract/shapes.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { carriedBy, carry } from './over.ts';

/* Which plate carries the ground at a place. No tile can tell, so it takes the pages with the outlines of the maps. */

/** The pages that say which plate carries what, on the ground of a body at a date. */
export function pagesOfPlates(body: Outside, date: ExactDate): readonly PageName[] {
  return mapsOn(body, date).flatMap((map) => pageOfOutlinesAt(map, date) ?? []);
}

/**
 * The plate that carries the ground at a place: that of the highest layer that moves, is always shown, and has an outline
 * there. Of two outlines in one layer the first counts. Where there is none, nothing carries the ground. The place is given
 * as it lies at the date.
 */
export function plateUnder(
  body: Outside,
  place: Pair,
  date: ExactDate,
  outlines: (page: PageName) => readonly LayerOutlines[],
): Carrier | undefined {
  /** The place as it lies when a plate has turned by 0, by the plate. */
  const places = new Map<Carrier | undefined, Pair>();
  const isUnder = ({ outline, plate }: MapShape): boolean => {
    const here = places.get(plate) ?? carry(place, carriedBy(plate, body, date), 'back');
    places.set(plate, here);
    return timesRound(outline.map(directionOf), directionOf(here)) !== 0;
  };
  for (const page of pagesOfPlates(body, date).toReversed()) {
    for (const { keys } of outlines(page).toReversed()) {
      const now = keys.findLast(({ from }) => compareDates(from, date) <= 0);
      const shape = now?.shapes.find(isUnder);
      if (shape) return shape.plate;
    }
  }
  return undefined;
}

/** The maps that are there at a date, from the lowest up. */
function mapsOn({ life, maps }: Outside, date: ExactDate): readonly MapOutside[] {
  return maps.filter((map) => isThere(date, map.life ?? life));
}
