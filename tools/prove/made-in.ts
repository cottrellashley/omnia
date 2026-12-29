import { isMade, madeFrom } from '../../contract/made.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Plan } from '../../engine/plan/plan.ts';

/** In how many pages of a picture something covers the ground that the engine makes, and in how many something stands there. */
export interface MadeIn {
  readonly covers: number;
  readonly crowds: number;
}

/**
 * What a picture shows of the ground that the engine makes itself, or nothing where it has none. Where nothing covers such
 * a ground, the blurred picture of the globe shows, however near the eye is.
 */
export function madeIn({ stays }: Plan, known: Known): MadeIn | undefined {
  const all = { covers: 0, crowds: 0 };
  const made = stays.flatMap(({ pages }) => pages).filter(({ page }) => isMade(page));
  for (const { page } of made) {
    const { holds } = madeFrom(page);
    if (holds !== 'covers' && holds !== 'crowds') continue;
    if (known.stays(page)?.header.entries) all[holds] += 1;
  }
  return made.length > 0 ? all : undefined;
}

export function inWords({ covers, crowds }: MadeIn): string {
  if (covers === 0) return 'NOTHING COVERS THE GROUND HERE. The blurred picture of the globe shows instead.';
  return `The engine made this ground: ${covers} pages of what covers it, and ${crowds} of what stands on it.`;
}
