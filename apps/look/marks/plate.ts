import { lampAt } from '../draw/daylight.ts';
import { type Eye, TILTED } from '../draw/eye.ts';
import { Faces, type Life, type Standing, type Wash } from '../draw/faces.ts';
import { add, between, cross, minus, type Place, times, way } from '../draw/places.ts';
import { addSolid, type Scene } from '../draw/solids.ts';
import { Strokes } from '../draw/strokes.ts';
import { write } from '../letters/names.ts';
import { buildHouse } from '../town/houses.ts';
import { LEAVES, plant } from '../town/trees.ts';
import { fromSheet, holdExample, type OnSheet, onSheet, stepBehind } from './marks.ts';

/*
 * One sheet with the four marks, each on a small thing of the sort that carries it: a typical cottage, a crystal as an
 * example of quartz, a slowed molecule of water, and a loop of string, which is an idea that nobody has tested.
 */

const EVER: Life = [-1e6, 1e6];
const TOWARD = cross(TILTED.right, TILTED.up);
/** The hour at which the sheet is first seen. An hour goes by in each second, so all of a day can be looked at. */
const FIRST = 14;

export const DAY_LONG = 24;

/** The whole hour of the day at some seconds. */
export function hourAt(seconds: number): number {
  return Math.floor(FIRST + seconds) % DAY_LONG;
}

/** The sheet at some seconds. It is wide enough for the four drawings with white round them. */
export function sheetAt(seconds: number): Eye {
  return {
    ...{ ...TILTED, middle: fromSheet([0, 2.9]), width: 21.5, date: 1700, beat: 0 },
    ...{ lamp: lampAt(FIRST + seconds), birth: 1, opened: 0, reach: 90, heights: [-2, 14] },
  };
}

export function drawMarks(): Scene {
  const scene: Scene = { faces: new Faces(), strokes: new Strokes() };
  const ground: Standing = { life: EVER, rise: [-1e3, 2e3], thing: 1 };
  const corners: readonly Place[] = [
    [-60, -60, 0],
    [60, -60, 0],
    [60, 60, 0],
    [-60, 60, 0],
  ];
  scene.faces.add(corners, [1, 1, 1, 0], ground, { stuff: 'ground', isEven: true });
  drawTypical(scene, -11.8);
  drawExample(scene, -3.9);
  drawSlowed(scene, 4.4);
  drawUntested(scene, 12.2);
  return scene;
}

/** Writes the word for a mark under its drawing. */
function name(scene: Scene, text: string, x: number): void {
  write(scene.strokes, {
    ...{ text, at: fromSheet([x, -2.3]), above: 0, high: 22 },
    ...{ from: 0, until: 15, life: EVER, cleared: false },
  });
}

function drawTypical(scene: Scene, x: number): void {
  buildHouse(scene, {
    ...{ corner: [x - 3.3, 0.6, 0], along: way([1, -0.4, 0]), wide: 4.3, deep: 4.6, walls: 2.5, roof: 2.5 },
    ...{ shape: 'gable', roofed: 'tile', painted: 'white', storeys: 1, timbered: true, chimneys: 0 },
    ...{ life: EVER, thing: 47, sure: 'typical' },
  });
  plant(scene, {
    ...{ foot: [x + 3.7, 0.9, 0], round: 1.05, tall: 1.25, high: 2.1, leaves: LEAVES.sage },
    ...{ life: EVER, thing: 44, depth: 3, sure: 'typical' },
  });
  name(scene, 'TYPICAL', x);
}

/** A crystal with six sides and a point. It leans, and no two of its sides are equally broad, as in quartz. */
function crystal(foot: Place, lean: Place, round: number, long: number, turn: number): readonly Place[][] {
  const axis = way(lean);
  const side = way(cross(axis, [0.2, 1, 0.1]));
  const other = cross(axis, side);
  const ring = (at: number, share: number): Place[] => {
    return Array.from({ length: 6 }, (_, nth) => {
      const angle = turn + ((nth + 0.16 * Math.sin(nth * 2.4 + turn)) / 6) * 2 * Math.PI;
      const [a, b] = [Math.cos(angle) * round * share, Math.sin(angle) * round * share];
      const high = at + 0.12 * round * Math.sin(3 * angle);
      return add(add(foot, times(axis, high)), add(times(side, a), times(other, b)));
    });
  };
  const [low, high] = [ring(-1, 1), ring(long, 0.94)];
  const peak = add(foot, add(times(axis, long + 1.15 * round), times(side, 0.12 * round)));
  return low.flatMap((corner, nth) => {
    const after = (nth + 1) % 6;
    const [b, c, d] = [low[after], high[after], high[nth]] as [Place, Place, Place];
    return [
      [corner, b, c, d],
      [d, c, peak],
    ];
  });
}

const QUARTZ: Wash = [0.86, 0.885, 0.965, 0.85];

function drawExample(scene: Scene, x: number): void {
  const crystals = [
    crystal([x + 0.1, 1, 0], [0.08, 0.1, 1], 1.1, 4.3, 0.3),
    crystal([x - 1.3, 0.4, 0], [-0.42, -0.1, 1], 0.7, 2.5, 0.9),
    crystal([x + 1.45, 0.3, 0], [0.5, -0.15, 1], 0.6, 1.8, 0.1),
  ];
  for (const [nth, sides] of crystals.entries()) {
    const standing: Standing = { life: EVER, rise: [-2, 12], thing: 60 + nth };
    const faces = sides.map((corners) => ({ corners, wash: QUARTZ, rows: 0.17 }));
    addSolid(scene, faces, standing, { outline: 3.3, crease: 2 });
  }
  const above = crystals.flat(2).filter(([, , z]) => z >= 0);
  holdExample(scene.strokes, [...above, [x, -0.4, 0]], EVER);
  name(scene, 'AN EXAMPLE', x + 0.2);
}

/** Draws a part of a circle on the sheet, in as many strokes as it takes to stay round. */
function arc(
  scene: Scene,
  at: (far: number, angle: number) => Place,
  [from, to]: readonly [number, number],
  far: number,
  pen: { readonly standing: Standing; readonly width: number; readonly isOutline: boolean },
): void {
  const pieces = Math.ceil(Math.abs(to - from) / 0.7);
  const { standing, width, isOutline } = pen;
  const isWhole = to - from > 6.2;
  for (let nth = 0; nth < pieces; nth += 1) {
    const [a, b] = [nth, nth + 1].map((step) => from + ((to - from) * step) / pieces) as [number, number];
    const half = (a + b) / 2;
    scene.strokes.add({
      ...{ ...standing, from: at(far, a), to: at(far, b), bend: at(far / Math.cos((b - a) / 2), half) },
      ...{ joined: [isWhole || nth > 0, isWhole || nth + 1 < pieces], width, level: 0, over: 0.2 },
      ...(isOutline ? { facing: outward(half) } : { sort: 'plain', ink: 'shade' }),
    });
  }
}

function outward(angle: number): Place {
  return fromSheet([Math.cos(angle), Math.sin(angle)]);
}

/** A round thing on the sheet: its wash, its outline, and rows that go round it on the side away from the lamp. */
function ball(scene: Scene, [x, y]: OnSheet, round: number, wash: Wash, thing: number, near: number): void {
  const next = [0.3, 0.8, 0.1, 0.6, 0.95, 0.45, 0.2, 0.7];
  const standing: Standing = { life: EVER, rise: [-1e3, 2e3], thing };
  const middle = add(fromSheet([x, y]), times(TOWARD, near));
  const [a, b] = onSheet(lampAt(FIRST).way);
  const dark = Math.atan2(b, a) + Math.PI;
  const at = (far: number, angle: number) => add(middle, times(outward(angle), far * round));
  const steps = 40;
  // The wash lies a little away from the lamp, so that a sickle of the paper stays free.
  const aside = times(outward(dark), 0.05 * round);
  const rim = Array.from({ length: steps }, (_, nth) => at(1, (nth / steps) * 2 * Math.PI));
  // It floats over the sheet, and what lies in front of its own place throws no shadow.
  scene.faces.add(rim, [1, 1, 1, 0], standing, { isEven: true, nearer: 0.1 });
  const washed = Array.from({ length: steps }, (_, nth) =>
    add(at(0.925, (nth / steps) * 2 * Math.PI), aside),
  );
  scene.faces.add(washed, wash, standing, { isEven: true, nearer: 0.2 });
  arc(scene, at, [0, 2 * Math.PI], 1, { standing, width: 3.2, isOutline: true });
  const rows = Math.round(6 + 5 * round);
  for (let nth = 0; nth < rows; nth += 1) {
    const share = (nth + 0.5) / rows;
    const reach = 1.45 * Math.sqrt(share) * (0.8 + 0.3 * (next[nth % next.length] ?? 0));
    const pen = { standing, width: 1.1 + 1.3 * share, isOutline: false };
    arc(scene, at, [dark - reach, dark + 0.9 * reach], 0.5 + 0.46 * share, pen);
  }
}

const OXYGEN: Wash = [0.955, 0.74, 0.65, 0.95];
const HYDROGEN: Wash = [0.965, 0.955, 0.9, 1];

function drawSlowed(scene: Scene, x: number): void {
  // The molecule comes from the lower left on a curve. Each step behind it took it the same time.
  const path = (t: number): OnSheet => [
    x - 3.4 + 4.6 * t,
    0.2 + 4.6 * t - 1.6 * t * t + 0.3 * Math.sin(5 * t),
  ];
  const here = path(1);
  const steps = Array.from({ length: 9 }, (_, nth) => fromSheet(path(0.02 + 0.077 * nth)));
  stepBehind(scene.strokes, steps, EVER);
  const beside = (angle: number, far: number): OnSheet => {
    return [here[0] + Math.cos(angle) * far, here[1] + Math.sin(angle) * far];
  };
  ball(scene, beside(1.95, 1.3), 0.7, HYDROGEN, 71, 8);
  ball(scene, here, 1.2, OXYGEN, 70, 9.5);
  ball(scene, beside(0.13, 1.3), 0.7, HYDROGEN, 72, 11);
  name(scene, 'SLOWED', x - 0.2);
}

function drawUntested(scene: Scene, x: number): void {
  const middle: OnSheet = [x, 3.1];
  const standing = {
    life: EVER,
    rise: [-1e3, 2e3],
    thing: 80,
    sure: 'untested',
    level: 0,
    over: 50,
  } as const;
  const closed = (pieces: number, width: number, wave: number, round: number, turn: number) => {
    const at = (share: number): Place => {
      const angle = share * 2 * Math.PI + turn;
      const far = round * (1 + wave * Math.sin(3 * angle + 0.6) + 0.5 * wave * Math.sin(5 * angle + 2));
      return fromSheet([middle[0] + Math.cos(angle) * far * 1.06, middle[1] + Math.sin(angle) * far * 0.94]);
    };
    for (let nth = 0; nth < pieces; nth += 1) {
      const [from, half, to] = [nth, nth + 0.5, nth + 1].map((step) => at(step / pieces)) as [
        ...[Place, Place, Place],
      ];
      const bend = minus(times(half, 2), between(from, to, 0.5));
      scene.strokes.add({ ...standing, sort: 'plain', from, bend, to, width, joined: [true, true] });
    }
  };
  // The hand goes round twice, and never quite the same way.
  closed(8, 2, 0, 2.4, 0.2);
  closed(8, 2, 0, 2.46, 1.1);
  closed(15, 3.2, 0.17, 2.4, 0);
  closed(15, 3.2, 0.158, 2.47, 0.035);
  const at = (dx: number, dy: number) => fromSheet([middle[0] + dx, middle[1] + dy]);
  scene.strokes.add({ ...standing, from: at(-3.5, 0), to: at(3.5, 0), width: 2 });
  scene.strokes.add({ ...standing, from: at(0, -3), to: at(0, 3.1), width: 2 });
  name(scene, 'NOT TESTED', x);
}
