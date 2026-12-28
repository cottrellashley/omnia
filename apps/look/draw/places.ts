/** A place in a scene, in metres: to the right, away from the eye, and up. */
export type Place = readonly [number, number, number];

export function add([a, b, c]: Place, [d, e, f]: Place): Place {
  return [a + d, b + e, c + f];
}

export function minus([a, b, c]: Place, [d, e, f]: Place): Place {
  return [a - d, b - e, c - f];
}

export function times([a, b, c]: Place, by: number): Place {
  return [a * by, b * by, c * by];
}

export function dot([a, b, c]: Place, [d, e, f]: Place): number {
  return a * d + b * e + c * f;
}

export function cross([a, b, c]: Place, [d, e, f]: Place): Place {
  return [b * f - c * e, c * d - a * f, a * e - b * d];
}

export function long(place: Place): number {
  return Math.hypot(...place);
}

/** The same way, with a length of 1. */
export function way(place: Place): Place {
  return times(place, 1 / (long(place) || 1));
}

/** The place a share of the way from one to another. */
export function between(from: Place, to: Place, share: number): Place {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
}

/** A gentle curve: where it starts, the place that it bends to, and where it ends. */
export type Curve = readonly [Place, Place, Place];

/** The curve that goes through three places, and is at the one between them halfway. */
export function curveOver(from: Place, middle: Place, to: Place): Curve {
  return [from, minus(times(middle, 2), between(from, to, 0.5)), to];
}

/** The part of a curve from one share of it to another, which is a curve again. */
export function partOf([from, bend, to]: Curve, start: number, end: number): Curve {
  const at = (s: number, t: number) => between(between(from, bend, s), between(bend, to, s), t);
  return [at(start, start), at(start, end), at(end, end)];
}

/** A place in the measures of a thing: along its front, into it, and up. */
export type Within = (along: number, into: number, up: number) => Place;

/** The measures of a thing that stands with the left end of its front at a corner. */
export function within(corner: Place, along: Place): Within {
  const into = cross([0, 0, 1], along);
  return (a, b, up) => add(corner, add(add(times(along, a), times(into, b)), [0, 0, up]));
}
