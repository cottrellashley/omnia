import { type Id, id } from './names.ts';
import { oneOf, type Reader, record } from './reading.ts';
import type { Terms } from './release.ts';
import { type Reach, reach } from './shapes.ts';
import { type Life, life } from './time/life.ts';

/** A change that one recipe makes to a thing that another recipe describes. */
export interface Effect {
  /**
   * A bed carved, the ground flattened, the ground covered, a look veiled, a gap opened, or a crater made. How deep and
   * how steep each one goes is settled with the kind that draws it.
   */
  readonly effect: 'carve' | 'flatten' | 'cover' | 'veil' | 'gap' | 'crater';
  /** The thing that is changed. */
  readonly on: Id;
  readonly life: Life;
  /** Nothing outside this is changed, so the cook makes nothing outside it again. */
  readonly within: Reach;
}

export function effect(terms: Terms): Reader<Effect> {
  return record<Effect>({
    effect: oneOf('carve', 'flatten', 'cover', 'veil', 'gap', 'crater'),
    on: id,
    life: life(terms),
    within: reach,
  });
}
