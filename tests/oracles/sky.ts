import { type Flat, firstMet, type Spot } from './rays.ts';

/*
 * How much of the sky a place on a face sees. It shoots lines in all directions and counts the free ones. The lines
 * crowd together where light counts for most, so each of them counts alike.
 */

/** The share of the lines toward the sky that nothing stops. `out` is square to the face, and 1 long. */
export function countedSky(
  faces: readonly { readonly corners: Flat }[],
  place: Spot,
  out: Spot,
  across = 20,
): number {
  // Any two ways that are square to `out` and to each other will do.
  const least = Math.abs(out[2]) < 0.9 ? ([0, 0, 1] as const) : ([1, 0, 0] as const);
  const one = asLongAsOne(cross(least, out));
  const other = cross(out, one);
  let [free, all] = [0, 0];
  for (let ring = 0; ring < across; ring += 1) {
    const outward = Math.sqrt((ring + 0.5) / across);
    const ahead = Math.sqrt(1 - outward * outward);
    for (let turn = 0; turn < 3 * across; turn += 1) {
      const angle = ((turn + 0.5) / (3 * across)) * 2 * Math.PI;
      const [a, b] = [outward * Math.cos(angle), outward * Math.sin(angle)];
      const way = [0, 1, 2].map((axis) => {
        return ahead * (out[axis] as number) + a * (one[axis] as number) + b * (other[axis] as number);
      }) as unknown as Spot;
      if (way[2] <= 0) continue;
      all += 1;
      if (!firstMet(faces, place, way)) free += 1;
    }
  }
  return free / all;
}

function cross(a: Spot, b: Spot): Spot {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function asLongAsOne([x, y, z]: Spot): Spot {
  const long = Math.sqrt(x * x + y * y + z * z);
  return [x / long, y / long, z / long];
}
