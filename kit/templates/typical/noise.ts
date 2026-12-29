/*
 * A number for every place in space that goes over smoothly from one to the next, and looks as if it were thrown.
 *
 * Space is cut into cubes that are 1 across, and in each corner stands a slope by chance. Between the corners the slopes
 * go over into each other. So it is 0 in every corner, goes up to 1 and down to -1 between them, and has no direction of its
 * own. A globe that is cut out of it has no seam anywhere.
 *
 * Only whole numbers, sums and products go into it, so every machine comes to the same (`contract/angles.ts`).
 */

/** The number at a place in space, for one of many seeds. */
export function noiseAt(seed: number, x: number, y: number, z: number): number {
  const [left, bottom, back] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [x - left, y - bottom, z - back];
  const [across, up, out] = [eased(u), eased(v), eased(w)];
  const low = seed ^ Math.imul(back, BACK);
  const high = seed ^ Math.imul(back + 1, BACK);
  const near = between(
    across,
    up,
    slope(low, left, bottom, u, v, w),
    slope(low, left + 1, bottom, u - 1, v, w),
    slope(low, left, bottom + 1, u, v - 1, w),
    slope(low, left + 1, bottom + 1, u - 1, v - 1, w),
  );
  const far = between(
    across,
    up,
    slope(high, left, bottom, u, v, w - 1),
    slope(high, left + 1, bottom, u - 1, v, w - 1),
    slope(high, left, bottom + 1, u, v - 1, w - 1),
    slope(high, left + 1, bottom + 1, u - 1, v - 1, w - 1),
  );
  return near + out * (far - near);
}

const [LEFT, BOTTOM, BACK] = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d] as const;

/** From 0 to 1, with no bend at either end. */
function eased(share: number): number {
  return share * share * share * (share * (share * 6 - 15) + 10);
}

function between(across: number, up: number, a: number, b: number, c: number, d: number): number {
  const lower = a + across * (b - a);
  const upper = c + across * (d - c);
  return lower + up * (upper - lower);
}

/** How high the slope of a corner stands, so far from it. The slopes run to the middles of the twelve edges of a cube. */
function slope(seed: number, left: number, bottom: number, x: number, y: number, z: number): number {
  let bits = seed ^ Math.imul(left, LEFT) ^ Math.imul(bottom, BOTTOM);
  bits = Math.imul(bits ^ (bits >>> 15), 0x2c1b3c6d);
  bits = Math.imul(bits ^ (bits >>> 12), 0x297a2d39);
  const which = (bits ^ (bits >>> 15)) & 15;
  const one = which < 8 ? x : y;
  const other = which < 4 ? y : which === 12 || which === 14 ? x : z;
  return ((which & 1) === 0 ? one : -one) + ((which & 2) === 0 ? other : -other);
}
