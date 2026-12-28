import type { Pair } from '../contract/places.ts';
import type { Direction } from '../contract/tiles.ts';
import type { Sight } from './oracles/tiles.ts';

const DEGREE = Math.PI / 180;

/**
 * A globe seen from above a place, which lies in the middle of the picture. The picture reaches so many radii to each
 * side, and up and down. Its top is the north, and the eye leans so many degrees from straight above to the south.
 */
export function above([longitude, latitude]: Pair, across: number, high: number, lean = 0): Sight {
  const [cosine, sine] = [Math.cos(longitude * DEGREE), Math.sin(longitude * DEGREE)];
  const [level, rise] = [Math.cos(latitude * DEGREE), Math.sin(latitude * DEGREE)];
  const [straight, aside] = [Math.cos(lean * DEGREE), Math.sin(lean * DEGREE)];
  /** So much of the way north and so much of the way out, together. */
  const mixed = (north: number, out: number): Direction => {
    const outward = out * level - north * rise;
    return [outward * cosine, outward * sine, north * level + out * rise];
  };
  return {
    eye: [[-sine, cosine, 0], mixed(straight, aside), mixed(-aside, straight)],
    // The place lies a radius out from the middle of the globe. To a leaning eye it lies above that middle.
    edges: { left: -across, right: across, bottom: aside - high, top: aside + high },
  };
}
