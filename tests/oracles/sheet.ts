import type { Ground, GroundShape } from '../../contract/ground.ts';
import type { Pair } from '../../contract/places.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isDuring } from './exists.ts';

/*
 * What covers a piece of ground, found on its flat sheet in the plainest way: by walking along every line in very small
 * steps. It knows of no globe and of no tile.
 */

/** How many steps there are from one point of a line to the next, and round a corner. */
const STEPS = 48;
const ROUND = 120;

/** One shape of a layer: how deep a place lies in it, in metres, and places all along its edge. */
interface Laid {
  /** It is less than 0 for a place outside. */
  depth(place: Offset): number;
  readonly edge: readonly Offset[];
}

/** What a layer covers at a date. */
export interface Covering {
  /** How far a place lies from where the layer ends, in metres. It is less than 0 where nothing of the layer lies. */
  depth(place: Offset): number;
}

/** What a layer of a ground covers at a date. All its shapes together are one, so an edge inside another is none. */
export function coveringOf(ground: Ground, layer: string, date: ExactDate): Covering {
  const { shapes = [] } = ground.layers.find(({ name }) => name === layer) ?? {};
  const laid = shapes.filter(({ life }) => !life || isDuring(life, date)).map(layOut);
  const deepest = (place: Offset) => Math.max(-Infinity, ...laid.map(({ depth }) => depth(place)));
  // A step along a line that bends leaves its edge a little way inside of it.
  const slip = ground.detail / 200;
  const ends = laid.flatMap(({ edge }) => edge.filter((place) => deepest(place) < slip));
  return {
    depth(place) {
      const far = ends.reduce((least, end) => Math.min(least, between(place, end)), Infinity);
      return deepest(place) > 0 ? far : -far;
    },
  };
}

function layOut(shape: GroundShape): Laid {
  if ('outline' in shape) {
    const edge = walked(shape.outline, shape.bends, true);
    return {
      depth: (place) => (turnsRound(edge, place) === 0 ? -1 : 1) * farFrom(edge, place),
      edge,
    };
  }
  const line = walked(shape.along, shape.bends, false);
  const half = shape.width / 2;
  const [first, last] = [line[0], line.at(-1)] as [Offset, Offset];
  // It ends as far from the line as half of its width, on both sides and round both of its ends.
  const beside = line.slice(1).flatMap((to, at) => {
    const from = line[at] as Offset;
    const way = Math.atan2(to[1] - from[1], to[0] - from[0]);
    return [from, to].flatMap((place) => [
      around(place, half, way + 90 * DEGREE),
      around(place, half, way - 90 * DEGREE),
    ]);
  });
  const round = Array.from({ length: ROUND }, (_, at) => (at / ROUND) * 2 * Math.PI);
  // Round each of its points as well, because a sharp bend has a round corner.
  const corners = [first, last, ...shape.along].flatMap((place) =>
    round.map((way) => around(place, half, way)),
  );
  return { depth: (place) => half - farFrom(line, place), edge: [...beside, ...corners] };
}

const DEGREE = Math.PI / 180;

function around([east, north]: Offset, far: number, way: number): Offset {
  return [east + far * Math.cos(way), north + far * Math.sin(way)];
}

/** Places all along a line. The first one stands at the end once more where the line closes. */
function walked(points: readonly Offset[], bends: GroundShape['bends'], isClosed: boolean): Offset[] {
  const count = points.length;
  const spans = isClosed ? count : count - 1;
  const at = (place: number) => points[(place + count) % count] as Offset;
  const line = Array.from({ length: spans }, (_, span) => {
    const [from, to] = [at(span), at(span + 1)];
    const before = isClosed || span > 0 ? at(span - 1) : beyond(from, to);
    const after = isClosed || span + 2 < count ? at(span + 2) : beyond(to, from);
    return Array.from({ length: STEPS }, (_, step) => {
      const share = step / STEPS;
      return bends === 'smoothly' ? onCurve([before, from, to, after], share) : mixed(from, to, share);
    });
  }).flat();
  return [...line, at(spans)];
}

/** The place across an end of a line from the point next to that. */
function beyond(end: Offset, next: Offset): Offset {
  return mixed(next, end, 2);
}

/**
 * The curve of Catmull and Rom through four points, by the pyramid of Barry and Goldman (1988). It takes as long from
 * one point to the next as the root of the way between them.
 */
function onCurve(points: readonly [Offset, Offset, Offset, Offset], share: number): Offset {
  const times = [0];
  for (const [at, point] of points.entries()) {
    if (at > 0) times.push((times[at - 1] as number) + Math.sqrt(between(points[at - 1] as Offset, point)));
  }
  const time = (times[1] as number) + share * ((times[2] as number) - (times[1] as number));
  let row: Offset[] = [...points];
  // Each row goes over from one place of the row before to the next. The last ones do so between the two in the middle.
  for (const spread of [1, 2]) {
    row = row.slice(1).map((to, at) => {
      const [start, end] = [times[at] as number, times[at + spread] as number];
      return mixed(row[at] as Offset, to, (time - start) / (end - start));
    });
  }
  return mixed(row[0] as Offset, row[1] as Offset, share);
}

function mixed(from: Offset, to: Offset, share: number): Offset {
  return [from[0] + share * (to[0] - from[0]), from[1] + share * (to[1] - from[1])];
}

function between(a: Offset, b: Offset): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** How far a place is from the nearest point of a line that was walked. */
function farFrom(line: readonly Offset[], [east, north]: Offset): number {
  let least = Infinity;
  for (const [at, to] of line.entries()) {
    const from = line[at - 1] ?? to;
    const [x, y] = [to[0] - from[0], to[1] - from[1]];
    const long = x * x + y * y;
    const along = long === 0 ? 0 : ((east - from[0]) * x + (north - from[1]) * y) / long;
    const share = Math.min(1, Math.max(0, along));
    least = Math.min(least, Math.hypot(east - from[0] - share * x, north - from[1] - share * y));
  }
  return least;
}

/** How many times a closed line goes round a place: all the angles together under which somebody there sees its steps. */
function turnsRound(line: readonly Offset[], place: Offset): number {
  const angles = line.slice(1).map((to, at) => {
    const from = line[at] as Offset;
    const [a, b] = [
      Math.atan2(from[1] - place[1], from[0] - place[0]),
      Math.atan2(to[1] - place[1], to[0] - place[0]),
    ];
    return b - a - 2 * Math.PI * Math.round((b - a) / (2 * Math.PI));
  });
  return Math.round(angles.reduce((sum, angle) => sum + angle, 0) / (2 * Math.PI));
}

/** The direction on a globe of a place on a sheet that touches it. It lies on the line from the middle to that place. */
export function onGlobe([longitude, latitude]: Pair, [east, north]: Offset, radius: number): Direction {
  const [turn, rise] = [longitude * DEGREE, latitude * DEGREE];
  const [x, y, z] = [
    radius * Math.cos(rise) * Math.cos(turn) -
      east * Math.sin(turn) -
      north * Math.sin(rise) * Math.cos(turn),
    radius * Math.cos(rise) * Math.sin(turn) +
      east * Math.cos(turn) -
      north * Math.sin(rise) * Math.sin(turn),
    radius * Math.sin(rise) + north * Math.cos(rise),
  ];
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}
