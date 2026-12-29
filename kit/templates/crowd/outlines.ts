import type { Outline } from '../../looks/plants.ts';

/*
 * The outlines of leaves, as `outline_of` in `kit/shaders/outlines.wgsl` has them. Each lies in a square: a leaf goes from
 * -1 at its stalk to 1 at its tip, and from -1 to 1 across.
 */

/** How far inside its outline a place lies, in shares of the square. Outside it is less than 0. */
export function insideOf(outline: Outline, [x, y]: readonly [number, number]): number {
  const [along, across] = [0.5 + 0.5 * x, Math.abs(y)];
  switch (outline) {
    case 'a twig of needles': {
      // Needles on both sides, which lean ahead. They are shorter at both ends of the twig.
      const reach = Math.min(1, 0.3 + 3.2 * (1 - along), 0.45 + 6 * along);
      const cell = 17 * along - 5.5 * across;
      const off = Math.abs(cell - Math.floor(cell) - 0.5);
      const isThere = cell > 0 && cell < 17.5;
      const needle = isThere ? Math.min(0.24 * (0.23 - 0.1 * (across / reach) - off), reach - across) : -1;
      return Math.max(needle, Math.min(0.04 - across, 0.93 - along));
    }
    case 'a leaflet':
      return Math.min(1, 0.3 + 5 * along) * Math.max(1 - along ** 3, 0) ** 0.7 - across;
    case 'a comb': {
      const reach = Math.max(1 - along, 0) ** 0.6 * Math.min(1, 0.6 + 4 * along);
      const cell = 13 * along - 1.1 * across;
      const off = Math.abs(cell - Math.floor(cell) - 0.5);
      const far = across / Math.max(reach, 0.001);
      const lobe = far < 1 ? 0.3 * (0.47 * (1 - far * far) ** 0.35 - off) : -1;
      return Math.max(lobe, Math.min(0.06 - across, 0.97 - along));
    }
    case 'grass':
      return 1 - 0.17 * along - across;
    case 'a needle':
      return Math.min(1, 0.5 + 6 * along) * Math.max(1 - along, 0) ** 0.6 - across;
    case 'a fan': {
      const [out, turn] = [Math.hypot(x + 0.3, y), Math.abs(Math.atan2(y, x + 0.3))];
      const notch = 1 - 0.34 * smooth(0.12, 0.01, turn);
      const edge = 1.08 * notch * (1 + 0.03 * Math.sin(23 * turn));
      return Math.max(Math.min(edge - out, 1.1 * (1.13 - turn) * out), Math.min(0.05 - across, -0.25 - x));
    }
    case 'a star':
      return Math.max(pointsOf(9, x, y), pointsOf(7, 1.7 * y + 0.03, 1.7 * x), 0.16 - Math.hypot(x, y));
    case 'spines': {
      const [far, turn] = [Math.hypot(x, y), Math.atan2(y, x)];
      const ray = (turn / 6.283_185_3 + 0.5) * 11;
      const own = Math.floor(ray);
      const long = 0.66 + 0.34 * Math.sin(7.3 * own + 1);
      const off = Math.abs(ray - own - 0.5) * far * 0.571;
      return Math.max(Math.min(0.036 * (1.15 - far / long) - off, long - far), 0.17 - far);
    }
    case 'a cup': {
      const wide = 0.36 + 0.62 * smooth(0.2, 0.8, along);
      return Math.min(wide - across, 1 - along - 0.09 * across * across);
    }
    case 'a tongue':
      return smooth(-0.25, 0.6, along) * Math.max(1 - along ** 6, 0) ** 0.6 - across;
    default:
      return 1 - Math.max(Math.abs(x), across);
  }
}

/** So many narrow leaves round a middle, each with a point. */
function pointsOf(many: number, x: number, y: number): number {
  const far = Math.hypot(x, y);
  const ray = (Math.atan2(y, x) / 6.283_185_3 + 0.5) * many;
  const off = (Math.abs(ray - Math.floor(ray) - 0.5) * far * 6.283_185_3) / many;
  return 0.27 * Math.max(far * (1 - far) * 4, 0) ** 0.7 * (1.25 - 0.6 * far) - off;
}

function smooth(from: number, to: number, at: number): number {
  const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return share * share * (3 - 2 * share);
}
