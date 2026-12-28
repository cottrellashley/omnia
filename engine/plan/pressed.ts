import type { Ball, Spot } from './plan.ts';

/**
 * How flat a ball is, as `kit/shaders/pressed.wgsl` reads it: the way to its north pole, as long as the root of what the
 * square of a length along the poles gains in the room where the ball is round. For a round ball it is 0.
 */
export function pressedOf({ flat = 0, axes }: Pick<Ball, 'flat' | 'axes'>): Spot {
  const long = Math.sqrt((1 - flat) ** -2 - 1);
  const [right, up, toward] = axes[2];
  return [long * right, long * up, long * toward];
}
