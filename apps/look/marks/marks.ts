import { TILTED } from '../draw/eye.ts';
import type { Life } from '../draw/faces.ts';
import { add, dot, type Place, times } from '../draw/places.ts';
import type { Stroke, Strokes } from '../draw/strokes.ts';

/** A place on the sheet of the picture, in metres to the right and up. */
export type OnSheet = readonly [number, number];

/** The place in the scene that lies at a place of the sheet, in the plane through the origin that faces the eye. */
export function fromSheet([x, y]: OnSheet): Place {
  return add(times(TILTED.right, x), times(TILTED.up, y));
}

export function onSheet(place: Place): OnSheet {
  return [dot(place, TILTED.right), dot(place, TILTED.up)];
}

/** What a mark is written with: strokes that keep their size on the screen, over everything else. */
const PEN = {
  rise: [-1e4, 2e4],
  thing: 9,
  sort: 'letter',
  level: 0,
  retires: 15,
  over: 1e5,
  root: 0,
} as const;

/** Adds a stroke that runs from one place to another, both told in pixels from a place on the thing. */
function pull(strokes: Strokes, at: Place, [a, b]: OnSheet, [c, d]: OnSheet, pen: PenOf): void {
  const [e, f] = [(a + c) / 2, (b + d) / 2];
  strokes.add({ ...PEN, ...pen, from: at, bend: [a, b, e], to: [f, c, d] });
}

type PenOf = Pick<Stroke, 'width' | 'ink' | 'life'>;

/** How far the corners stand off the thing, how long their arms are, and how wide, in pixels. */
const CORNER = { off: 26, arm: 40, width: 2.6 } as const;

/**
 * The mark of an example: four corners hold the drawing, as they hold a specimen on a sheet. They are drawn once for
 * all that is shown, and never for each grain or cell of it.
 */
export function holdExample(strokes: Strokes, outline: readonly Place[], life: Life): void {
  const sheet = outline.map(onSheet);
  const bound = (pick: (...values: number[]) => number, axis: 0 | 1) => pick(...sheet.map((at) => at[axis]));
  for (const [x, right] of [
    [bound(Math.min, 0), 1],
    [bound(Math.max, 0), -1],
  ] as const) {
    for (const [y, up] of [
      [bound(Math.min, 1), 1],
      [bound(Math.max, 1), -1],
    ] as const) {
      const at = fromSheet([x, y]);
      const [a, b] = [-right * CORNER.off, -up * CORNER.off];
      const pen = { width: CORNER.width, ink: 'black', life } as const;
      // The two arms cross a little at the corner, as strokes do that were drawn by hand.
      pull(strokes, at, [a - right * 4, b], [a + right * CORNER.arm, b], pen);
      pull(strokes, at, [a, b - up * 5], [a, b + up * CORNER.arm], pen);
    }
  }
}

/** How long the last step is, across the path, in pixels. */
const STEP = 34;

/**
 * The mark of a slowed motion: steps across the path behind what moves, one for each even step of its true time. Speed
 * draws strokes out along the path, and slowness cuts the path into steps. The oldest are the faintest.
 */
export function stepBehind(strokes: Strokes, path: readonly Place[], life: Life): void {
  for (const [nth, at] of path.entries()) {
    const [before, after] = [path[nth - 1] ?? at, path[nth + 1] ?? at];
    const [a, b] = [onSheet(before), onSheet(after)];
    const [x, y] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(x, y) || 1;
    const fresh = (nth + 1) / path.length;
    const half = (STEP / 2) * (0.3 + 0.7 * fresh);
    const across: OnSheet = [(-y / long) * half, (x / long) * half];
    pull(strokes, at, [-across[0], -across[1]], across, { width: 1.2 + 2.6 * fresh, ink: 'black', life });
  }
}
