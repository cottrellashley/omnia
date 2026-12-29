import { liesBy } from '../../contract/ground-by-date.ts';
import type { AxesSeen, GroundAtDate, Plan, SnowSeen, Spot } from './plan.ts';

/*
 * The winter on the ground of a picture, seen from close by. The globe over that ground is white by a rule of the contract,
 * and the ground goes by the same one. A shader works out how white each place is. Here stands whether it has to ask at all.
 */

export interface WinterSeen {
  /** The ball that the ground lies on: its place among the things of the plan, and how it lies there. */
  readonly which: number;
  readonly at: Spot;
  readonly axes: AxesSeen;
  readonly snow: SnowSeen;
  readonly dated: GroundAtDate;
}

/** How much of the land in a picture lies under snow, or how much of its water under ice. */
export type HowWhite = 'none' | 'some' | 'all';

/** The winter in a picture, or nothing where neither land nor water can be white. */
export function winterOf({
  lands,
  globes,
  things,
}: Pick<Plan, 'lands' | 'globes' | 'things'>): WinterSeen | undefined {
  const { on, snow } = lands.find(({ snow }) => snow !== undefined) ?? {};
  const which = things.findIndex(({ thing, ball }) => thing === on && ball !== undefined);
  const { at, ball } = things[which] ?? {};
  const dated = globes.find(({ of }) => of === on)?.dated;
  if (!snow || !at || !ball || !dated) return undefined;
  const winter = { which, at, axes: ball.axes, snow, dated };
  const isAnyWhite = (['snow', 'ice'] as const).some((what) => howWhite(what, winter) !== 'none');
  return isAnyWhite ? winter : undefined;
}

export function howWhite(
  what: 'snow' | 'ice',
  { at, axes, snow, dated }: Omit<WinterSeen, 'which'>,
): HowWhite {
  // Where years pass too fast to be followed, a place is as white as the share of a year in which it is.
  if (dated.evened > 0) return 'some';
  const by = (number: number) => liesBy(what, number, northOf(at, axes), dated);
  if (by(Math.min(...snow.numbers)) > AT_EDGE) return 'all';
  return by(Math.max(...snow.numbers)) > -AT_EDGE ? 'some' : 'none';
}

/** The sine of the latitude in the middle of a picture. */
function northOf(middle: Spot, [, , north]: AxesSeen): number {
  const along = middle[0] * north[0] + middle[1] * north[1] + middle[2] * north[2];
  return -along / Math.hypot(...middle);
}

/** Nothing further from its edge than this is broken up by it, as `by-date.wgsl` of the kit has it for snow and for ice. */
const AT_EDGE = 0.025 + 1.3 * 0.1;
