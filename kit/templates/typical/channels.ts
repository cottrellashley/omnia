import { GUTTER } from '../../../contract/grids.ts';
import { ACROSS_GROUND, LINE_STEPS_A_PIXEL } from '../../../contract/pictures.ts';
import { FAR } from './pixels.ts';

/**
 * The map carries distances to a river's axis, without a sign. As in from_line
 * in from-above.wgsl, find the valley in a cubic spline through the distances.
 * Both pictures then follow the same course, even on a very coarse source.
 *
 * There is no survey of width. Allow a narrow band either side, comparable
 * with the stroke of the aerial picture where buildings first rise. Keep it
 * smaller than a source pixel on a finer map. It never depends on the zoom.
 */
const BANK = 60;
const STEPS = 2 * LINE_STEPS_A_PIXEL;

export function bankOf(ground: Uint8Array, pixel: number) {
  const half = Math.min(BANK, pixel * 0.45);
  const across = new Float64Array(12);
  const down = new Float64Array(12);
  return (right: number, below: number): number => {
    const x = (right + GUTTER) / 2 - 0.5;
    const y = (below + GUTTER) / 2 - 0.5;
    const col = Math.floor(x);
    const row = Math.floor(y);
    const centre = 4 * (col + row * ACROSS_GROUND) + 2;
    const next = centre + 4 * ACROSS_GROUND;
    if (
      (ground[centre] as number) >= STEPS &&
      (ground[centre + 4] as number) >= STEPS &&
      (ground[next] as number) >= STEPS &&
      (ground[next + 4] as number) >= STEPS
    )
      return FAR;
    smoothAt(across, x - col);
    smoothAt(down, y - row);
    let height = 0,
      dx = 0,
      dy = 0,
      xx = 0,
      xy = 0,
      yy = 0;
    for (let j = 0; j < 4; j++) {
      let h = 0,
        d = 0,
        dd = 0;
      const start = centre + 4 * ((j - 1) * ACROSS_GROUND - 1);
      for (let i = 0; i < 4; i++) {
        const metres = (ground[start + 4 * i] as number) / STEPS;
        h += metres * (across[i] as number);
        d += metres * (across[4 + i] as number);
        dd += metres * (across[8 + i] as number);
      }
      const weight = down[j] as number,
        lean = down[4 + j] as number;
      height += h * weight;
      dx += d * weight;
      dy += h * lean;
      xx += dd * weight;
      xy += d * lean;
      yy += h * (down[8 + j] as number);
    }
    // The direction of greatest curvature goes across the river. A flat
    // patch with no identifiable axis cannot justify carving a channel.
    const diff = (xx - yy) / 2;
    const most = (xx + yy) / 2 + Math.sqrt(diff * diff + xy * xy);
    if (most < 0.1) return FAR;
    const [a, b] = xx > yy ? [most - yy, xy] : [xy, most - xx];
    const length = Math.sqrt(a * a + b * b);
    if (length < 1e-6) return FAR;
    const steps = Math.abs(dx * a + dy * b) / (length * most);
    const off = Math.min(height, steps / (1 + 0.4 * Math.min(steps, 1) ** 2));
    const along = Math.abs(dy * a - dx * b) / length;
    const end = Math.max(smoothly((along - 0.3) / 0.5), smoothly((height - off - 0.9) / 0.4));
    return 2 * pixel * Math.max(off, height * end) - half;
  };
}

function smoothly(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

/** Four weights for height followed by the first and second derivatives. */
function smoothAt(weights: Float64Array, t: number) {
  const s = 1 - t;
  weights[0] = (s * s * s) / 6;
  weights[1] = ((3 * t - 6) * t * t + 4) / 6;
  weights[2] = ((3 * s - 6) * s * s + 4) / 6;
  weights[3] = (t * t * t) / 6;
  weights[4] = (-s * s) / 2;
  weights[5] = ((3 * t - 4) * t) / 2;
  weights[6] = ((4 - 3 * s) * s) / 2;
  weights[7] = (t * t) / 2;
  weights[8] = s;
  weights[9] = 3 * t - 2;
  weights[10] = 3 * s - 2;
  weights[11] = t;
}
