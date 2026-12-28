import type { Plan, ThingSeen } from './plan.ts';

/**
 * How much of the ground of a ball may be drawn. While the pages are on their way that say what lies on it, or what lights
 * it, a picture of it would be a false one: bare ground where there is land, or night where there is day.
 */
export type Told = 'all' | 'what its tiles tell' | 'nothing';

export function toldOf(plan: Plan, { thing, ball, drawn }: ThingSeen): Told {
  if (!ball) return 'all';
  if (!ball.light && isLightOnItsWay(plan)) return 'nothing';
  if (ball.areLooksHeld) return 'all';
  // Until the crossing to its tiles is over, a part of what shows comes from the coarse looks.
  const globe = drawn === 'globe' ? plan.globes.find(({ of }) => of === thing) : undefined;
  return globe && globe.gone >= 1 ? 'what its tiles tell' : 'nothing';
}

/**
 * Whether no lamp is known, and a page that is on its way may still tell of one. Tiles and what stands on the ground tell
 * of none. So where only those are missing and nothing shines, it is night.
 */
function isLightOnItsWay({ lamps, needs }: Plan): boolean {
  if (lamps.length > 0) return false;
  return needs.some((need) => {
    if ('directory' in need) return need.directory.holds === 'root' || need.directory.holds === 'thing';
    return 'outsides' in need;
  });
}
