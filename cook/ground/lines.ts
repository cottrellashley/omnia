import type { Offset } from '../../contract/plane.ts';
import { areaOf } from '../../kit/templates/building/polygon.ts';

/*
 * The lines of a piece of ground, on its flat sheet, as corners with straight ways between them.
 *
 * A recipe gives a few points and how the line bends in them. The globe wants corners, and as many as it takes for
 * nobody to see that there are any. All of it is worked out with sums, products, quotients and square roots, so that
 * every machine comes to the same corners. See `contract/angles.ts`.
 */

/** Points one after another, each once. Two that lie at one place would leave no way between them to go along. */
function eachApart(points: readonly Offset[], isClosed: boolean): Offset[] {
  const apart = points.filter((point, at) => {
    const before = points[at - 1];
    return !before || before[0] !== point[0] || before[1] !== point[1];
  });
  const [first, last] = [apart[0], apart.at(-1)];
  if (isClosed && apart.length > 1 && first && last && first[0] === last[0] && first[1] === last[1])
    apart.pop();
  return apart;
}

/**
 * The corners of a line through some points. A line that bends smoothly follows the curve of Catmull and Rom through all
 * of them, at the pace that keeps it from making loops (Yuksel, Schaefer and Keyser, 2011). Its corners stand so close
 * that it lies no further than `most` metres from the curve. A line that bends sharply is its points.
 */
export function cornersOf(
  points: readonly Offset[],
  how: { readonly bends: 'smoothly' | 'sharply'; readonly isClosed: boolean; readonly most: number },
): Offset[] {
  const { isClosed, most } = how;
  const apart = eachApart(points, isClosed);
  if (how.bends === 'sharply' || apart.length < 3) return apart;
  const count = apart.length;
  // A line that does not close goes on past its ends as if it were seen in a mirror there.
  const pointAt = (at: number): Offset => {
    if (isClosed) return apart[(at + count) % count] as Offset;
    if (at < 0) return mirrored(apart[0] as Offset, apart[1] as Offset);
    if (at >= count) return mirrored(apart[count - 1] as Offset, apart[count - 2] as Offset);
    return apart[at] as Offset;
  };
  const spans = isClosed ? count : count - 1;
  const corners: Offset[] = [];
  for (let at = 0; at < spans; at += 1) {
    corners.push(...alongSpan(pointAt(at - 1), pointAt(at), pointAt(at + 1), pointAt(at + 2), most));
  }
  if (!isClosed) corners.push(apart[count - 1] as Offset);
  return corners;
}

/** How long the way through some corners is, in metres. A city asks this of each of its lines, so nothing is copied for it. */
export function lengthOf(line: readonly Offset[]): number {
  let sum = 0;
  for (let at = 1; at < line.length; at += 1) sum += apartFrom(line[at - 1] as Offset, line[at] as Offset);
  return sum;
}

/** How far two places are from each other, in metres. */
function apartFrom(one: Offset, other: Offset): number {
  const [east, north] = [other[0] - one[0], other[1] - one[1]];
  return Math.sqrt(east * east + north * north);
}

/** How broad a patch is, in metres: a square is as broad as its side, and a long strip as two of its widths. */
export function breadthOf(outline: readonly Offset[]): number {
  const [first, last] = [outline[0], outline.at(-1)];
  const round = first && last ? lengthOf(outline) + apartFrom(last, first) : 0;
  return round > 0 ? (4 * Math.abs(areaOf(outline))) / round : 0;
}

function mirrored(end: Offset, next: Offset): Offset {
  return [2 * end[0] - next[0], 2 * end[1] - next[1]];
}

/** The corners from one point up to the next, without that. */
function alongSpan(before: Offset, from: Offset, to: Offset, after: Offset, most: number): Offset[] {
  // The curve is a cubic one, so four places tell it: both of its ends, and one that each of them sets out towards.
  const pace = [paceBetween(before, from), paceBetween(from, to), paceBetween(to, after)] as const;
  const [a, d] = [from, to];
  const b = towards(before, from, to, pace[0], pace[1]);
  const c = towards(after, to, from, pace[2], pace[1]);
  const bendAt = (one: Offset, two: Offset, three: Offset) => {
    const [x, y] = [one[0] - 2 * two[0] + three[0], one[1] - 2 * two[1] + three[1]];
    return 6 * Math.sqrt(x * x + y * y);
  };
  // How fast it bends goes over evenly from one end to the other, so it is fastest at one of them.
  const fastest = Math.max(bendAt(a, b, c), bendAt(b, c, d));
  const steps = Math.max(1, Math.ceil(Math.sqrt(fastest / (8 * most))));
  return Array.from({ length: steps }, (_, step): Offset => {
    if (step === 0) return from;
    const [gone, left] = [step / steps, 1 - step / steps];
    const [ofA, ofB, ofC, ofD] = [
      left * left * left,
      3 * left * left * gone,
      3 * left * gone * gone,
      gone * gone * gone,
    ];
    return [
      ofA * a[0] + ofB * b[0] + ofC * c[0] + ofD * d[0],
      ofA * a[1] + ofB * b[1] + ofC * c[1] + ofD * d[1],
    ];
  });
}

/** The time that the curve takes from one point to the next: the root of the way between them. */
function paceBetween(a: Offset, b: Offset): number {
  const [x, y] = [b[0] - a[0], b[1] - a[1]];
  return Math.sqrt(Math.sqrt(x * x + y * y));
}

/** Where the curve sets out towards from a point, on its way to the next. */
function towards(before: Offset, at: Offset, next: Offset, one: number, two: number): Offset {
  const whole = 3 * one * (one + two);
  const [ofNext, ofBefore] = [(one * one) / whole, (two * two) / whole];
  const ofAt = (2 * one * one + 3 * one * two + two * two) / whole;
  return [
    ofNext * next[0] - ofBefore * before[0] + ofAt * at[0],
    ofNext * next[1] - ofBefore * before[1] + ofAt * at[1],
  ];
}

/**
 * Every place that lies no further than so much from a line: a way with round joints and round ends, so that two ways
 * that meet leave no gap. It is one outline that goes round leftward. On the inner side of a bend it comes by the corner
 * of the line itself. So it goes round every piece of the way, and round no place outside of it.
 */
export function stripAlong(line: readonly Offset[], half: number, most: number): Offset[] {
  const back = line.toReversed();
  return [...sideOf(line, half, most), ...sideOf(back, half, most)];
}

/** The right side of a line, with the round end that leads over to its left side. */
function sideOf(line: readonly Offset[], half: number, most: number): Offset[] {
  const corners: Offset[] = [];
  const beside = (at: Offset, [x, y]: Offset): Offset => [at[0] + half * x, at[1] + half * y];
  const ways = line.slice(1).map((to, at) => rightOf(line[at] as Offset, to));
  for (const [at, right] of ways.entries()) {
    const [from, to] = [line[at] as Offset, line[at + 1] as Offset];
    const next = ways[at + 1];
    corners.push(beside(from, right), beside(to, right));
    if (!next) {
      // The last corner of the round end is the first one of the side on the way back.
      const left: Offset = [0 - right[0], 0 - right[1]];
      corners.push(...bow(right, left, half, most).map((way) => beside(to, way)));
      continue;
    }
    const turn = right[0] * next[1] - right[1] * next[0];
    const isStraightBack = turn === 0 && right[0] * next[0] + right[1] * next[1] < 0;
    if (turn > 0 || isStraightBack)
      corners.push(...bow(right, next, half, most).map((way) => beside(to, way)));
    else if (turn < 0) corners.push(to);
  }
  return corners;
}

/** The way that points to the right of somebody who walks from one place to another. It is 1 long. */
function rightOf(from: Offset, to: Offset): Offset {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.sqrt(x * x + y * y);
  return [y / length, 0 - x / length];
}

/** The ways between two others, leftward from the first and without either, close enough for a bow of a radius. */
function bow(from: Offset, to: Offset, radius: number, most: number): Offset[] {
  const [x, y] = [from[0] + to[0], from[1] + to[1]];
  const length = Math.sqrt(x * x + y * y);
  // Between two ways that point apart lies the one that stands upright on both.
  const middle: Offset = length < 1e-9 ? [0 - from[1], from[0]] : [x / length, y / length];
  const cosine = middle[0] * from[0] + middle[1] * from[1];
  if (radius * (1 - cosine) <= most) return [];
  return [...bow(from, middle, radius, most), middle, ...bow(middle, to, radius, most)];
}
