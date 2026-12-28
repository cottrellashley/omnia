import type { Strewn } from '../../plan/plan.ts';
import { FAINTEST, GLARE, ROOM } from '../../plan/space.ts';
import { LAYING_BYTES, type Laying, laying } from './laying.ts';
import { lensOf, type Size } from './lens.ts';
import { MATTER_BYTES, mattersOf } from './matters.ts';
import { roomFor } from './room.ts';

/** What the stage draws of a plan. */
export interface SpaceSeen {
  /** The width of the view in metres. */
  readonly width: number;
  readonly perspective: number;
  /** How bright a light of one watt is drawn that is one metre away. */
  readonly exposure: number;
  /** The farthest first. */
  readonly strewn: readonly Strewn[];
}

/** So many bytes the buffers take. */
export const BYTES = {
  picture: 16,
  lens: 16,
  sight: 32,
  swarms: ROOM.swarms * LAYING_BYTES.swarm,
  bands: ROOM.bands * LAYING_BYTES.band,
  cells: ROOM.cells * LAYING_BYTES.cell,
  eighths: ROOM.eighths * LAYING_BYTES.eighth,
  things: ROOM.things * MATTER_BYTES.thing,
  matters: ROOM.matters * MATTER_BYTES.matter,
} as const;

/** The numbers of one picture, for each buffer by its name. */
export interface Written extends Laying {
  readonly picture: Float32Array<ArrayBuffer>;
  readonly lens: Float32Array<ArrayBuffer>;
  readonly sight: Uint8Array<ArrayBuffer>;
  readonly things: Uint8Array<ArrayBuffer>;
  readonly matters: Uint8Array<ArrayBuffer>;
}

export function written(seen: SpaceSeen, size: Size): { readonly buffers: Written; readonly things: number } {
  const lens = lensOf(size, seen.perspective, seen.exposure);
  const { count, things, matters } = mattersOf(seen.strewn, seen.width, lens);
  const sight = roomFor(BYTES.sight);
  // The glow has half as many pixels each way.
  const pixel = (2 * seen.perspective) / Math.min(size.across, size.down);
  sight.real.set([...lens.reach, seen.perspective, pixel, FAINTEST]);
  return {
    things: count,
    buffers: {
      ...laying(seen.strewn, seen.width, lens),
      picture: new Float32Array([...lens.reach, seen.perspective, FAINTEST]),
      lens: new Float32Array([size.across / 2, size.down / 2, lens.core, GLARE.bright]),
      sight: sight.bytes,
      things,
      matters,
    },
  };
}
