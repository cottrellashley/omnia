import type { Pair } from '../contract/places.ts';
import type { Direction } from '../contract/tiles.ts';
import type { Sight } from './oracles/tiles.ts';

const DEGREE = Math.PI / 180;

/**
 * A globe seen from above a place, which lies in the middle of the picture. The picture reaches so many radii to each
 * side, and up and down. Its top is so many degrees from the north through east, and the eye leans so many degrees from
 * straight above away from there. In perspective it stands so many radii from the place. Without that the picture is flat.
 */
export function above(
  [longitude, latitude]: Pair,
  across: number,
  high: number,
  lean = 0,
  top = 0,
  eyeAt?: number,
): Sight {
  const [cosine, sine] = [Math.cos(longitude * DEGREE), Math.sin(longitude * DEGREE)];
  const [level, rise] = [Math.cos(latitude * DEGREE), Math.sin(latitude * DEGREE)];
  const [straight, aside] = [Math.cos(lean * DEGREE), Math.sin(lean * DEGREE)];
  const [toNorth, toEast] = [Math.cos(top * DEGREE), Math.sin(top * DEGREE)];
  /** So much of the way east, of the way north and of the way out, together. */
  const mixed = (east: number, north: number, out: number): Direction => {
    const outward = out * level - north * rise;
    return [outward * cosine - east * sine, outward * sine + east * cosine, north * level + out * rise];
  };
  return {
    eye: [
      mixed(toNorth, -toEast, 0),
      mixed(toEast * straight, toNorth * straight, aside),
      mixed(-toEast * aside, -toNorth * aside, straight),
    ],
    // The place lies a radius out from the middle of the globe. To a leaning eye it lies above that middle.
    edges: { left: -across, right: across, bottom: aside - high, top: aside + high },
    ...(eyeAt !== undefined && { from: { stands: [0, aside, straight + eyeAt], edgesAt: straight } }),
  };
}
