import type { MapOnGlobe } from '../../contract/parts.ts';
import { type Direction, directionIn, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { View, Window } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Ground } from './ground.ts';
import { pictureOf, seenAt, widthAt } from './picture.ts';
import { groundOf, middleOf, onGround } from './pin.ts';
import { toNumber } from './precise.ts';
import { dot as preciseDot, subtract, type Vector } from './vectors.ts';

/**
 * The tiles of a map that a view needs: all those of one level which the picture shows any part of. A layer that moves
 * has tiles of its own for each plate, and there a plate is named. A view that lies over no ground, or over that of
 * another body, needs none.
 */
export function tilesFor(
  world: World,
  view: View,
  window: Window,
  { of, detail }: MapOnGlobe,
  plate?: string,
): Tile[] {
  const ground = groundOf(world, view);
  if (ground?.body !== of) return [];
  const { across, down } = window.quality;
  // On a sharper screen the ground is no sharper than on one that is so many pixels high.
  const pixels = Math.min(across, down, limits.pictures.groundLevel.atMostPixels);
  const pixel = widthAt(world, pictureOf(world, view), of, view.date) / pixels;
  // A map has no level that is finer than its data.
  const level = Math.min(levelFor(ground.radius, pixel), levelFor(ground.radius, detail));
  return tilesSeen(sightOf(world, view, window, ground, plate), level);
}

/** The coarsest level of a globe whose pixels are no larger than this. At level 0 a tile goes a quarter of the way round. */
export function levelFor(radius: number, pixel: number): number {
  let level = 0;
  for (let tile = (Math.PI / 2) * radius; tile / TILE_PIXELS > pixel; tile /= 2) level += 1;
  return level;
}

/** How a globe lies in a picture. All lengths are in radii of the globe. */
export interface Sight {
  /** Right and up in the picture, and the way to the eye, along the axes that the globe is cut by. */
  readonly eye: readonly [right: Direction, up: Direction, toEye: Direction];
  /** How far each edge of the picture lies from the middle of the globe. To the left and down, that is less than 0. */
  readonly edges: {
    readonly left: number;
    readonly right: number;
    readonly bottom: number;
    readonly top: number;
  };
  /**
   * In perspective, where the eye stands, and how near to it the edges lie. Both are seen from the middle of the globe: to
   * the right, up and toward the eye. Without this the picture is flat, and the eye stands nowhere.
   */
  readonly from?: { readonly stands: Direction; readonly edgesAt: number };
}

/** The places of a globe that its axes go through: longitude 0, longitude 90, and the pole. */
const ON_AXES = [
  [0, 0],
  [90, 0],
  [0, 90],
] as const;

function sightOf(world: World, view: View, window: Window, { body, radius }: Ground, plate?: string): Sight {
  const { date } = view;
  const picture = pictureOf(world, view);
  const { width, perspective } = picture;
  const middle = middleOf(world, body, date);
  // The globe of a plate is cut as it lies when that has turned by 0, so the plate has carried its axes along.
  const axes = ON_AXES.map((ground) => {
    return subtract(onGround(world, body, { ground, ...(plate !== undefined && { plate }) }, date), middle);
  });
  const alongGlobe = (way: Vector): Direction => {
    const [x = 0, y = 0, z = 0] = axes.map((axis) => toNumber(preciseDot(way, axis)) / radius);
    return [x, y, z];
  };
  const [right, up, toEye] = picture.eye;
  const [aside, above, toward] = seenAt(picture, middle);
  const short = Math.min(window.across, window.down);
  const edge = (side: number, middle: number) => ((side / short - middle) * width) / radius;
  const from = {
    stands: [edge(0, aside), edge(0, above), edge(short / perspective, toward)] as const,
    edgesAt: edge(0, toward),
  };
  return {
    ...(perspective > 0 && { from }),
    eye: [alongGlobe(right), alongGlobe(up), alongGlobe(toEye)],
    edges: {
      left: edge(-window.across / 2, aside),
      right: edge(window.across / 2, aside),
      bottom: edge(-window.down / 2, above),
      top: edge(window.down / 2, above),
    },
  };
}

/** The tiles of one level which a picture shows any part of. One that the picture only touches is among them. */
export function tilesSeen(sight: Sight, level: number): Tile[] {
  const picture = sidesSeen(sight);
  const isSeen = (tile: Tile) => keepAny([...picture, ...sidesOfTile(tile)]);
  let tiles = [0, 1, 2, 3, 4, 5].map((face): Tile => ({ face, level: 0, x: 0, y: 0 })).filter(isSeen);
  // Where nothing of a tile is seen, nothing of its quarters is, so only the quarters of the others are asked.
  for (let at = 1; at <= level; at += 1) tiles = tiles.flatMap(quartersOf).filter(isSeen);
  return tiles;
}

function quartersOf({ face, level, x, y }: Tile): Tile[] {
  const at = (right: number, up: number) => ({ face, level: level + 1, x: 2 * x + right, y: 2 * y + up });
  return [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
}

/** A plane that cuts the globe. It keeps what lies at least so far along a direction from the middle. */
interface Cut {
  readonly along: Direction;
  readonly least: number;
}

/**
 * A picture shows the near side of the globe, as far as its own four edges. In perspective the eye sees no further round
 * than its horizon, and each edge goes on as a plane that the eye stands in.
 */
export function sidesSeen({ eye: [right, up, toEye], edges, from }: Sight): Cut[] {
  const { left, right: rightmost, bottom, top } = edges;
  if (!from) {
    return [
      { along: toEye, least: 0 },
      { along: right, least: left },
      { along: opposite(right), least: -rightmost },
      { along: up, least: bottom },
      { along: opposite(up), least: -top },
    ];
  }
  const { stands, edgesAt } = from;
  const seen = ([x, y, z]: Direction): Direction => {
    const [a, b, c] = [0, 1, 2].map((axis) => {
      return x * (right[axis] ?? 0) + y * (up[axis] ?? 0) + z * (toEye[axis] ?? 0);
    }) as [number, number, number];
    return [a, b, c];
  };
  /** The plane through the eye and a point of an edge. It keeps what lies to one side of it, seen along the edge. */
  const through = (point: Direction, way: Direction): Cut => {
    const [x, y, z] = [stands[0] - point[0], stands[1] - point[1], stands[2] - point[2]] as const;
    const along = withLength(1, cross([x, y, z], way));
    return { along: seen(along), least: dot(along, point) };
  };
  const [upward, sideways]: [Direction, Direction] = [
    [0, 1, 0],
    [1, 0, 0],
  ];
  const far = Math.hypot(...stands);
  return [
    { along: seen(withLength(1, stands)), least: 1 / far },
    through([left, 0, edgesAt], opposite(upward)),
    through([rightmost, 0, edgesAt], upward),
    through([0, bottom, edgesAt], sideways),
    through([0, top, edgesAt], opposite(sideways)),
  ];
}

/** How far inside a picture a point of the globe lies, in radii. Less than 0 is outside. */
export function insideOf(sight: Sight, point: Direction): number {
  return Math.min(...sidesSeen(sight).map(({ along, least }) => dot(point, along) - least));
}

/** Each side of a tile is a piece of a line over its whole face. The two ends of that line give the cut most exactly. */
function sidesOfTile({ face, level, x, y }: Tile): Cut[] {
  const onFace = (across: number, up: number) => directionIn({ face, level: 0, x: 0, y: 0 }, across, up);
  const [left, right, bottom, top] = [x, x + 1, y, y + 1].map((line) => line / 2 ** level) as [
    number,
    number,
    number,
    number,
  ];
  return [
    leftOf(onFace(0, bottom), onFace(1, bottom)),
    leftOf(onFace(right, 0), onFace(right, 1)),
    leftOf(onFace(1, top), onFace(0, top)),
    leftOf(onFace(left, 1), onFace(left, 0)),
  ];
}

/** Keeps what lies to the left on the way from one point of the globe to another, as it is seen from outside. */
function leftOf(from: Direction, to: Direction): Cut {
  return { along: withLength(1, cross(from, to)), least: 0 };
}

/** The share of a radius by which a point may miss a cut, for what is lost in ordinary numbers. */
const HAIR = 1e-12;

/**
 * Whether any point of the globe is kept by a picture and a tile together. What they both keep has corners, and each of
 * these lies where two planes cross, so all such points are tried. Only a whole circle has no corner, such as all that an
 * eye close to the ground sees, where that lies inside one tile. So the middle of each circle is tried as well.
 */
function keepAny(cuts: readonly Cut[]): boolean {
  const corners = cuts.flatMap((cut, at) => cuts.slice(at + 1).flatMap((other) => crossings(cut, other)));
  const points = [...corners, ...cuts.map(({ along }) => along)];
  return points.some((point) => cuts.every(({ along, least }) => dot(point, along) >= least - HAIR));
}

/** The two points of the globe that lie on both of two planes, if there are any. */
function crossings(a: Cut, b: Cut): Direction[] {
  // The planes share a line. It runs this way, and this is the point of it that lies nearest to the middle.
  const way = cross(a.along, b.along);
  const [p, q] = [cross(b.along, way), cross(way, a.along)];
  const near = (axis: 0 | 1 | 2) => (p[axis] * a.least + q[axis] * b.least) / dot(way, way);
  const nearest: Direction = [near(0), near(1), near(2)];
  const rest = 1 - dot(nearest, nearest);
  // Planes that are parallel share no line, and one that passes the globe by shares no point with it.
  if (!(rest >= 0)) return [];
  const on = withLength(Math.sqrt(rest), way);
  return [
    [nearest[0] + on[0], nearest[1] + on[1], nearest[2] + on[2]],
    [nearest[0] - on[0], nearest[1] - on[1], nearest[2] - on[2]],
  ];
}

function dot(a: Direction, b: Direction): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Direction, b: Direction): Direction {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function opposite([x, y, z]: Direction): Direction {
  return [-x, -y, -z];
}

function withLength(length: number, way: Direction): Direction {
  const by = length / Math.hypot(...way);
  return [way[0] * by, way[1] * by, way[2] * by];
}
