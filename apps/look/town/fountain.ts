import type { Life, Standing, Wash } from '../draw/faces.ts';
import { add, between, minus, type Place, times } from '../draw/places.ts';
import { addSolid, inkLine, type Pens, type Scene, type Side } from '../draw/solids.ts';
import { levelOf } from '../draw/strokes.ts';

const STONE: Wash = [0.95, 0.93, 0.89, 0.9];
const WATER: Wash = [0.72, 0.85, 0.93, 0.95];
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/** How far out something reaches at a height over the ground, in metres. */
type Reach = readonly [out: number, up: number];

/** The fountain on the market: a basin with eight sides, and a post in its middle whose bowl the water falls from. */
export function buildFountain(scene: Scene, middle: Place, life: Life, thing: number): void {
  const standing: Standing = { life, thing, rise: [middle[2] - 1, 8] };
  const place = (turn: number, [out, up]: Reach): Place => {
    const angle = ((turn + 0.5) / 8) * 2 * Math.PI;
    return add(middle, [Math.sin(angle) * out, -Math.cos(angle) * out, up]);
  };
  const band = (low: Reach, high: Reach): readonly Side[] => {
    return EIGHT.map((nth) => ({
      corners: [place(nth, low), place(nth + 1, low), place(nth + 1, high), place(nth, high)],
      wash: STONE,
      rows: 0.16,
    }));
  };
  const post = (low: Reach, high: Reach) => {
    addSolid(scene, band(low, high), standing, { outline: 2, crease: 1.1 });
  };
  /** Holds water, with a rim round it. */
  const bowl = (low: Reach, high: Reach, rim: number, pens: Pens) => {
    const inner = high[0] - rim;
    addSolid(scene, [...band(low, high), ...band(high, [inner, high[1]])], standing, pens);
    const level = EIGHT.map((nth) => place(nth, [inner, high[1] - 0.1]));
    scene.faces.add(level, WATER, standing, { isEven: true });
  };
  bowl([2.2, 0], [2.2, 0.8], 0.32, { outline: 2.6, crease: 1.5 });
  post([0.34, 0.7], [0.24, 1.8]);
  bowl([0.28, 1.7], [0.95, 2.1], 0.13, { outline: 2.2, crease: 1.1 });
  post([0.17, 2], [0.12, 2.9]);
  finial(scene, add(middle, [0, 0, 3.05]), 0.21, standing);

  // The water runs over the edge of the bowl in thin strings, and draws a ring where each of them falls.
  for (const turn of [-1.7, -0.6, 0.5, 1.6, 2.9]) {
    const [from, bend, to] = [place(turn, [0.95, 2.1]), place(turn, [1.36, 2.16]), place(turn, [1.42, 0.7])];
    const falls = { width: 1.5, ink: 'blue', sort: 'flow', level: levelOf(1.2) } as const;
    inkLine(scene.strokes, [from, bend, to], standing, falls);
    const [left, right] = [add(to, [-0.3, 0, 0]), add(to, [0.3, 0, 0])];
    const ring = { width: 1.1, ink: 'blue', sort: 'plain', level: levelOf(0.6) } as const;
    inkLine(scene.strokes, [left, add(to, [0, -0.32, 0]), right], standing, ring);
  }
}

/** The stone ball on top. It looks the same from all sides, so its outline is a ring that faces the eye. */
function finial({ faces, strokes }: Scene, middle: Place, round: number, standing: Standing): void {
  const at = (turn: number): Place => {
    const [a, b] = [Math.cos((turn * Math.PI) / 4) * round, Math.sin((turn * Math.PI) / 4) * round];
    return add(middle, [a, b * Math.SQRT1_2, b * Math.SQRT1_2]);
  };
  faces.add(EIGHT.map(at), STONE, standing, { rimmed: [false, false, false, false] });
  for (const start of [1, 3, 5, 7]) {
    const [from, half, to] = [at(start), at(start + 1), at(start + 2)];
    strokes.add({
      ...{ ...standing, from, bend: minus(times(half, 2), between(from, to, 0.5)), to },
      ...{ facing: minus(half, middle), width: 1.5, level: levelOf(2 * round), over: 0.3 },
      joined: [true, true],
    });
  }
}
