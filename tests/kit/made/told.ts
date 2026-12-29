import { STAY_BYTES, STEPS_A_METRE, STEPS_ACROSS } from '../../../contract/lives.ts';
import type { Offset } from '../../../contract/plane.ts';
import { shapeAt } from '../../../kit/templates/cover/packed.ts';
import type { StaysMade } from '../../../kit/templates/typical/page.ts';

/** One stay of a page, as `contract/lives.ts` says that its bytes tell it. */
export interface Told {
  /** Where it stands on its tile, from the left and from the bottom, from 0 to 1. */
  readonly place: Offset;
  /** How high the ground lies under it, in metres. */
  readonly height: number;
  readonly own: Uint8Array;
  /** Where its shape begins among those of the page. */
  readonly shape: number;
}

/** Reads every stay of a page whose stays have shapes of their own. */
export function toldBy({ header, stays: { table, shapes } }: StaysMade): readonly Told[] {
  const view = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const three = (at: number) => view.getUint32(at, true) % 2 ** 24;
  let next = 0;
  return Array.from({ length: header.entries }, (_, nth) => {
    const at = nth * STAY_BYTES;
    const shape = next;
    ({ next } = shapeAt(shapes, shape));
    return {
      place: [three(at + 4) / STEPS_ACROSS, three(at + 8) / STEPS_ACROSS],
      height: header.base + three(at + 24) / STEPS_A_METRE,
      own: table.slice(at + 27, at + STAY_BYTES),
      shape,
    };
  });
}
