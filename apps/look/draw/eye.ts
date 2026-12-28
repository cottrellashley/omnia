import { cross, dot, type Place, times, way } from './places.ts';
import { levelAt } from './strokes.ts';

/** The size of a picture in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** What is seen in one picture, and by which light. */
export interface Eye {
  readonly middle: Place;
  /** The length of the short side of the picture, in metres. */
  readonly width: number;
  /** Which way the picture looks: to the right, up and toward the eye. */
  readonly right: Place;
  readonly up: Place;
  readonly date: number;
  readonly beat: number;
  readonly lamp: Lamp;
  /** How long a birth takes to be seen, and an end as well, in years. */
  readonly birth: number;
  readonly opened: number;
  /** Tiles that came late, if there are any. */
  readonly late?: Late;
  /** The radius of the ball that the strokes lie on, in metres. Without one they lie on the ground. */
  readonly ball?: number;
  /** How far the picture reaches along the line of sight on each side of its middle, in metres. */
  readonly reach: number;
  /** The highest that a thing stands over the middle, and how far below it the ground may lie, in metres. */
  readonly heights: readonly [number, number];
}

export interface Lamp {
  /** The way to the lamp. */
  readonly way: Place;
  /** How much of the light comes straight from it, from 0 to 1. */
  readonly sharp: number;
  readonly tint: Place;
  /** How bright the sheet is, from 0 at night to 1 by day. */
  readonly day: number;
}

/** Tiles that came late. What was there before they stopped coming stays, and the rest grows once they are there. */
export interface Late {
  /** It is the tiles of this level and of all finer ones. */
  readonly from: number;
  /** The level of the picture in which they stopped coming. */
  readonly held: number;
  /** How far the strokes in them have grown since they came, from 0 to 1. */
  readonly came: number;
}

export const BYTES_OF_EYE = 208;
/** Where the way to the picture of the lamp starts among the numbers of the eye. */
export const TO_LAMP = 36;

/** The fixed tilt: the eye looks north, and down at half of a right angle. */
export const TILTED: Pick<Eye, 'right' | 'up'> = {
  right: [1, 0, 0],
  up: [0, Math.SQRT1_2, Math.SQRT1_2],
};

/** How far what begins at a level has grown in a picture, from 0 to 1. The shader `eye.wgsl` counts in the same way. */
export function grownAt(level: number, { width, late }: Pick<Eye, 'width' | 'late'>): number {
  const by = (ofPicture: number) => Math.max(0, Math.min(1, (ofPicture - level) / 0.8));
  const now = by(levelAt(width));
  if (late === undefined || level < late.from) return now;
  return Math.max(by(late.held), Math.min(now, late.came));
}

/** A level that no picture ever comes to. */
const NEVER = 99;

/** The numbers that every shader is given, for a screen and an inner picture of some size. */
export function numbersOf(eye: Eye, screen: Size, inner: Size, shade: number): Float32Array<ArrayBuffer> {
  const { middle, right, up, lamp, width, late } = eye;
  const toward = cross(right, up);
  const aMetre = Math.min(screen.width, screen.height) / width;
  return new Float32Array([
    ...[...right, aMetre],
    ...[...up, eye.reach],
    ...[...toward, eye.date],
    ...[...middle, eye.beat],
    ...[screen.width / 2, screen.height / 2, inner.width / 2, inner.height / 2],
    ...[...way(lamp.way), lamp.sharp],
    ...[...lamp.tint, lamp.day],
    ...[eye.birth, eye.opened, Math.min(screen.width, screen.height) / 1600, eye.ball ?? 0],
    ...[levelAt(width), late?.from ?? NEVER, late?.held ?? 0, late?.came ?? 1],
    ...lampSees(eye, screen, shade),
  ]);
}

/** The part of the ground and of the air over it that the picture shows, as the corners of a slanted box. */
function boxOf({ middle, width, heights, right, up }: Eye, screen: Size): Place[] {
  const reach = (width / 2) * (Math.max(screen.width, screen.height) / Math.min(screen.width, screen.height));
  const corners: Place[] = [];
  for (const across of [-reach, reach]) {
    for (const along of [-width / 2, width / 2]) {
      for (const height of heights) {
        // On the ground a step up the picture is a longer step away from the eye.
        const away = (along - (height - middle[2]) * up[2]) / (up[1] || 1);
        corners.push([middle[0] + across * right[0], middle[1] + away, height]);
      }
    }
  }
  return corners;
}

/** How a place gets onto the picture that the lamp sees, column by column. */
function lampSees(eye: Eye, screen: Size, shade: number): number[] {
  const toLamp = way(eye.lamp.way);
  const right = way(cross([0, 1, 0.001], toLamp));
  const up = cross(toLamp, right);
  const corners = boxOf(eye, screen);
  const range = (axis: Place) => {
    const along = corners.map((corner) => dot(corner, axis));
    return [Math.min(...along), Math.max(...along)] as const;
  };
  // The size goes by steps, and the place by whole pixels, so that the edge of a shadow does not crawl.
  const fitted = (axis: Place) => {
    const [least, most] = range(axis);
    const size = 1.09 ** Math.ceil(Math.log((most - least) * 1.02) / Math.log(1.09));
    const pixel = size / shade;
    const middle = Math.round((least + most) / 2 / pixel) * pixel;
    return { middle, scale: 2 / size };
  };
  const [x, y] = [fitted(right), fitted(up)];
  const [far, near] = range(toLamp);
  const depth = near - far + 400;
  const [a, b] = [times(right, x.scale), times(up, y.scale)];
  const c = times(toLamp, -1 / depth);
  return [
    ...[a[0], b[0], c[0], 0],
    ...[a[1], b[1], c[1], 0],
    ...[a[2], b[2], c[2], 0],
    ...[-x.middle * x.scale, -y.middle * y.scale, (near + 200) / depth, 1],
  ];
}
