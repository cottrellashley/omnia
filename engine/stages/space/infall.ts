import { seedIn, thrown } from '../../../contract/seeds.ts';
import type { Spot } from '../../plan/plan.ts';

/**
 * An illustrative accretion history in units of the instantaneous disc radius. Each of four groups
 * travels on its own inclined arc. Bound gas contracts, then stretches in both directions along the
 * orbit and joins the background. The seed and assembly clock alone determine this field.
 */
export interface Infall {
  readonly centre: Spot;
  readonly along: Spot;
  readonly core: number;
  readonly wide: number;
  readonly long: number;
  /** A fixed offset in the field of billows, even when another group comes or goes. */
  readonly pattern: number;
  /** Fractions of the source luminosity, including both ends of the stream. */
  readonly bound: number;
  readonly stripped: number;
}

export const GROUPS = 4;

function rise(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** Each group takes at most one quarter of the input light. The remainder stays diffuse. */
export function infallAt(seed: number, assembly: number): Infall[] {
  const groups: Infall[] = [];
  for (let index = 0; index < GROUPS; index++) {
    const key = seedIn(seed, index);
    // The leading pair overlaps early. Later groups have more time to arrive separately.
    const arrival = (index - 0.7 + 0.6 * thrown(key, 0)) / 6;
    const first = index === 0 ? 0 : index === 1 ? 0.45 * arrival : arrival;
    const last = index === GROUPS - 1 ? 1 : first + 0.38 + 0.21 * thrown(key, 1);
    const t = (assembly - first) / (last - first);
    if (t <= 0 || t >= 1) continue;
    const weight = ((0.53 + 0.27 * thrown(key, 2)) / GROUPS) * rise(t / 0.12) * rise((1 - t) / 0.32);
    // The earliest visible groups already have small leading and trailing streams.
    const tail = rise((t + 0.12) / 0.88);
    const fall = rise(t);
    const distance = (0.48 + 0.19 * thrown(key, 3)) * (1 - 0.84 * fall);
    const lean = (index % 2 === 0 ? 1 : -1) * (0.32 + 0.64 * thrown(key, 4)) * (1 - fall);
    const phase = 2 * Math.PI * (thrown(key, 5) + (0.38 + 0.39 * thrown(key, 6)) * t * (1 + t));
    const node = 2 * Math.PI * thrown(key, 7);
    const c = Math.cos(node);
    const s = Math.sin(node);
    const x = Math.cos(phase);
    const y = Math.sin(phase);
    // Tilt a circle about its line of nodes before turning that line in the plane.
    const onOrbit = (a: number, b: number): Spot => {
      const across = b * Math.cos(lean);
      return [c * a - s * across, s * a + c * across, b * Math.sin(lean)];
    };
    groups.push({
      centre: onOrbit(x * distance, y * distance),
      along: onOrbit(-y, x),
      core: 0.133 - 0.079 * rise(t / 0.29) + 0.042 * tail,
      wide: 0.052 + 0.058 * tail,
      long: 0.185 + 0.245 * tail,
      pattern: thrown(key, 8),
      bound: weight * (1 - tail),
      stripped: weight * tail,
    });
  }
  return groups;
}
