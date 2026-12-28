import type { MapOnGlobe } from '../../contract/parts.ts';
import type { World } from '../../contract/world.ts';
import { smallWorld } from './cooked.ts';
import { placeFrom } from './shapes.ts';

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

/**
 * The small world with a globe that changes all over: a land round the middle of every face, which drifts, and ice on all of
 * them, which comes and goes in steps five times as often. The later it is, the closer together the dates lie. Nothing on
 * its maps is small, so only the faces have tiles.
 */
export function drifting(dates: number): World {
  const world = smallWorld({ 'detail: 200': 'detail: 8000' });
  const parts = world.parts.map((part): World['parts'][number] => {
    const [land] = part.kind === 'map on a globe' ? part.layers : [];
    if (part.kind !== 'map on a globe' || !land) return part;
    const [ice, lands] = [allOver(dates, 1, 24, 8), allOver(dates, 5, 30, 0.5)];
    return {
      ...part,
      layers: [
        { ...land, keys: lands },
        { ...land, name: 'ice', change: 'jumps', keys: ice },
      ],
    };
  });
  return { ...world, parts };
}

/** One key out of every so many, with one rough outline on each face. They turn, and go a little to and fro. */
function allOver(
  dates: number,
  every: number,
  far: number,
  reach: number,
): MapOnGlobe['layers'][number]['keys'] {
  const middles = [0, 90, 180, -90].map((east) => [east, 0] as const);
  const doubt = { days: 0, nanoseconds: 0 };
  return Array.from({ length: Math.ceil(dates / every) }, (_, count) => {
    const at = count * every;
    const shapes = [...middles, [0, 89] as const, [0, -89] as const].map((middle, face) => {
      const around = placeFrom(middle, 60 * face + (reach * at) / every, reach);
      const outline = Array.from({ length: 40 }, (_, corner) => {
        const out =
          0.7 +
          0.2 * Math.sin(corner * 2.1 + face) +
          0.1 * Math.sin(corner * 5.3 + (reach * at) / every / 40);
        return placeFrom(around, 9 * corner, far * out);
      });
      return { outline };
    });
    const day = Math.round(-200_000 * (1 - at / dates) ** 3) - (dates - at);
    return { date: { date: { day, nanoseconds: 0 }, doubt }, shapes };
  });
}
