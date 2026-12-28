import { type Direction, FACES, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { Sight } from './eye.ts';
import type { AxesSeen, Globe, Spot } from './plan.ts';

/*
 * Where the ground lies on the tiles of a globe, for an eye that is close to it.
 *
 * From far off, a shader finds a place on the tiles by the way to it from the middle of the globe. Close in, the picture
 * is a tiny part of the globe, and in the 32-bit numbers of the chip such ways no longer tell its pixels apart. So what is
 * large is worked out here, in 64 bits and once for each picture: where the middle of the picture lies on the globe, and
 * where on its tiles. A shader adds only the little way from there to its own point of the ground.
 * `kit/shaders/near.wgsl` does that.
 */

/** Two numbers on a face of a globe: to its right, and up. */
export type OnFace = readonly [right: number, up: number];

/**
 * How far from the middle of the picture the ground may lie, in radii of the globe. Up to here the shader's part holds:
 * seen along a side of a face, a point and the middle of the picture are no more than half a right angle apart.
 */
const FURTHEST = 0.5;

/**
 * Whether places on a globe are counted from the middle of the picture. If not, they are counted from the middle of the
 * globe.
 *
 * It asks how far off a point of its ground can lie that the picture shows. In a flat view, with the middle of the picture
 * on the ground, that is near enough for any window up to 21:9 and however the eye leans, once the radius is 10.2 widths.
 * Until about 230 widths, both ways are exact.
 */
export function isNear({ at, radius }: Pick<Globe, 'at' | 'radius'>, sight: Sight): boolean {
  return furthestSeen(at, radius, sight) <= FURTHEST * radius;
}

/** No point of a ball that a picture shows lies further than this from the middle of the picture, in widths. */
function furthestSeen([right, up, toward]: Spot, radius: number, { reach, perspective }: Sight): number {
  const aside = Math.hypot(right, up);
  if (perspective > 0) {
    // The eye sees nothing of a ball that lies further from it than its horizon.
    const eye = 1 / perspective;
    const away = Math.hypot(aside, eye - toward);
    return eye + Math.sqrt(Math.max(0, away * away - radius * radius));
  }
  const corner = Math.hypot(...reach);
  /** How far toward the eye the ground lies, so far to the side of the middle of the ball. */
  const deep = (aside: number) => toward + Math.sqrt(Math.max(0, radius * radius - aside * aside));
  const [nearest, furthest] = [deep(Math.max(0, aside - corner)), deep(aside + corner)];
  return Math.hypot(corner, Math.max(Math.abs(nearest), Math.abs(furthest)));
}

/** The middle of the picture as `MiddleOn` of the shader holds it. All who are cut along the same axes share one. */
export interface MiddleOn {
  /** The way to it from the middle of the globe, in radii, along the axes that the tiles are cut along. */
  readonly way: Spot;
  /**
   * How much further it goes along the first axis than along the second, along the second than along the third, and along
   * the third than along the first, whichever end of them it goes to. By this a shader tells the faces apart where they
   * meet. There two such ways are almost the same, so in 32 bits their difference would be lost.
   */
  readonly further: Spot;
}

/** The middle of the picture on a globe whose tiles are cut along these axes. */
export function middleOn(axes: AxesSeen, { at, radius }: Pick<Globe, 'at' | 'radius'>): MiddleOn {
  const along = (axis: Spot) => -dot(axis, at) / radius;
  const way: Spot = [along(axes[0]), along(axes[1]), along(axes[2])];
  const [x, y, z] = way.map(Math.abs) as unknown as Spot;
  return { way, further: [x - y, y - z, z - x] };
}

/** The same place on the tiles of one level, as `MiddleOnTiles` of the shader holds it. */
export interface MiddleOnTiles {
  /** The pixel that it lies in, counted from the lower left of the first tile. One that lies before that is less than 0. */
  readonly pixel: OnFace;
  /** Where in that pixel it lies, from its left and from its bottom: 0 or more, and less than 1. */
  readonly share: OnFace;
}

/**
 * Counts the middle of the picture in pixels of the tiles of a face, from the first of those that the picture shows. It
 * may lie beside the face, as if that went on.
 *
 * The whole pixels stand apart from the rest. So 32 bits hold the place to a tenth of a pixel of the picture, also where
 * one pixel of a tile is stretched over a million of them.
 */
export function onTiles({ way }: MiddleOn, { face, level, x, y }: Tile): MiddleOnTiles {
  const side = FACES[face];
  if (!side) throw new Error(`A globe has six faces, and none of them is number ${face}.`);
  const across = TILE_PIXELS * 2 ** level;
  const counted = (axis: Direction) => {
    return (0.5 + (2 / Math.PI) * Math.atan2(dot(axis, way), dot(side.middle, way))) * across;
  };
  const [right, up] = [counted(side.right), counted(side.up)];
  const [wholeRight, wholeUp] = [Math.floor(right), Math.floor(up)];
  return {
    pixel: [wholeRight - x * TILE_PIXELS, wholeUp - y * TILE_PIXELS],
    share: [right - wholeRight, up - wholeUp],
  };
}

function dot(a: Spot, b: Spot): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
