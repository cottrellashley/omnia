import type { Spot } from '../../plan/plan.ts';
import { coreOf, skyOf } from '../../plan/space.ts';

/** The size of a picture in pixels. */
export interface Size {
  readonly across: number;
  readonly down: number;
}

/** How a point of light looks, and how light is counted. */
export interface Lens {
  /** Half the width and half the height of the picture, as shares of its short side. */
  readonly reach: readonly [across: number, down: number];
  /** How much wider the view gets for each step away from the eye. */
  readonly perspective: number;
  /** How far the core of a point reaches, in pixels. */
  readonly core: number;
  /** How bright a light of one watt is drawn that is one metre away. */
  readonly exposure: number;
  /** How bright an evenly lit sky is drawn that sends as much light as one such watt through a whole ball round the eye. */
  readonly sky: number;
}

export function lensOf({ across, down }: Size, perspective: number, exposure: number): Lens {
  const short = Math.min(across, down);
  return {
    reach: [across / short / 2, down / short / 2],
    perspective,
    core: coreOf(short),
    exposure,
    sky: exposure * skyOf(short, perspective),
  };
}

/**
 * The part of the picture that a ball may be seen in: its lower left and its upper right end, where the picture goes from
 * -1 to 1. Gives back nothing for a ball that cannot be seen at all.
 */
export function boxOf(
  [right, up, toward]: Spot,
  radius: number,
  { reach, perspective }: Lens,
): readonly [low: readonly [number, number], high: readonly [number, number]] | undefined {
  const away = 1 / perspective - toward;
  if (away + radius <= 0) return undefined;
  const [across, down] = [endsOf(right, away, radius), endsOf(up, away, radius)];
  const low = [across[0], down[0]].map((end, axis) =>
    Math.max(-1, end / (perspective * (reach[axis] as number))),
  );
  const high = [across[1], down[1]].map((end, axis) =>
    Math.min(1, end / (perspective * (reach[axis] as number))),
  );
  if ((low[0] as number) >= (high[0] as number) || (low[1] as number) >= (high[1] as number))
    return undefined;
  return [low as [number, number], high as [number, number]];
}

/** Between which slants a circle is seen that lies so far aside and so far away. */
function endsOf(aside: number, away: number, radius: number): readonly [number, number] {
  const far = Math.hypot(aside, away);
  if (far <= radius) return [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
  const [middle, half] = [Math.atan2(aside, away), Math.asin(radius / far)];
  const [low, high] = [middle - half, middle + half];
  return [
    low <= -Math.PI / 2 ? Number.NEGATIVE_INFINITY : Math.tan(Math.min(low, Math.PI / 2)),
    high >= Math.PI / 2 ? Number.POSITIVE_INFINITY : Math.tan(Math.max(high, -Math.PI / 2)),
  ];
}
