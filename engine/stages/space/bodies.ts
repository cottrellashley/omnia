import { depthOf, type Sight } from '../../plan/eye.ts';
import type { PointSeen } from '../../plan/plan.ts';
import { ROOM } from '../../plan/space.ts';
import { colourOfHeat } from './colours.ts';
import { lightPacked, POINT_BYTES } from './points.ts';
import { roomFor } from './room.ts';

/**
 * However near a body is that only throws light back, its point is no brighter than this. By then its ball has a size, and
 * shows it as an eye would that has got used to its light.
 */
const NO_LAMP = 4;

/** The bodies of a picture as points of light among the stars. */
export class Bodies {
  readonly #room = roomFor(ROOM.bodies * POINT_BYTES);
  count = 0;

  /** Writes them in the place of the last ones. `width` is that of the view in metres. */
  take(points: readonly PointSeen[], width: number, sight: Sight, exposure: number): void {
    const { reach, perspective } = sight;
    this.count = Math.min(ROOM.bodies, points.length);
    for (const [one, { at, radius, watts, kelvin, isLamp, strength }] of points
      .slice(0, this.count)
      .entries()) {
      const [right, up, toward] = at;
      const away = 1 - perspective * toward;
      const far = Math.hypot(right, up, 1 / perspective - toward) * width;
      const light = (exposure * watts) / (4 * Math.PI * far * far);
      const shown = strength * (isLamp ? light : Math.min(light, NO_LAMP));
      const start = (one * POINT_BYTES) / 4;
      this.#room.real.set([right / away / reach[0], up / away / reach[1]], start);
      // It counts from a little before its ball, which never hides it.
      this.#room.real[start + 2] = depthOf(toward + 1.05 * radius, sight);
      this.#room.whole[start + 3] = lightPacked(colourOfHeat(kelvin).map((part) => part * shown));
      this.#room.real[start + 4] = radius / away;
    }
  }

  get written(): Uint8Array<ArrayBuffer> {
    return this.#room.bytes.subarray(0, this.count * POINT_BYTES);
  }
}
