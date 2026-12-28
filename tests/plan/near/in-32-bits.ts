import { middleOn, type OnFace, onTiles } from '../../../engine/plan/near.ts';
import type { AxesSeen, Globe, Spot } from '../../../engine/plan/plan.ts';
import { ONE, type Precise } from '../../oracles/precise.ts';
import { firstOf, type Place, placeOf, toPrecise } from './close.ts';

/*
 * What two shaders work out, with each step rounded as a chip rounds it. So their sums can be held against exact ones for
 * any globe, and without a chip. The eye sees flat.
 */

const { fround } = Math;
const plus = (a: number, b: number) => fround(fround(a) + fround(b));
const times = (a: number, b: number) => fround(fround(a) * fround(b));
const three = (a: Spot, b: Spot) => plus(plus(times(a[0], b[0]), times(a[1], b[1])), times(a[2], b[2]));

/** How far each quotient and each root is off, as a share of what a chip may miss it by: from -1 to 1. */
export type Miss = () => number;

function rounding(miss: Miss) {
  const off = (number: number, digits: number) => {
    return fround(fround(number) * (1 + miss() * digits * 2 ** -24));
  };
  return {
    over: (a: number, b: number) => off(fround(a) / fround(b), 2.5),
    root: (number: number) => off(Math.sqrt(fround(number)), 1),
  };
}

/** How far behind the plane of the picture the ground lies under a pixel, as the shader of a globe finds it. */
function deepUnder({ at, radius }: Pick<Globe, 'at' | 'radius'>, [x, y]: OnFace, miss: Miss): number {
  const { over, root } = rounding(miss);
  const [right, up, toward] = at;
  const beyond = right * right + up * up + (toward - radius) * (toward + radius);
  const [aside, ahead] = [plus(x, -times(2, right)), plus(y, -times(2, up))];
  const c = plus(plus(times(x, aside), times(y, ahead)), beyond);
  const inside = plus(times(toward, toward), -c);
  return over(c, plus(root(inside), -toward));
}

/** The place under a pixel, as `near_on_cube` and `on_tile` of kit/shaders/near.wgsl find it. */
export function byTheNearWay(
  axes: AxesSeen,
  globe: Pick<Globe, 'at' | 'radius'>,
  level: number,
  pixel: OnFace,
  miss: Miss,
): readonly [face: number, place: Place] {
  const { over } = rounding(miss);
  const deep = deepUnder(globe, pixel, miss);
  const seen: Spot = [over(pixel[0], globe.radius), over(pixel[1], globe.radius), over(-deep, globe.radius)];
  const moved: Spot = [three(axes[0], seen), three(axes[1], seen), three(axes[2], seen)];

  // What the page hands over, in 32 bits as well.
  const middle = middleOn(axes, globe);
  const end = middle.way.map((part) => (part > 0 ? 1 : -1)) as unknown as Spot;
  const apart = (one: 0 | 1 | 2, other: 0 | 1 | 2) => {
    return plus(middle.further[one], plus(end[one] * moved[one], -end[other] * moved[other]));
  };
  const axis = apart(0, 1) >= 0 && apart(2, 0) <= 0 ? 0 : apart(1, 2) >= 0 ? 1 : 2;
  const face = axis === 2 ? (end[2] > 0 ? 4 : 5) : axis + (end[axis] > 0 ? 0 : 2);
  const onFace = (way: Spot) => throughFace(way, axis, end[axis]).map(fround) as unknown as Spot;
  const [start, more] = [onFace(middle.way), onFace(moved)];
  const to = [0, 1, 2].map((at) => plus(start[at] as number, more[at] as number));
  const grown = ([0, 1] as const).map((way) => {
    const along = plus(times(more[way], start[2]), -times(more[2], start[way]));
    const across = plus(times(to[way] as number, start[way]), times(to[2] as number, start[2]));
    return shareOf(over(along, across), NEAR_POWERS);
  });

  const first = firstOf(middle, face, level);
  const { pixel: before, share } = onTiles(middle, first);
  const reaches = ([0, 1] as const).map((way) => {
    return plus(share[way], times(grown[way] as number, 256 * 2 ** level));
  });
  const at = reaches as unknown as OnFace;
  const whole = at.map(Math.floor) as unknown as OnFace;
  const pixels: OnFace = [first.x * 256 + before[0] + whole[0], first.y * 256 + before[1] + whole[1]];
  const place = placeOf(level, pixels, [at[0] - whole[0], at[1] - whole[1]]);
  // A place that lies beside its face is brought onto the edge of it.
  const onto = (share: Precise) => (share < 0n ? 0n : share > ONE ? ONE : share);
  return [face, [onto(place[0]), onto(place[1])]];
}

/** The place under a pixel by the way to it from the middle of the globe, as `on_cube` of cube.wgsl finds it. */
export function byTheMiddle(
  axes: AxesSeen,
  globe: Pick<Globe, 'at' | 'radius'>,
  [x, y]: OnFace,
  miss: Miss,
): readonly [face: number, place: Place] {
  const { over, root } = rounding(miss);
  const { at } = globe;
  const deep = deepUnder(globe, [x, y], miss);
  const way: Spot = [plus(x, -at[0]), plus(y, -at[1]), plus(-at[2], -deep)];
  const long = root(three(way, way));
  const up: Spot = [over(way[0], long), over(way[1], long), over(way[2], long)];
  const own: Spot = [three(axes[0], up), three(axes[1], up), three(axes[2], up)];
  const [far, wide, high] = own.map(Math.abs) as unknown as Spot;
  const axis = far >= wide && far >= high ? 0 : wide >= high ? 1 : 2;
  const [right, above, out] = throughFace(own, axis, own[axis]);
  const place = [over(right, out), over(above, out)].map((one) => {
    return toPrecise(plus(0.5, shareOf(one, FAR_POWERS)));
  });
  return [axis === 2 ? (own[2] > 0 ? 4 : 5) : axis + (own[axis] > 0 ? 0 : 2), place as unknown as Place];
}

/** A way as the face at one end of an axis has it: to its right, up, and out of it. */
function throughFace([x, y, z]: Spot, axis: 0 | 1 | 2, end: number): Spot {
  const by = end > 0 ? 1 : -1;
  if (axis === 0) return [by * y, z, by * x];
  if (axis === 1) return [-by * x, z, by * y];
  return [y, -by * x, by * z];
}

/** The powers of the arc tangent in near.wgsl and in cube.wgsl, from the highest down. */
const NEAR_POWERS = [
  -0.00298783255, 0.0154395619, -0.0378702205, 0.0631163554, -0.0892507911, 0.127131212, -0.212198044,
  0.636619709,
];
const FAR_POWERS = [
  -0.00258118357, 0.0139182638, -0.0355947055, 0.0613839924, -0.0885450318, 0.126983762, -0.212184489,
  0.636619329,
];

function shareOf(tangent: number, powers: readonly number[]): number {
  const square = times(tangent, tangent);
  return times(
    tangent,
    powers.reduce((sum, power) => plus(times(sum, square), power), 0),
  );
}
