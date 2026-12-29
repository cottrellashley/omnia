import type { Offset } from '../../contract/plane.ts';
import type { ThrownLight } from '../../kit/looks/crowds.ts';

/*
 * How much light the lamps of a street and those of the cars throw on flat ground by night, found by asking every one of
 * them in turn. The numbers are those of docs/look.md.
 */

/** One who may throw light. Places and ways are told to the right and up on a map, in metres. */
export interface Thrower {
  readonly at: Offset;
  /** The way that it faces. Its length says how far it has come out: 1 is all. */
  readonly ahead: Offset;
  /** In metres a second. Whoever has parked has its lamps off. */
  readonly speed: number;
  readonly light?: ThrownLight | undefined;
}

/** How much light falls on a place, from 0 to 1. */
export function lamplightAt([x, y]: Offset, throwers: readonly Thrower[]): number {
  const sum = throwers.reduce((sum, { at, ahead, speed, light }) => {
    if (!light) return sum;
    const much = Math.hypot(...ahead);
    const [east, north] = [ahead[0] / much, ahead[1] / much];
    // The lamp itself is a part of its owner, so it comes nearer to the middle of that while that is still small.
    const [right, before, high] = light.lamp;
    const toRight = (x - at[0]) * north - (y - at[1]) * east - much * right;
    const toFront = (x - at[0]) * east + (y - at[1]) * north - much * before;
    if (light.beam === undefined) return sum + much * under(high, toRight, toFront);
    return speed > 0 ? sum + much * inBeam(light.beam, toRight, toFront) : sum;
  }, 0);
  return Math.min(1, sum);
}

/** Under a street lamp it is as bright as 0.85, and that falls as the light of any lamp does on flat ground. */
function under(high: number, across: number, along: number): number {
  const over = (far: number) => (1 / Math.sqrt(1 + far * far)) ** 3;
  // Three times as far off as the lamp is high nothing is left. Along the street it reaches 1.25 times as far.
  const far = Math.hypot(across / high, along / (1.25 * high));
  return 0.85 * Math.max(0, (over(far) - over(3)) / (1 - over(3)));
}

/** A beam is 0.6 bright in its middle, and spreads as it goes. */
function inBeam(reach: number, aside: number, ahead: number): number {
  if (ahead <= 0 || ahead >= reach) return 0;
  const wide = 0.85 + 0.17 * ahead;
  if (Math.abs(aside) > 2.2 * wide) return 0;
  return 0.6 * Math.exp(-((aside / wide) ** 2)) * soft(ahead / 3.5) * soft((reach - ahead) / (0.75 * reach));
}

/** From 0 to 1, and level at both ends. */
function soft(share: number): number {
  const within = Math.min(1, Math.max(0, share));
  return within * within * (3 - 2 * within);
}
