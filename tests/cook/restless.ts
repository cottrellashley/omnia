import type { MapOnGlobe } from '../../contract/parts.ts';
import type { World } from '../../contract/world.ts';
import { smallWorld } from './cooked.ts';

/** The small world with a layer of sixteen islands, one on each tile of level 2 of a face. All move on every date. */
export function restless(dates: number): World {
  const world = smallWorld({ 'detail: 200': 'detail: 1000' });
  const parts = world.parts.map((part): World['parts'][number] => {
    if (part.kind !== 'map on a globe') return part;
    return { ...part, layers: [...part.layers, islandsOn(dates, part)] };
  });
  return { ...world, parts };
}

function islandsOn(dates: number, { layers: [land] }: MapOnGlobe): MapOnGlobe['layers'][number] {
  if (!land) throw new Error('The small world has no land.');
  const places = [-34, -11, 11, 34];
  const doubt = { days: 0, nanoseconds: 0 };
  return {
    ...land,
    name: 'islands',
    change: 'jumps',
    keys: Array.from({ length: dates }, (_, at) => {
      const size = 1 + (at % 7) / 10;
      const shapes = places.flatMap((east) => {
        return places.map((north) => ({
          outline: [
            [east, north],
            [east + size, north],
            [east + size, north + size],
            [east, north + size],
          ] as const,
        }));
      });
      return { date: { date: { day: -200_000 + at * 1000, nanoseconds: 0 }, doubt }, shapes };
    }),
  };
}
