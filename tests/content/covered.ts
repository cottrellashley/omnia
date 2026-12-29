import { depthOf } from '../../contract/ground-by-date.ts';
import type { MapKey, MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { timesRound } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, type Span } from '../../contract/time/dates.ts';
import { heightAt, shareThere } from '../../engine/brain/by-date.ts';
import { cornersOf, onTheirWay, toDirection } from '../oracles/distances.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { inOne } from '../oracles/time.ts';
import { changesOf, lookedUp, type Sheet } from './sheets.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/* What covers a place on our Earth on a date, as its recipes have it, asked the slow way. */

export const EARTH = inCosmos('earth');

const mapsOfEarth = cosmos.parts.filter(
  (part): part is MapOnGlobe => part.kind === 'map on a globe' && part.of === EARTH,
);

/** The layers of a sort that last on a date, by what their map is called. */
export function layersOn(
  date: ExactDate,
  isMeant: (layer: MapLayer, map: MapOnGlobe) => boolean,
): MapLayer[] {
  const now = inOne(date);
  return mapsOfEarth.flatMap((map) => {
    const { start, end } = map.life ?? cosmos.things.find(({ id }) => id === EARTH)?.life ?? {};
    const lasts = start && inOne(start.date) <= now && (!end || now < inOne(end.date));
    return lasts ? map.layers.filter((layer) => isMeant(layer, map)) : [];
  });
}

/**
 * Whether something of these layers covers a place on a date. The place is one of that date, and not of today.
 *
 * A plate carries whatever is drawn on it as one piece. So the place is taken back to where that plate has it as it was
 * drawn, and no corner has to be moved.
 */
export function covers(layers: readonly MapLayer[], place: Direction, date: ExactDate): boolean {
  const now = inOne(date);
  const found = new Map<string, Direction>();
  const asDrawn = (plate: string): Direction => {
    const known = found.get(plate) ?? takenBack(place, plate, date);
    found.set(plate, known);
    return known;
  };
  return layers.some(({ keys, change }) => {
    const at = keys.findLastIndex((key) => !key.date || inOne(key.date.date) <= now);
    const [last, next] = [keys[at], keys[at + 1]];
    if (!last) return false;
    const share = last.date && next?.date ? gone(last, next, now) : 0;
    // What blends shows more of the one key or more of the other. What grows is on its way between the two.
    const key = change === 'blends' && next && share > 0.5 ? next : last;
    return key.shapes.some(({ outline, plate = 'none' }, which) => {
      const [here, there] = [outline, next?.shapes[which]?.outline ?? outline].map(cornersOf);
      const corners =
        change === 'grows' ? onTheirWay(here as Direction[], there as Direction[], share) : here;
      // An outline that has shrunk to one point covers nothing.
      return timesRound(corners as Direction[], asDrawn(plate)) !== 0;
    });
  });
}

function gone(key: MapKey, next: MapKey, now: bigint): number {
  const [from, to] = [key, next].map(({ date }) => inOne((date as { date: ExactDate }).date)) as [
    bigint,
    bigint,
  ];
  return Number(((now - from) * 1_000_000n) / (to - from)) / 1_000_000;
}

function takenBack(place: Direction, plate: string, date: ExactDate): Direction {
  if (plate === 'none') return place;
  const [x, y, z] = place;
  const pair: Pair = [(Math.atan2(y, x) * 180) / Math.PI, (Math.asin(z) * 180) / Math.PI];
  return toDirection(inDegrees(carried(cosmos, EARTH, side(pair), plate, date, 'back')));
}

/** The picture of the Earth from above, which hides every other map from the date on which it is all there. */
const { picture, life } = mapsOfEarth.find(({ name }) => name === 'today') as MapOnGlobe;
export const PICTURE_FROM = addSpan(life?.start?.date as ExactDate, picture?.takes as Span);

/** What the picture tells of what changes, at the finest level that holds the whole Earth. It is read once it is asked for. */
let changes: readonly Sheet[] | undefined;

function toldOf([longitude, latitude]: Pair) {
  changes ??= changesOf('earth', 4);
  const [snow = 0, , deep = 0, ice = 0] = lookedUp(changes, longitude, latitude, 1);
  return { snow, deep, ice };
}

/** Whether the sea has left a place dry in a year that lies under it today, as the picture tells it. */
export function fellDry(place: Pair, year: number): boolean {
  const { deep } = toldOf(place);
  return deep < 118 && -heightAt(picture?.sea, dateOf(`${year}`)) > depthOf(deep);
}

/** Whether a place lies under ice in a year, or on a date. */
export function underIce(place: Pair, when: number | ExactDate): boolean {
  const date = typeof when === 'number' ? dateOf(`${when}`) : when;
  if (compareDates(date, PICTURE_FROM) >= 0) {
    return toldOf(place).ice / 255 + shareThere(picture?.ice, date) > 1;
  }
  return covers(
    layersOn(date, ({ look }) => look === 'ice'),
    toDirection(place),
    date,
  );
}
