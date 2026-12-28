import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';

/** A direction from the middle of a globe, in ordinary numbers. */
type Way = readonly [x: number, y: number, z: number];

/**
 * Whether a place lies inside an outline. Each edge makes a triangle with the point right across the globe from the
 * place. An edge that goes round it the other way takes its triangle away again. What is left covers more than half of
 * the globe where the place is inside, and less than half where it is not.
 */
export function isInside(outline: Outline, place: Pair): boolean {
  const [x, y, z] = wayTo(place);
  const across: Way = [-x, -y, -z];
  const covered = outline.map((from, at) => {
    const to = outline[at + 1] ?? outline[0] ?? from;
    return areaOf(across, wayTo(from), wayTo(to));
  });
  return Math.abs(covered.reduce((sum, area) => sum + area)) > 2 * Math.PI;
}

/** The area of a triangle on a globe of radius 1. It is less than 0 where its corners go round clockwise. */
function areaOf(a: Way, b: Way, c: Way): number {
  const volume =
    a[0] * (b[1] * c[2] - b[2] * c[1]) +
    a[1] * (b[2] * c[0] - b[0] * c[2]) +
    a[2] * (b[0] * c[1] - b[1] * c[0]);
  return 2 * Math.atan2(volume, 1 + dot(a, b) + dot(b, c) + dot(c, a));
}

function wayTo([longitude, latitude]: Pair): Way {
  const [east, north] = [(longitude * Math.PI) / 180, (latitude * Math.PI) / 180];
  return [Math.cos(north) * Math.cos(east), Math.cos(north) * Math.sin(east), Math.sin(north)];
}

function dot(a: Way, b: Way): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
