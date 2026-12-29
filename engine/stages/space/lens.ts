import type { Sight } from '../../plan/eye.ts';
import { coreOf, finerOf, skyOf } from '../../plan/space.ts';

/** How light is counted in a picture. */
export interface Lens {
  /** How many widths more the picture takes in for each width that one goes further off. */
  readonly perspective: number;
  /** How far the core of a point reaches, in pixels, and how many times the short side of the picture holds that. */
  readonly core: number;
  readonly reaches: number;
  /** How many times narrower that core is drawn. */
  readonly finer: number;
  /** How bright a light of one watt is drawn that is one metre away. */
  readonly exposure: number;
  /** How bright an evenly lit sky is drawn that sends as much light as one such watt through a whole ball round the eye. */
  readonly sky: number;
}

export function lensOf({ pixels, perspective }: Sight, exposure: number): Lens {
  const short = Math.min(...pixels);
  const core = coreOf(short);
  const sky = exposure * skyOf(short, perspective);
  return { perspective, core, reaches: short / core, finer: finerOf(short), exposure, sky };
}
