import { depthOf, type Sight } from '../../plan/eye.ts';
import type { PointSeen } from '../../plan/plan.ts';
import { NO_LAMP, ROOM } from '../../plan/space.ts';
import { colourOfHeat } from './colours.ts';
import { discPacked, untinted } from './discs.ts';
import { lightPacked, POINT_BYTES } from './points.ts';
import { roomFor } from './room.ts';

/** The bodies of a picture as points of light among the stars, and the galaxies that are too small to show a star. */
export class Bodies {
  readonly #room = roomFor(ROOM.bodies * POINT_BYTES);
  count = 0;

  /** Writes them in the place of the last ones. `width` is that of the view in metres. */
  take(points: readonly PointSeen[], width: number, sight: Sight, exposure: number): void {
    const { reach, perspective } = sight;
    this.count = Math.min(ROOM.bodies, points.length);
    for (const [one, { at, radius, watts, kelvin, isLamp, strength, disc }] of points
      .slice(0, this.count)
      .entries()) {
      const [right, up, toward] = at;
      const away = 1 - perspective * toward;
      const far = Math.hypot(right, up, 1 / perspective - toward) * width;
      const light = (exposure * watts) / (4 * Math.PI * far * far);
      const shown = strength * (disc?.lit ?? 1) * (isLamp ? light : Math.min(light, NO_LAMP));
      const start = (one * POINT_BYTES) / 4;
      this.#room.real.set([right / away / reach[0], up / away / reach[1]], start);
      // It counts from a little before its ball, which never hides it.
      this.#room.real[start + 2] = depthOf(toward + 1.05 * radius, sight);
      const heated = colourOfHeat(kelvin);
      const colour = disc ? untinted(heated, disc) : heated;
      this.#room.whole[start + 3] = lightPacked(colour.map((part) => part * shown));
      this.#room.real[start + 4] = radius / away;
      this.#room.whole.set(disc ? discPacked(disc) : NO_DISC, start + 5);
    }
  }

  get written(): Uint8Array<ArrayBuffer> {
    return this.#room.bytes.subarray(0, this.count * POINT_BYTES);
  }
}

const NO_DISC = [0, 0];
