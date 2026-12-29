import type { MapKey, MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { timesRound } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { cornersOf, onTheirWay, toDirection } from '../oracles/distances.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { inOne } from '../oracles/time.ts';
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

/** Whether something of these layers covers a place on a date. The place is one of that date, and not of today. */
export function covers(layers: readonly MapLayer[], place: Direction, date: ExactDate): boolean {
  const now = inOne(date);
  return layers.some(({ keys, change }) => {
    const at = keys.findLastIndex((key) => !key.date || inOne(key.date.date) <= now);
    const [key, next] = [keys[at], keys[at + 1]];
    if (!key) return false;
    const share = change === 'grows' && key.date && next?.date ? gone(key, next, now) : 0;
    return key.shapes.some(({ outline, plate = 'none' }, which) => {
      const [here, there] = [outline, next?.shapes[which]?.outline ?? outline].map(cornersOf);
      const corners = share > 0 ? onTheirWay(here as Direction[], there as Direction[], share) : here;
      // An outline that has shrunk to one point covers nothing.
      return timesRound(underPlate(corners as Direction[], plate, date), place) !== 0;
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

function underPlate(corners: readonly Direction[], plate: string, date: ExactDate): readonly Direction[] {
  if (plate === 'none') return corners;
  return corners.map((corner) => {
    const [x, y, z] = corner;
    const place: Pair = [(Math.atan2(y, x) * 180) / Math.PI, (Math.asin(z) * 180) / Math.PI];
    return toDirection(inDegrees(carried(cosmos, EARTH, side(place), plate, date)));
  });
}

/** Whether a place lies under ice in a year, or on a date. */
export function underIce(place: Pair, when: number | ExactDate): boolean {
  const date = typeof when === 'number' ? dateOf(`${when}`) : when;
  return covers(
    layersOn(date, ({ look }) => look === 'ice'),
    toDirection(place),
    date,
  );
}
