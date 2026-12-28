import type { Id } from '../../contract/names.ts';
import type { MapLayer, MapShape } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from './exists.ts';
import { thingIn } from './ground.ts';
import { isInside } from './outlines.ts';
import { carried } from './plates.ts';
import { inDegrees, type Side } from './sides.ts';
import { inOne } from './time.ts';

/* What the maps of a body show at a place on its ground. */

/** A layer that has an outline at a place, and that outline. Of several it is one on the plate that the layer names first. */
export interface Layer {
  readonly layer: MapLayer;
  readonly shape: MapShape;
}

/** Every layer that has something at a place on a date, from the lowest to the highest. The place is given as it lies then. */
export function layersOver(world: World, body: Id, place: Side, date: ExactDate): Layer[] {
  return world.parts.flatMap((part) => {
    const life = part.life ?? thingIn(world, body).life;
    if (part.kind !== 'map on a globe' || part.of !== body || !isDuring(life, date)) return [];
    return part.layers.flatMap((layer) => {
      const there = outlinesAt(layer, life.start.date, date).filter(({ outline, plate }) => {
        return isInside(outline, inDegrees(carried(world, body, place, plate, date, 'back')));
      });
      const named = layer.keys.flatMap(({ shapes }) => shapes.map(({ plate }) => plate));
      const [shape] = there.sort((one, other) => named.indexOf(one.plate) - named.indexOf(other.plate));
      return shape ? { layer, shape } : [];
    });
  });
}

/**
 * The outlines of a layer at a date, each as it lies when its plate has turned by 0. Its first key stands at the start of
 * the map where it has no date of its own. Before that key the layer shows nothing.
 */
export function outlinesAt(
  { change, keys }: MapLayer,
  start: ExactDate,
  date: ExactDate,
): readonly MapShape[] {
  const [now, dates] = [inOne(date), keys.map((key) => inOne(key.date?.date ?? start))];
  const at = dates.findLastIndex((from) => from <= now);
  const [key, next] = [keys[at], keys[at + 1]];
  const [from = 0n, to = 0n] = dates.slice(at, at + 2);
  if (!key) return [];
  if (change !== 'grows' || !next) return key.shapes;
  // A share of the way, in ordinary numbers. The two dates may lie so far apart that they have no exact difference there.
  const share = Number(((now - from) * 2n ** 60n) / (to - from)) / 2 ** 60;
  return key.shapes.map((shape, s) => {
    const later = next.shapes[s]?.outline ?? shape.outline;
    return { ...shape, outline: shape.outline.map((place, p) => between(place, later[p] ?? place, share)) };
  });
}

/** So much of the shortest way from one place to another, gone at one speed. */
export function between(from: Pair, to: Pair, share: number): Pair {
  const [start, end] = [wayTo(from), wayTo(to)];
  const [across, along] = [Math.hypot(...cross(start, end)), dot(start, end)];
  const angle = Math.atan2(across, along);
  if (angle === 0) return from;
  const [x, y, z] = [0, 1, 2].map((axis) => {
    return (
      ((start[axis] ?? 0) * Math.sin((1 - share) * angle) + (end[axis] ?? 0) * Math.sin(share * angle)) /
      across
    );
  }) as [number, number, number];
  return [(Math.atan2(y, x) * 180) / Math.PI, (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI];
}

type Way = readonly [x: number, y: number, z: number];

function wayTo([longitude, latitude]: Pair): Way {
  const [east, north] = [(longitude * Math.PI) / 180, (latitude * Math.PI) / 180];
  return [Math.cos(north) * Math.cos(east), Math.cos(north) * Math.sin(east), Math.sin(north)];
}

function dot(a: Way, b: Way): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Way, b: Way): Way {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
