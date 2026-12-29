import type { SpecimenHeader } from '../../contract/pages.ts';
import { BYTES_A_ROW, FORMS, type OpenSpecimen, ROWS } from '../../contract/specimen-page.ts';

/*
 * Two solids of a sample that share a part of a face, with different surfaces. Both lie at the very same depth there, so a
 * chip shows the one in this pixel and the other in the next, and the face flickers. A maker moves one of them a little.
 */

export interface Tie {
  /** Which pieces the two are in, counted from 0 in the order of the recipe. */
  readonly pieces: readonly [number, number];
  /** Where the middle of the shared part lies, in reaches from the pin. */
  readonly at: Vector;
  /** How wide the shared part is, in reaches. */
  readonly wide: number;
}

type Vector = readonly [number, number, number];
type Side = readonly [out: Vector, far: number];

interface Solid {
  readonly piece: number;
  readonly surface: number;
  readonly at: Vector;
  readonly radius: number;
  readonly sides: readonly Side[];
}

/** Of a piece with more copies than this only so many are looked at. They lie apart from each other. */
const MOST_COPIES = 40;
/** Two faces lie in one plane if they lean by less than this, and are no further apart, in reaches. */
const [LEAN, APART] = [1e-9, 3e-6];
/** A shared part that is narrower than this is an edge, and no part of a face: some eight pixels where a sample fills a window. */
const NARROWEST = 0.012;

/** Every place where two solids of a sample share a part of a face that can be seen. */
export function tiesIn(header: SpecimenHeader, specimen: OpenSpecimen): Tie[] {
  const solids = solidsOf(header, specimen);
  const ties: Tie[] = [];
  for (const [nth, one] of solids.entries()) {
    for (let next = nth + 1; next < solids.length; next += 1) {
      const other = solids[next] as Solid;
      if (one.surface === other.surface || !areNear(one, other)) continue;
      for (const shared of sharedBy(one, other)) {
        const at = times(shared.reduce(plus), 1 / shared.length);
        const wide = narrowest(shared);
        if (wide <= NARROWEST) continue;
        // What lies within a third solid is seen by nobody.
        const seen = [at, ...shared.map((corner) => plus(times(at, 0.2), times(corner, 0.8)))];
        if (seen.some((point) => !solids.some((solid) => isWithin(solid, point))))
          ties.push({ pieces: [one.piece, other.piece], at, wide });
      }
    }
  }
  return ties;
}

function areNear({ at: [a, b, c], radius }: Solid, { at: [x, y, z], radius: other }: Solid): boolean {
  return (a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2 <= (radius + other) ** 2;
}

/** The parts of a face that both solids have, each as its corners. */
function sharedBy(one: Solid, other: Solid): Vector[][] {
  return one.sides.flatMap(([out, far], own) =>
    other.sides.flatMap(([way, away], theirs) => {
      const gap = far + dot(out, one.at) - (away + dot(way, other.at));
      if (1 - dot(out, way) > LEAN || Math.abs(gap) > APART) return [];
      let face = squareOn(out, plus(one.at, times(out, far)), 2 * one.radius);
      for (const [nth, side] of one.sides.entries()) if (nth !== own) face = cut(face, side, one.at);
      for (const [nth, side] of other.sides.entries()) if (nth !== theirs) face = cut(face, side, other.at);
      return face.length > 2 ? [face] : [];
    }),
  );
}

function isWithin({ at, sides }: Solid, point: Vector): boolean {
  return sides.every(([out, far]) => dot(minus(point, at), out) < far - APART);
}

/** All solids that hide what lies behind them, each where its piece has put it. */
function solidsOf(header: SpecimenHeader, { entry, rows }: OpenSpecimen): Solid[] {
  const numbers = new Float32Array(rows.buffer, rows.byteOffset, rows.byteLength / 4);
  const whole = new Uint32Array(rows.buffer, rows.byteOffset, rows.byteLength / 4);
  const fourAt = (row: number, more = 0) => {
    const [x = 0, y = 0, z = 0, w = 0] = numbers.subarray((row * BYTES_A_ROW) / 4 + more);
    return { v: [x, y, z] as Vector, w };
  };
  const sidesFrom = ROWS.form * header.forms;
  const copiesFrom = sidesFrom + ROWS.side * header.sides;
  return entry.pieces.flatMap(({ forms: [first, count], copies: [firstCopy, copies], repeat }, piece) => {
    if (repeat) return [];
    return Array.from({ length: Math.min(copies, MOST_COPIES) }, (_, copy) => {
      const row = copiesFrom + ROWS.copy * (firstCopy + copy);
      const [{ v: place, w: size }, { v: axis, w: turn }] = [fourAt(row), fourAt(row + 1)];
      const turned = (v: Vector) => turnedBy(axis, turn, v);
      return Array.from({ length: count }, (_, nth): Solid | undefined => {
        const form = ROWS.form * (first + nth);
        const [sort = 0, sides = 0] = whole.subarray((form * BYTES_A_ROW) / 4 + 10);
        const surface = sort >>> 8;
        if ((sort & 0xff) !== FORMS.solid || (entry.surfaces[surface]?.clear ?? 0) > 0) return undefined;
        const { v: middle, w: radius } = fourAt(form);
        return {
          piece,
          surface,
          at: plus(place, times(turned(middle), size)),
          radius: radius * size,
          sides: Array.from({ length: sides >>> 16 }, (_, side): Side => {
            const { v: out, w: far } = fourAt(sidesFrom + (sides & 0xffff) + side);
            return [turned(out), far * size];
          }),
        };
      }).filter((solid) => solid !== undefined);
    }).flat();
  });
}

/** A square in the plane through a point, as wide as twice `far`. */
function squareOn(out: Vector, at: Vector, far: number): Vector[] {
  const across = cross(out, Math.abs(out[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0]);
  const u = times(across, far / long(across));
  const v = cross(out, u);
  return [minus(minus(at, u), v), minus(plus(at, u), v), plus(plus(at, u), v), plus(minus(at, u), v)];
}

/** What is left of a face behind a side of a solid whose middle lies there. */
function cut(face: readonly Vector[], [out, far]: Side, middle: Vector): Vector[] {
  const away = (point: Vector) => dot(minus(point, middle), out) - far;
  return face.flatMap((point, nth) => {
    const last = face.at(nth - 1) as Vector;
    const [before, here] = [away(last), away(point)];
    const kept = here <= 0 ? [point] : [];
    if (before <= 0 === here <= 0) return kept;
    return [plus(last, times(minus(point, last), before / (before - here))), ...kept];
  });
}

/** How wide a face with these corners is where it is narrowest. */
function narrowest(corners: readonly Vector[]): number {
  return Math.min(
    ...corners.map((corner, nth) => {
      const edge = minus(corner, corners.at(nth - 1) as Vector);
      const length = long(edge);
      if (length === 0) return Number.POSITIVE_INFINITY;
      return Math.max(...corners.map((other) => long(cross(edge, minus(other, corner))) / length));
    }),
  );
}

function turnedBy([x, y, z]: Vector, w: number, v: Vector): Vector {
  const t = times(cross([x, y, z], v), 2);
  return plus(plus(v, times(t, w)), cross([x, y, z], t));
}

const plus = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [a + x, b + y, c + z];
const minus = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [a - x, b - y, c - z];
const times = ([a, b, c]: Vector, by: number): Vector => [a * by, b * by, c * by];
const dot = ([a, b, c]: Vector, [x, y, z]: Vector) => a * x + b * y + c * z;
const long = (v: Vector) => Math.sqrt(dot(v, v));
const cross = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [b * z - c * y, c * x - a * z, a * y - b * x];
