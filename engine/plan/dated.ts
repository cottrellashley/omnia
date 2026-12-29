import type { GroundAtDate } from './plan.ts';

/** What the date does to the ground of a picture, in the order in which `Dated` of the kit has it. */
export function numbersOfDate(dated: GroundAtDate | undefined): readonly number[] {
  if (!dated) return [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const { lamp, lit, season, evened, ice, sea } = dated;
  return [...lamp, lit, ...season, evened, ice, sea];
}
