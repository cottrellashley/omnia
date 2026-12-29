import { COLDER, SEASON, snowOf } from '../../contract/ground-by-date.ts';
import { FACES } from '../../contract/tiles.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { numbersOfDate } from '../plan/dated.ts';
import { seenBy } from '../plan/lives.ts';
import type { AxesSeen, GroundAtDate, Plan, SnowSeen, Spot } from '../plan/plan.ts';
import { Rows } from '../plan/rows.ts';

/*
 * The winter on a ground close by. Whoever draws what covers the ground, or lights what stands on it, asks here how much snow
 * and ice lies at a place. The answer is that of the globe over it, because both follow the same numbers and the same rule.
 */

/** The words of 4 bytes in `Winter` of the kit. */
const WORDS = 72;

export interface WinterOnChip {
  readonly numbers: GPUBufferBinding;
  /** Takes the winter of a plan in the place of that of the last one. */
  take(plan: Plan): void;
}

export function holdWinter(chip: Chip): WinterOnChip {
  const usage = GPUBufferUsage.UNIFORM;
  const pool = makeBufferPool(chip, 'winter on the ground', { slots: 1, bytes: 4 * WORDS, usage });
  return {
    numbers: pool.at(0),
    take: (plan) => pool.write(0, winterIn(plan)),
  };
}

/** The numbers of the winter in a picture, as `Winter` of the kit holds them. All of them are 0 where nothing can be white. */
export function winterIn({
  lands,
  globes,
  things,
}: Pick<Plan, 'lands' | 'globes' | 'things'>): Uint32Array<ArrayBuffer> {
  const rows = new Rows(1, WORDS);
  const row = rows.add() as number;
  const { on, snow } = lands.find(({ snow }) => snow !== undefined) ?? {};
  const which = things.findIndex(({ thing, ball }) => thing === on && ball !== undefined);
  const seen = things[which];
  const dated = globes.find(({ of }) => of === on)?.dated;
  const face = FACES[snow?.face ?? 0];
  if (!snow || !seen?.ball || !dated || !face) return rows.written;
  const { axes } = seen.ball;
  if (!mayBeWhite(snow, dated, northOf(seen.at, axes))) return rows.written;
  rows.axes(row, axes);
  rows.axes(row + 12, [seenBy(axes, face.right), seenBy(axes, face.up), seenBy(axes, face.middle)]);
  rows.broken(row + 24, ...seen.at);
  rows.whole(row + 27, which + 1);
  rows.broken(row + 28, ...numbersOfDate(dated));
  rows.broken(row + 40, ...snow.first, snow.squares);
  rows.broken(row + 44, ...snow.numbers.map((number) => number / 255));
  return rows.written;
}

/** The sine of the latitude in the middle of a picture. */
function northOf(middle: Spot, [, , north]: AxesSeen): number {
  const far = Math.hypot(...middle);
  return -(middle[0] * north[0] + middle[1] * north[1] + middle[2] * north[2]) / far;
}

/** Nothing begins to be white sooner than so far from its edge, as `by-date.wgsl` has it with the most that breaks it up. */
const SOONEST = 0.025 + 1.3 * 0.1;

/** Whether any snow or ice can lie in a picture. In summer nobody works out how much. */
function mayBeWhite({ numbers }: SnowSeen, { season, evened, ice }: GroundAtDate, north: number): boolean {
  if (evened > 0) return true;
  const most = snowOf(Math.max(...numbers));
  const side = Math.min(1, Math.max(-1, 12 * north));
  return (['snow', 'ice'] as const).some((what) => {
    const lag = 2 * Math.PI * SEASON[what];
    const stood = side * (season[0] * Math.cos(lag) + season[1] * Math.sin(lag));
    return most + COLDER[what] * ice - stood > -SOONEST;
  });
}
