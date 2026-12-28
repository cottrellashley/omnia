import { type Direction, FACES, type Face, TILE_PIXELS, type Tile } from '../../../contract/tiles.ts';
import { type MiddleOn, type OnFace, onTiles } from '../../../engine/plan/near.ts';
import type { AxesSeen, Globe } from '../../../engine/plan/plan.ts';
import type { Chances } from '../../brain/views.ts';
import {
  divide,
  exactly,
  ONE,
  onCircle,
  type Precise,
  precise,
  root,
  toNumber,
} from '../../oracles/precise.ts';
import { type Axes, add, cross, dot, scaled, turned, type Vector } from '../../oracles/vectors.ts';

/*
 * A globe right in front of the eye, worked out with more than 80 digits. So it is right also where the ordinary numbers
 * of a plan come to their end.
 */

/** A place on a face, as shares of the angle across it. */
export type Place = readonly [right: Precise, up: Precise];

/** The way to a place of a face from the middle of the globe, along the axes of its tiles. */
export function wayTo(face: number, [right, up]: Place): Vector {
  const side = FACES[face] as Face;
  const ahead = add(scaled(exact(side.right), onCube(right)), scaled(exact(side.up), onCube(up)));
  return withLength(add(exact(side.middle), ahead));
}

/** From a share of the angle across a face to a distance on the side of the cube, which runs from -1 to 1. */
function onCube(share: Precise): Precise {
  const { sine, cosine } = onCircle({ over: share - ONE / 2n, under: 4n * ONE });
  return divide(sine, cosine);
}

export function toPrecise(number: number): Precise {
  return precise(exactly(number));
}

function exact([x, y, z]: Direction): Vector {
  return [toPrecise(x), toPrecise(y), toPrecise(z)];
}

function withLength(way: Vector): Vector {
  const length = root(dot(way, way));
  return [divide(way[0], length), divide(way[1], length), divide(way[2], length)];
}

/** How the eye stands to the ground in the middle of the picture. */
export const STANDS = ['straight over it', 'on the way to it', 'leaning'] as const;
export type Stand = (typeof STANDS)[number];

/** Where on its face the middle of the picture lies. By an edge or a corner it is less than a width from there. */
export const LIES = ['anywhere', 'by an edge', 'by a corner'] as const;

/** A globe as an eye close to it sees it. Lengths are in widths of the view. */
export interface Close {
  /** What a plan holds of it. */
  readonly axes: AxesSeen;
  readonly globe: Pick<Globe, 'at' | 'radius'>;
  /** The face that the middle of the picture lies on. */
  readonly face: number;
  /** Where the eye sees a place of a face. */
  seen(face: number, place: Place): OnFace;
  /** How far from a pixel it sees that, in widths. */
  miss(pixel: OnFace, face: number, place: Place): number;
}

/** A globe under an eye that stands over any place of a face. */
export function closeTo(lot: Chances, radius: number, stand: Stand, lies: (typeof LIES)[number]): Close {
  const face = lot.whole(0, FACES.length);
  const byEdge = () => lot.whole(0, 2) + lot.between(-1, 1) / radius / 2;
  const shares: OnFace = [
    lies === 'anywhere' ? lot.share() : byEdge(),
    lies === 'by a corner' ? byEdge() : lot.share(),
  ];
  const [right, up] = shares.map((share) => toPrecise(Math.min(1, Math.max(0, share))));
  const out = wayTo(face, [right as Precise, up as Precise]);
  return { face, ...seenBy(eyeOver(turnedOn(out, lot.share()), radius, stand, lot), out, radius) };
}

/** Right and up along the ground, and straight out of it. The picture is turned by so much of a whole turn. */
function turnedOn(out: Vector, by: number): Axes {
  const any = exact(Math.abs(toNumber(out[2])) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
  const right = turned(withLength(cross(any, out)), out, exactly(by));
  return [right, cross(out, right), out];
}

/** Right and up in the picture, and the way to the eye. */
function eyeOver(ground: Axes, radius: number, stand: Stand, lot: Chances): Axes {
  if (stand === 'straight over it') return ground;
  const tipped = (axis: Vector, by: number) => {
    return ground.map((way) => turned(way, axis, exactly(by))) as unknown as Axes;
  };
  if (stand === 'leaning') return tipped(ground[0], 1 / 8);
  // A click in a corner of a wide window. The way from there to the middle of the picture is still to go.
  const level = turned(ground[0], ground[2], exactly(lot.share()));
  return tipped(level, FURTHEST / radius / (2 * Math.PI));
}

/** How far a click can lie from the middle of the picture, in widths: in a corner of a wide screen. */
const FURTHEST = Math.hypot(7 / 6, 1 / 2);

function seenBy(eye: Axes, out: Vector, radius: number): Omit<Close, 'face'> {
  const [long, down] = [toPrecise(radius), scaled(out, -toPrecise(radius))];
  const at = eye.map((axis) => dot(down, axis)) as unknown as Vector;
  const [x, y, z] = [0, 1, 2].map((axis) => eye.map((way) => toNumber(way[axis] as Precise)));
  return {
    axes: [x, y, z] as unknown as AxesSeen,
    globe: { at: at.map(toNumber) as unknown as Globe['at'], radius },
    seen(face, place) {
      const way = scaled(wayTo(face, place), long);
      return [toNumber(dot(way, eye[0]) + at[0]), toNumber(dot(way, eye[1]) + at[1])];
    },
    miss([aside, over], face, place) {
      const [right, up] = this.seen(face, place);
      return Math.hypot(right - aside, up - over);
    },
  };
}

/** Whether the ground lies under a pixel. */
export function isUnder([x, y]: OnFace, { at, radius }: Close['globe']): boolean {
  return Math.hypot(x - at[0], y - at[1]) < radius;
}

/** A tile a few before the one on which the middle of the picture lies, as the first one that is shown of a face. */
export function firstOf(middle: MiddleOn, face: number, level: number): Tile {
  const { pixel } = onTiles(middle, { face, level, x: 0, y: 0 });
  const [x, y] = pixel.map((pixel) => {
    return Math.max(0, Math.min(2 ** level - 1, Math.floor(pixel / TILE_PIXELS)) - 3);
  });
  return { face, level, x: x as number, y: y as number };
}

/** A place that is told by whole pixels from the lower left of a face, and by a share of one more. */
export function placeOf(level: number, pixels: OnFace, share: OnFace): Place {
  const across = (way: 0 | 1) => {
    return (BigInt(pixels[way]) * ONE + toPrecise(share[way])) / BigInt(TILE_PIXELS * 2 ** level);
  };
  return [across(0), across(1)];
}
