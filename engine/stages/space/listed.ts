import { NUMBERS_A_LIGHT } from '../../../contract/catalogues.ts';
import type { PageName } from '../../../contract/pages.ts';
import { ROOM } from '../../plan/space.ts';
import { colourOfHeat } from './colours.ts';
import { lightPacked } from './points.ts';
import { roomFor } from './room.ts';

/** Whoever holds the pages of catalogues. The chip has room for one, so its lights go there with the first picture of it. */
export interface CataloguesHeld {
  /** The lights of a page: eight numbers for each, in the order of `contract/catalogues.ts`. */
  catalogue(page: PageName): Float32Array<ArrayBuffer> | undefined;
}

/** So many bytes a light takes on the chip. `members.wgsl` says what stands where. */
const BYTES = 32;

/** The lights of a catalogue as the chip is given them. */
export class Listed {
  readonly #room = roomFor(ROOM.listed * BYTES);
  /** The page that they are from. */
  #page: PageName | undefined;

  readonly bytes = this.#room.bytes.byteLength;

  /** Makes the rows of another page, or says that the chip has them already. */
  take(page: PageName, lights: Float32Array): Uint8Array<ArrayBuffer> | undefined {
    if (page === this.#page) return undefined;
    this.#page = page;
    const { bytes, real, whole } = this.#room;
    const count = Math.min(ROOM.listed, lights.length / NUMBERS_A_LIGHT);
    for (let one = 0; one < count; one += 1) {
      const [from, row] = [one * NUMBERS_A_LIGHT, (one * BYTES) / 4];
      // Its place, then what it gives, and then its way.
      for (let side = 0; side < 3; side += 1) {
        real[row + side] = lights[from + side] as number;
        real[row + 4 + side] = lights[from + 3 + side] as number;
      }
      real[row + 3] = lights[from + 6] as number;
      whole[row + 7] = lightPacked(colourOfHeat(lights[from + 7] as number));
    }
    return bytes.subarray(0, count * BYTES);
  }
}
