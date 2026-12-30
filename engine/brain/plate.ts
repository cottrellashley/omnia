import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf } from '../../contract/directions.ts';
import { type LayerOutlines, pageOfOutlinesAt } from '../../contract/outlines.ts';
import type { LayerOutside, MapOutside, Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { MapShape } from '../../contract/parts.ts';
import type { Carrier, Pair } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import { timesRound } from '../../contract/shapes.ts';
import { addSpan, compareDates, type ExactDate, rightBefore } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { pictureOn } from './layers.ts';
import { carriedBy, carry } from './over.ts';
import { lookingFrom, plus, times } from './vectors.ts';

/* Which plate carries the ground at a place. No tile can tell, so it takes the pages with the outlines of the maps. */

/** The pages that say which plate carries what, on the ground of a body at a date. */
export function pagesOfPlates(body: Outside, date: ExactDate): readonly PageName[] {
  return mapsWithPlates(body, date).map(({ page }) => page);
}

/**
 * An explicit request to follow land can start on a picture that has already covered the last
 * moving outlines. Use their last instant only at an authored join. No search across missing eras.
 */
export function dateForPlate(body: Outside, date: ExactDate): ExactDate {
  const picture = pictureOn(body, date);
  const takes = picture?.picture?.takes;
  if (!takes || pagesOfPlates(body, date).length) return date;
  const end = addSpan((picture.life ?? body.life).start.date, takes);
  if (compareDates(end, date) > 0) return date;
  const meets = body.maps.some(
    (map) => map.life?.end && compareDates(map.life.end.date, end) === 0 && map.layers.some(carries),
  );
  return meets ? rightBefore(end) : date;
}

/** The maps with a layer whose plates can carry a place, from the lowest up, each with the page that says where that lies. */
function mapsWithPlates(body: Outside, date: ExactDate) {
  return mapsOn(body, date).flatMap((map) => {
    const carrying = new Set(map.layers.filter(carries).map(({ name }) => name));
    const page = carrying.size > 0 ? pageOfOutlinesAt(map, date) : undefined;
    return page === undefined ? [] : [{ page, carrying }];
  });
}

function carries({ change, shown }: LayerOutside): boolean {
  return change === 'moves' && shown === 'always';
}

/**
 * The plate that carries the ground at a place: that of the highest layer that moves, is always shown, and has an outline
 * there. In one layer a continuing pin can keep its carrier where it still contains the place. Otherwise the first
 * outline counts. Where there is none, nothing carries the ground. The place is given as it lies at the date.
 */
export function plateUnder(
  body: Outside,
  place: Pair,
  date: ExactDate,
  outlines: (page: PageName) => readonly LayerOutlines[],
  prefer?: string,
): Carrier | undefined {
  /** The place as it lies when a plate has turned by 0, by the plate. */
  const places = new Map<Carrier | undefined, Pair>();
  const isUnder = ({ outline, plate }: MapShape): boolean => {
    const here = places.get(plate) ?? carry(place, carriedBy(plate, body, date), 'back');
    places.set(plate, here);
    return timesRound(outline.map(directionOf), directionOf(here)) !== 0;
  };
  for (const { page, carrying } of mapsWithPlates(body, date).toReversed()) {
    for (const { layer, keys } of outlines(page).toReversed()) {
      if (!carrying.has(layer)) continue;
      const now = keys.findLast(({ from }) => compareDates(from, date) <= 0);
      if (prefer && now?.shapes.some((shape) => shape.plate === prefer && isUnder(shape))) return prefer;
      const shape = now?.shapes.find(isUnder);
      if (shape) return shape.plate;
    }
  }
  return undefined;
}

/** So many places round one are asked for what carries the ground there. */
const ROUND = 8;

/** The same, or where nothing carries the ground at the place, what does so at the first of some places so far round it. */
export function plateNear(
  body: Outside,
  place: Pair,
  degrees: number,
  date: ExactDate,
  outlines: (page: PageName) => readonly LayerOutlines[],
): Carrier | undefined {
  const own = plateUnder(body, place, date, outlines);
  if (own !== undefined) return own;
  const [right, up, out] = lookingFrom(place);
  const [sine, cosine] = sineAndCosine(degrees);
  for (let at = 0; at < ROUND; at += 1) {
    const [high, aside] = sineAndCosine((360 / ROUND) * at);
    const way = plus(times(cosine, out), times(sine, plus(times(aside, right), times(high, up))));
    const near = plateUnder(body, pairOf(way), date, outlines);
    if (near !== undefined) return near;
  }
  return undefined;
}

/** The maps that are there at a date, from the lowest up. */
export function mapsOn({ life, maps }: Outside, date: ExactDate): readonly MapOutside[] {
  return maps.filter((map) => isThere(date, map.life ?? life));
}
