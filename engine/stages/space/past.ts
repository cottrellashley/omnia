import type { Id } from '../../../contract/names.ts';
import type { Spot } from '../../plan/plan.ts';
import { roomFor } from './room.ts';

/*
 * Where the matter behind each pixel of the glow lay in the picture before. The glow is soft and changes slowly. So while
 * pictures follow each other, each works out one pixel of it in four, and takes the others from the picture before.
 */

/** From where a picture sees the thing that fills most of it with its glow. */
export interface Stand {
  readonly of: Id;
  /** Where the eye stands along the axes of that thing, in metres from its middle. */
  readonly eye: Spot;
  /** The three ways of the picture along the same axes. */
  readonly right: Spot;
  readonly up: Spot;
  readonly toward: Spot;
  /** How far out that comes from which most of its light does, in metres. */
  readonly radius: number;
  /** Whether that is a disc. */
  readonly isFlat: boolean;
  /** How far the lines of sight lean at the right edge and at the upper one, for each step away from the eye. */
  readonly leaned: readonly [aside: number, up: number];
  readonly pixels: readonly [across: number, down: number];
  /** How bright the picture draws the same light. */
  readonly bright: number;
}

/** What the shader needs to find a pixel in the picture before. */
export interface Past {
  readonly brighter: number;
  /** The least and the most of what `matter` may come to. */
  readonly near: readonly [least: number, most: number];
  /** The turn from the lines of sight of this picture to those of the one before, and how far the eye has moved. */
  readonly right: Row;
  readonly up: Row;
  readonly away: Row;
  /** One over the distance of the matter along a line of sight. */
  readonly matter: Spot;
}

/** Three numbers for a line of sight, and one for how near the matter on it lies. */
type Row = readonly [aside: number, up: number, away: number, near: number];

/** From inside a thing, most of its light comes from further away than this, in its radii. */
const CLOSEST = 0.3;
/** A picture that has moved further than this has too little in common with the one before, in halves of a picture. */
const TOO_FAR = 0.5;
/** Nor may the same light be drawn more than so many times brighter or fainter. */
const TOO_BRIGHT = 1.5;

/** The past of a picture, or nothing where it has none that is of use, such as after a jump. */
export function pastOf(now: Stand, before: Stand): Past | undefined {
  const brighter = now.bright / before.bright;
  if (now.of !== before.of || !(brighter < TOO_BRIGHT && brighter > 1 / TOO_BRIGHT)) return undefined;
  const { eye, right, up, toward, radius, isFlat } = now;
  const moved = eye.map((part, at) => (part - (before.eye[at] as number)) / radius) as unknown as Spot;
  const back = (way: Spot): Spot => [-way[0], -way[1], -way[2]];
  const row = (way: Spot): Row => [dot(right, way), dot(up, way), -dot(toward, way), dot(moved, way)];
  const out = Math.hypot(...eye) / radius;
  /** What lies in the plane of a disc is seen where a line of sight crosses that. Any other light has its middle for it. */
  const matter: Spot = isFlat
    ? ([-right[2], -up[2], toward[2]].map(
        (part) => (part * radius) / kept(eye[2], radius),
      ) as unknown as Spot)
    : [0, 0, radius / kept(dot(eye, toward), radius)];
  const past: Past = {
    brighter,
    near: [1 / (out + 1), 1 / Math.max(out - 1, CLOSEST)],
    right: row(before.right),
    up: row(before.up),
    away: row(back(before.toward)),
    matter,
  };
  const isFar = CORNERS.some(([aside, high]) => {
    const [x, y] = wasAt(past, now, before, [aside, high]) ?? [Number.POSITIVE_INFINITY, 0];
    return Math.hypot(x - aside, y - high) > TOO_FAR;
  });
  return isFar ? undefined : past;
}

const CORNERS = [
  [0, 0],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
] as const;

/**
 * Where the matter behind a place of this picture lay in the one before. Both go from -1 to 1, to the right and up. The
 * shader does the same for each pixel. There is no such place where it lay behind the eye.
 */
export function wasAt(
  past: Past,
  now: Pick<Stand, 'leaned'>,
  before: Pick<Stand, 'leaned'>,
  [aside, high]: readonly [number, number],
): readonly [number, number] | undefined {
  const way: Spot = [aside * now.leaned[0], high * now.leaned[1], 1];
  const near = Math.min(past.near[1], Math.max(past.near[0], dot(past.matter, way)));
  const [x, y, away] = [past.right, past.up, past.away].map((row) => {
    return row[0] * way[0] + row[1] * way[1] + row[2] + row[3] * near;
  }) as [number, number, number];
  return away > 0 ? [x / away / before.leaned[0], y / away / before.leaned[1]] : undefined;
}

/** So many bytes a shader is given. `parts.wgsl` says what stands where. */
export const PARTS_BYTES = 112;

/**
 * Which pixel of each square of four a picture works out. Every four pictures each of them has had its turn. The order is
 * another one each time, or a glow that moves along with it would never be worked out anew.
 */
const TURNS = [0, 3, 1, 2, 3, 1, 0, 2, 1, 2, 3, 0, 2, 0, 1, 3] as const;

/** What the shaders are told of the pixels that a picture works out. */
export class Parts {
  readonly #room = roomFor(PARTS_BYTES);
  #turn = 0;
  /** How many pixels the picture works out, across and down. The last of them may lie in it with a part. */
  size: readonly [number, number] = [1, 1];

  /** A glow of which every pixel is worked out. */
  whole([across, down]: Stand['pixels']): void {
    this.size = [across / 2, down / 2];
    this.#room.real.set([0, 0, 1, 1, ...this.size]);
  }

  /** A glow of which one pixel in four is worked out. */
  some(past: Past, now: Stand, before: Stand): void {
    this.#turn = (this.#turn + 1) % TURNS.length;
    const spot = TURNS[this.#turn] as number;
    const [across, down] = now.pixels.map((all) => Math.ceil(Math.max(1, Math.floor(all / 2)) / 2));
    this.size = [across as number, down as number];
    this.#room.real.set([
      spot % 2,
      Math.floor(spot / 2),
      2,
      past.brighter,
      ...this.size,
      ...before.pixels.map((all) => all / 2),
      ...before.leaned,
      ...past.near,
      ...past.right,
      ...past.up,
      ...past.away,
      ...past.matter,
    ]);
  }

  get written(): Uint8Array<ArrayBuffer> {
    return this.#room.bytes;
  }
}

/** Keeps a distance away from nothing, so that it can be divided by. */
function kept(distance: number, radius: number): number {
  const least = 1e-6 * radius;
  return Math.abs(distance) < least ? least : distance;
}

function dot(one: Spot, other: Spot): number {
  return one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
}
