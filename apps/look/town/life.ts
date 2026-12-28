import type { Life, Standing, Wash } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { add, type Place, within } from '../draw/places.ts';
import { addSolid, boxOf, inkLine, type Scene } from '../draw/solids.ts';
import { levelOf } from '../draw/strokes.ts';
import { buildFountain } from './fountain.ts';
import { ALONG } from './land.ts';
import { inTown } from './lots.ts';
import { onBridge } from './river.ts';

const COATS: readonly Wash[] = [
  [0.55, 0.68, 0.8, 1],
  [0.82, 0.5, 0.4, 1],
  [0.95, 0.8, 0.5, 1],
  [0.6, 0.66, 0.56, 1],
  [0.97, 0.94, 0.88, 1],
  [0.45, 0.45, 0.52, 1],
];
const SKIN: Wash = [0.98, 0.86, 0.76, 1];

/** A small figure, which shows how large a house is. */
function figure(scene: Scene, foot: Place, life: Life, thing: number): void {
  const next = chances(thing * 53);
  const standing: Standing = { life, thing, rise: [foot[2] - 1, 4] };
  const tall = 1.5 + 0.25 * next();
  const [hem, neck] = [0.2 + 0.16 * next(), tall * 0.8];
  const coat = COATS[Math.floor(next() * COATS.length)] as Wash;
  const ring = (nth: number, round: number, up: number): Place => {
    const turn = (nth / 5) * 2 * Math.PI + 0.3;
    return add(foot, [Math.sin(turn) * round, -Math.cos(turn) * round, up]);
  };
  const manner = { level: 2.7, stuff: 'small', isEven: true, rimmed: [false, false, false, false] } as const;
  for (let nth = 0; nth < 5; nth += 1) {
    scene.faces.add(
      [ring(nth, hem, 0.05), ring(nth + 1, hem, 0.05), ring(nth + 1, 0.11, neck), ring(nth, 0.11, neck)],
      coat,
      standing,
      manner,
    );
    scene.faces.add(
      [ring(nth, 0.12, neck), ring(nth + 1, 0.12, neck), ring(nth + 1, 0.09, tall), ring(nth, 0.09, tall)],
      SKIN,
      standing,
      manner,
    );
  }
  const line = (from: Place, to: Place, width: number, level: number) => {
    inkLine(scene.strokes, [from, to], standing, { width, level, over: 0.5, sort: 'plain' });
  };
  const level = levelOf(tall * 0.8);
  line(add(foot, [-0.1, 0, neck]), add(foot, [-hem, 0, 0]), 1.6, level);
  line(add(foot, [0.1, 0, neck]), add(foot, [hem, 0, 0]), 2, level);
  line(add(foot, [-hem, 0, 0.03]), add(foot, [hem, 0, 0.03]), 1.4, level + 0.6);
  // The head, with a hat or hair on it.
  const top = add(foot, [0, 0, tall]);
  line(add(top, [-0.12, 0, 0]), add(top, [0.12, 0, 0]), 2.6, level + 0.1);
  inkLine(
    scene.strokes,
    [add(top, [-0.1, 0, -0.22]), add(top, [0, 0, -0.36]), add(top, [0.1, 0, -0.22])],
    standing,
    {
      ...{ width: 1.2, level: level + 1, over: 0.5, sort: 'plain' },
    },
  );
  if (next() < 0.4)
    line(add(foot, [0.14, 0, neck * 0.9]), add(foot, [0.42, 0, neck * 0.55]), 1.4, level + 0.8);
}

/** A table with goods under a striped cloth. */
function stall(scene: Scene, u: number, v: number, life: Life, thing: number): void {
  const at = within(inTown(u, v), ALONG);
  const standing: Standing = { life, thing, rise: [-1, 6] };
  const next = chances(thing * 7);
  const cloth: Wash = pickOf(next, [
    [0.93, 0.55, 0.45, 0.9],
    [0.6, 0.75, 0.87, 0.9],
    [0.98, 0.84, 0.52, 0.9],
  ]);
  const [wide, deep, low, high] = [3, 2, 2, 2.9];
  addSolid(
    scene,
    boxOf(at, [0.2, 0.4, 0], [wide - 0.2, deep - 0.4, 0.85], [0.93, 0.82, 0.68, 0.9]),
    standing,
    { outline: 2, crease: 1.5 },
  );
  const stripes = 6;
  for (let nth = 0; nth < stripes; nth += 1) {
    const [a, b] = [(nth / stripes) * wide, ((nth + 1) / stripes) * wide];
    const wash: Wash = nth % 2 === 0 ? cloth : [0.99, 0.98, 0.95, 0.6];
    const manner = {
      isEven: true,
      stuff: 'small',
      level: 2.4,
      rimmed: [false, false, false, false],
    } as const;
    scene.faces.add(
      [at(a, -0.3, low), at(b, -0.3, low), at(b, deep / 2, high), at(a, deep / 2, high)],
      wash,
      standing,
      manner,
    );
    scene.faces.add(
      [at(b, deep + 0.3, low), at(a, deep + 0.3, low), at(a, deep / 2, high), at(b, deep / 2, high)],
      wash,
      standing,
      manner,
    );
    if (nth > 0)
      inkLine(scene.strokes, [at(a, deep / 2, high), at(a, -0.3, low)], standing, {
        width: 1.1,
        level: levelOf(0.5),
      });
  }
  const edge = (from: Place, to: Place, width: number) =>
    inkLine(scene.strokes, [from, to], standing, { width });
  edge(at(0, deep / 2, high), at(wide, deep / 2, high), 2.2);
  edge(at(0, -0.3, low), at(wide, -0.3, low), 2.4);
  edge(at(0, deep / 2, high), at(0, -0.3, low), 2);
  edge(at(wide, deep / 2, high), at(wide, -0.3, low), 2.4);
  edge(at(0, deep + 0.3, low), at(wide, deep + 0.3, low), 1.8);
  edge(at(wide, deep / 2, high), at(wide, deep + 0.3, low), 2);
  for (const a of [0.1, wide - 0.1]) edge(at(a, -0.2, low), at(a, -0.2, 0), 1.8);
}

function pickOf(next: () => number, from: readonly Wash[]): Wash {
  return from[Math.floor(next() * from.length)] as Wash;
}

/** Everybody who is out in the town. */
export function peopleTown(scene: Scene): void {
  const next = chances(43);
  const life: Life = [1300, 1e6];
  let thing = 7000;
  const stand = (u: number, v: number) => {
    figure(scene, inTown(u, v), life, thing);
    thing += 1;
  };
  for (const [u, v] of [
    [-9.5, 76],
    [-4.5, 78.5],
    [0.5, 81],
    [-8, 82.5],
    [41, 54],
    [41.5, 59],
  ] as const) {
    stall(scene, u, v, life, thing);
    thing += 1;
    for (let nth = 0; nth < 3; nth += 1) stand(u - 0.5 + 4 * next(), v - 1.6 - 1.4 * next());
  }
  buildFountain(scene, inTown(-2, 60), [1420, 1e6], thing);
  thing += 1;
  for (let nth = 0; nth < 20; nth += 1) stand(-10 + 54 * next(), 53 + 14 * next());
  for (let nth = 0; nth < 8; nth += 1) stand(6 + 32 * next(), 84 + 9 * next());
  for (let nth = 0; nth < 26; nth += 1) stand(-110 + 220 * next(), 0.5 + 6.5 * next());
  for (let nth = 0; nth < 14; nth += 1) stand(-100 + 200 * next(), 45 + 5 * next());
  for (let nth = 0; nth < 6; nth += 1) {
    figure(scene, onBridge(29 * next(), 3.6 * (next() - 0.5)), life, thing);
    thing += 1;
  }
}
