import { facingOf, type Life, type Standing, type Wash } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import type { Place, Within } from '../draw/places.ts';
import { within } from '../draw/places.ts';
import { addSolid, boxOf, inkLine, inkShade, isTowardEye, type Scene } from '../draw/solids.ts';
import { levelOf } from '../draw/strokes.ts';
import { spire } from './church.ts';
import { layRoof, opening, ROOFS, WALLS } from './houses.ts';

const DARK: Wash = [0.45, 0.47, 0.56, 1];

/** The hall where cloth was sold. It is the building whose birth and end the film shows. */
export const HALL = { wide: 27, deep: 10.5, walls: 9, roof: 7.4, life: [1478, 1791] as Life } as const;

export function buildHall(scene: Scene, corner: Place, along: Place, thing: number): void {
  const at = within(corner, along);
  const next = chances(thing);
  const { wide, deep, walls, roof, life } = HALL;
  const standing: Standing = { life, rise: [corner[2] - 0.5, walls + roof + 8], thing };
  const wash = WALLS.cream;
  const box = boxOf(at, [0, 0, 0], [wide, deep, walls], wash).slice(0, 4);
  addSolid(scene, box, standing, { outline: 3.6, crease: 3, foot: corner[2], roofed: corner[2] + walls });
  arcade(scene, (a, b, up) => at(a, b, up), wide, 7, standing);
  arcade(scene, (a, b, up) => at(wide - b, a, up), deep, 3, standing);

  // The roof falls to all four sides, with the ridge along the hall.
  const [e, top] = [0.6, walls + roof];
  const low = walls - (roof * e) / (deep / 2);
  const [from, to] = [deep * 0.42, wide - deep * 0.42];
  const slopes = [
    [at(-e, -e, low), at(wide + e, -e, low), at(to, deep / 2, top), at(from, deep / 2, top)],
    [at(wide + e, deep + e, low), at(-e, deep + e, low), at(from, deep / 2, top), at(to, deep / 2, top)],
    [at(wide + e, -e, low), at(wide + e, deep + e, low), at(to, deep / 2, top)],
    [at(-e, deep + e, low), at(-e, -e, low), at(from, deep / 2, top)],
  ];
  addSolid(
    scene,
    slopes.map((corners) => ({ corners, wash: ROOFS.slate.wash, rows: 0.28 })),
    standing,
    { outline: 4.2, crease: 3.2 },
  );
  for (const slope of slopes) layRoof(scene, slope, 'slate', standing, next);
  turret(scene, at, wide / 2, deep / 2, top, standing, next);
  // Strokes round the hall under the roof and between its floors.
  for (const [up, width] of [
    [4.5, 2.6],
    [4.9, 1.6],
    [walls - 0.5, 1.8],
  ] as const) {
    const level = levelOf(up === 4.9 ? 0.9 : 3);
    inkLine(scene.strokes, [at(-0.1, -0.1, up), at(wide + 0.1, -0.1, up)], standing, { width, level });
    inkLine(scene.strokes, [at(wide + 0.1, -0.1, up), at(wide + 0.1, deep, up)], standing, { width, level });
  }
}

/** Round arches on the ground, and a window over each. */
function arcade(scene: Scene, from: Within, length: number, count: number, standing: Standing): void {
  const facing = facingOf([from(0, 0, 0), from(1, 0, 0), from(1, 0, 1)]);
  if (!isTowardEye(facing)) return;
  const bay = length / count;
  const half = bay * 0.36;
  const [spring, y] = [2.3, -0.05];
  for (let nth = 0; nth < count; nth += 1) {
    const middle = (nth + 0.5) * bay;
    const bow = Array.from({ length: 7 }, (_, step) => {
      const turn = (step / 6) * Math.PI;
      return from(middle + Math.cos(turn) * half, y, spring + Math.sin(turn) * half);
    });
    const corners = [from(middle - half, y, 0), from(middle + half, y, 0), ...bow];
    scene.faces.add(corners, DARK, standing, {
      level: 1.6,
      nearer: 0.05,
      stuff: 'glass',
      glow: 0.35,
      isEven: true,
    });
    inkShade(scene.strokes, { corners, wash: DARK, rows: 0.24 }, standing);
    const line = (places: readonly [Place, Place] | readonly [Place, Place, Place], width: number) => {
      inkLine(scene.strokes, places, standing, { width, facing, level: levelOf(3) });
    };
    const crown = from(middle, y, spring + half);
    line([from(middle - half, y, spring), from(middle - half * 0.95, y, spring + half), crown], 2.4);
    line([from(middle + half, y, spring), from(middle + half * 0.95, y, spring + half), crown], 2.4);
    line([from(middle - half, y, spring), from(middle - half, y, 0)], 2.4);
    line([from(middle + half, y, spring), from(middle + half, y, 0)], 2);
    opening(scene, from, [middle - 0.75, 5.5], [middle + 0.75, 7.8], standing, { glow: 0.6, isDoor: false });
  }
}

/** The little tower on the ridge, with the bell that opened the market. */
function turret(
  scene: Scene,
  at: Within,
  a: number,
  b: number,
  top: number,
  standing: Standing,
  next: () => number,
): void {
  const half = 1.15;
  const box = boxOf(at, [a - half, b - half, top - 1.4], [a + half, b + half, top + 2.4], WALLS.white);
  addSolid(scene, box, standing, { outline: 2.8, crease: 2.2 });
  for (const from of [
    (x: number, y: number, up: number) => at(a - half + x, b - half + y, up),
    (x: number, y: number, up: number) => at(a + half - y, b - half + x, up),
  ]) {
    opening(scene, from, [half - 0.5, top + 0.4], [half + 0.5, top + 1.9], standing, {
      glow: 0,
      isDoor: false,
    });
  }
  spire(scene, at, [a, b, top + 2.4], half * 1.15, 4.4, standing, next);
}
