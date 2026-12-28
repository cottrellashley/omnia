/* A point of light as the shaders are given it. `points.wgsl` says what stands where. */

/** So many bytes it takes. */
export const POINT_BYTES = 32;

/** The most light that 32 bits hold. More than that only looks as bright. */
const MOST_LIGHT = 2 ** 43;

/** Three amounts of light in 32 bits. */
export function lightPacked(light: readonly number[]): number {
  const most = Math.max(...light, 1e-7);
  const [red = 0, green = 0, blue = 0] = light.map((part) => part * Math.min(1, MOST_LIGHT / most));
  const size = Math.max(-20, Math.ceil(Math.log2(Math.min(most, MOST_LIGHT))));
  const part = (light: number, steps: number) => Math.min(steps - 1, Math.floor((light / 2 ** size) * steps));
  return (part(red, 512) | (part(green, 512) << 9) | (part(blue, 256) << 18) | ((size + 20) << 26)) >>> 0;
}
