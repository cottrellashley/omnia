import type { Standing, Wash } from '../draw/faces.ts';
import { facingOf } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { add, between, type Place, type Within, within } from '../draw/places.ts';
import { addSolid, boxOf, inkLine, isTowardEye, type Scene, type Side } from '../draw/solids.ts';
import { levelOf } from '../draw/strokes.ts';
import { layRoof, ROOFS, WALLS } from './houses.ts';
import { layStone } from './stone.ts';

const DARK: Wash = [0.4, 0.46, 0.58, 1];
const COPPER: Wash = [0.76, 0.865, 0.85, 0.95];

/** The measures of the church, in metres: its body, its tower and its choir stand in one line along the square. */
export const CHURCH = {
  tower: 8.6,
  nave: 27,
  choir: 9,
  deep: 13,
  walls: 11,
  roof: 9.5,
  high: 27,
  opens: [4.1, 6.9],
} as const;

/** The years in which its parts were begun. */
export const BEGUN = { nave: 1248, tower: 1296, spire: 1352, choir: 1231 } as const;
const STILL_THERE = 1e6;

/** The church, whose long wall looks down on the square. */
export function buildChurch(scene: Scene, corner: Place, along: Place, thing: number): void {
  const at = within(corner, along);
  const next = chances(thing);
  const { tower, nave, choir, deep, walls, roof, high } = CHURCH;
  const part = (life: number, top: number, nth: number): Standing => {
    return { life: [life, STILL_THERE], rise: [corner[2] - 1, top + 2], thing: thing + nth, age: 0 };
  };

  const body = part(BEGUN.nave, walls + roof, 1);
  const [left, right] = [tower - 0.4, tower + nave];
  gabled(scene, at, { from: left, to: right, near: 0, far: deep, walls, roof, foot: corner[2] }, body, next);
  const bays = 5;
  const bay = (nave - 1) / bays;
  for (let nth = 0; nth <= bays; nth += 1)
    buttress(scene, at, tower + 0.5 + nth * bay, walls - 1.4, corner[2], body);
  for (let nth = 0; nth < bays; nth += 1) {
    const middle = tower + 0.5 + (nth + 0.5) * bay;
    if (nth === 1) porch(scene, at, middle, corner[2], body);
    pointed(scene, (a, b, up) => at(a, b, up), middle, 0.85, nth === 1 ? 5.6 : 3.1, 8.4, body, 3);
  }
  // A stroke where the wall steps back, all along it.
  for (const up of [2.4, walls - 0.5]) {
    inkLine(scene.strokes, [at(tower, -0.05, up), at(right, -0.05, up)], body, {
      width: 1.7,
      level: levelOf(2.4),
    });
  }

  const east = part(BEGUN.choir, walls + 4, 2);
  apse(scene, at, right - 0.3, choir, corner[2], east, next);

  const stem = part(BEGUN.tower, high, 3);
  raiseTower(scene, at, corner[2], stem);
  raiseSpire(scene, at, part(BEGUN.spire, high + 26, 4), next);
}

interface Gabled {
  readonly from: number;
  readonly to: number;
  readonly near: number;
  readonly far: number;
  readonly walls: number;
  readonly roof: number;
  readonly foot: number;
}

/** A long body with a steep roof whose ridge runs along it. */
export function gabled(
  scene: Scene,
  at: Within,
  { from, to, near, far, walls, roof, foot }: Gabled,
  standing: Standing,
  next: () => number,
  { wash = WALLS.stone, cover = 'rose' }: { readonly wash?: Wash; readonly cover?: keyof typeof ROOFS } = {},
): void {
  const [middle, top] = [(near + far) / 2, walls + roof];
  const peaked = (a: number, turned: boolean): Side => {
    const [p, q] = turned ? [far, near] : [near, far];
    return {
      corners: [at(a, p, 0), at(a, q, 0), at(a, q, walls), at(a, middle, top), at(a, p, walls)],
      wash,
      rows: 0.3,
    };
  };
  addSolid(
    scene,
    [
      {
        corners: [at(from, near, 0), at(to, near, 0), at(to, near, walls), at(from, near, walls)],
        wash,
        rows: 0.3,
      },
      {
        corners: [at(to, far, 0), at(from, far, 0), at(from, far, walls), at(to, far, walls)],
        wash,
        rows: 0.3,
      },
      peaked(to, false),
      peaked(from, true),
    ],
    standing,
    { outline: 3.6, crease: 3, foot, roofed: foot + walls },
  );
  const out = 0.5;
  const low = walls - (roof * out) / (middle - near);
  const slopes = [
    [
      at(from, near - out, low),
      at(to + out, near - out, low),
      at(to + out, middle, top),
      at(from, middle, top),
    ],
    [
      at(to + out, far + out, low),
      at(from, far + out, low),
      at(from, middle, top),
      at(to + out, middle, top),
    ],
  ];
  addSolid(
    scene,
    slopes.map((corners) => ({ corners, wash: ROOFS[cover].wash, rows: 0.3 })),
    standing,
    { outline: 4.2, crease: 3.4 },
  );
  for (const slope of slopes) layRoof(scene, slope, cover, standing, next);
}

function buttress(
  scene: Scene,
  at: Within,
  middle: number,
  high: number,
  foot: number,
  standing: Standing,
): void {
  const [a, b, near, step] = [middle - 0.42, middle + 0.42, -1.5, -0.8];
  const wash = WALLS.stone;
  const low = high * 0.55;
  addSolid(
    scene,
    [
      { corners: [at(a, near, 0), at(b, near, 0), at(b, near, low), at(a, near, low)], wash },
      { corners: [at(a, near, low), at(b, near, low), at(b, step, low + 1.1), at(a, step, low + 1.1)], wash },
      {
        corners: [
          at(a, step, low + 1.1),
          at(b, step, low + 1.1),
          at(b, step, high - 0.9),
          at(a, step, high - 0.9),
        ],
        wash,
      },
      { corners: [at(a, step, high - 0.9), at(b, step, high - 0.9), at(b, 0, high), at(a, 0, high)], wash },
      { corners: [at(b, near, 0), at(b, 0, 0), at(b, 0, low), at(b, near, low)], wash },
      { corners: [at(b, near, low), at(b, 0, low), at(b, 0, low + 1.1), at(b, step, low + 1.1)], wash },
      {
        corners: [at(b, step, low + 1.1), at(b, 0, low + 1.1), at(b, 0, high), at(b, step, high - 0.9)],
        wash,
      },
      { corners: [at(a, 0, 0), at(a, near, 0), at(a, near, low), at(a, 0, low)], wash },
      {
        corners: [at(a, 0, low + 1.1), at(a, step, low + 1.1), at(a, step, high - 0.9), at(a, 0, high)],
        wash,
      },
    ],
    standing,
    { outline: 2.5, crease: 1.9, foot },
  );
}

/** Places along a curve that is told by its start, its bend and its end. */
function alongBow([start, bend, end]: readonly [Place, Place, Place]): Place[] {
  return [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
    return between(between(start, bend, t), between(bend, end, t), t);
  });
}

/** A pointed window with its bars of stone. */
export function pointed(
  scene: Scene,
  from: Within,
  middle: number,
  half: number,
  low: number,
  high: number,
  standing: Standing,
  lights: number,
): void {
  const facing = facingOf([from(0, 0, 0), from(1, 0, 0), from(1, 0, 1)]);
  if (!isTowardEye(facing)) return;
  const y = -0.04;
  const spring = high - half * 1.5;
  const [a, b] = [middle - half, middle + half];
  /** One side of the pointed arch, from where it springs up to its peak. */
  const bow = (side: number): readonly [Place, Place, Place] => [
    from(middle + side * half, y, spring),
    from(middle + side * half * 0.92, y, spring + (high - spring) * 0.66),
    from(middle, y, high),
  ];
  const [left, right] = [bow(-1), bow(1)];
  const corners = [
    from(a, y, low),
    from(b, y, low),
    ...alongBow(right),
    ...alongBow(left).reverse().slice(1),
  ];
  scene.faces.add(corners, DARK, standing, {
    ...{ level: 2.2, nearer: 0.05, stuff: 'glass', glow: 0.85 },
    rimmed: corners.map(() => false),
  });
  const line = (
    places: readonly [Place, Place] | readonly [Place, Place, Place],
    width: number,
    level: number,
  ) => {
    inkLine(scene.strokes, places, standing, { width, level, facing });
  };
  const size = levelOf(half * 2.4);
  // Close by, one stroke would show its corners, so each side is drawn in two that are joined.
  for (const [start, bend, peak] of [left, right]) {
    const [p, q] = [between(start, bend, 0.5), between(bend, peak, 0.5)];
    const waist = between(p, q, 0.5);
    const pen = { width: 2, level: size, facing };
    inkLine(scene.strokes, [start, p, waist], standing, { ...pen, joined: [false, true] });
    inkLine(scene.strokes, [waist, q, peak], standing, { ...pen, joined: [true, false] });
  }
  line([from(a, y, spring), from(a, y, low)], 1.9, size);
  line([from(b, y, spring), from(b, y, low)], 1.6, size + 0.2);
  line([from(a - 0.15, y, low), from(b + 0.15, y, low)], 2, size);
  for (let nth = 1; nth < lights; nth += 1) {
    const bar = a + (2 * half * nth) / lights;
    line([from(bar, y, spring + 0.2), from(bar, y, low)], 1.2, levelOf((1.6 * half) / lights));
  }
  for (let up = low + 0.8; up < spring; up += 0.8) {
    line([from(a, y, up), from(b, y, up)], 1, levelOf(0.5));
  }
}

function porch(scene: Scene, at: Within, middle: number, foot: number, standing: Standing): void {
  const [a, b, near, high, top] = [middle - 1.7, middle + 1.7, -3, 3.1, 5.2];
  const wash = WALLS.stone;
  addSolid(
    scene,
    [
      {
        corners: [
          at(a, near, 0),
          at(b, near, 0),
          at(b, near, high),
          at(middle, near, top),
          at(a, near, high),
        ],
        wash,
      },
      { corners: [at(b, near, 0), at(b, 0, 0), at(b, 0, high), at(b, near, high)], wash },
      { corners: [at(a, 0, 0), at(a, near, 0), at(a, near, high), at(a, 0, high)], wash },
    ],
    standing,
    { outline: 2.8, crease: 2.3, foot, roofed: foot + high },
  );
  const cover = ROOFS.slate.wash;
  const o = 0.25;
  addSolid(
    scene,
    [
      {
        corners: [
          at(a - o, 0, high - o),
          at(a - o, near - o, high - o),
          at(middle, near - o, top),
          at(middle, 0, top),
        ],
        wash: cover,
      },
      {
        corners: [
          at(b + o, near - o, high - o),
          at(b + o, 0, high - o),
          at(middle, 0, top),
          at(middle, near - o, top),
        ],
        wash: cover,
      },
    ],
    standing,
    { outline: 3, crease: 2.2 },
  );
  pointed(scene, (p, q, up) => at(p, near + q, up), middle, 0.95, 0.05, 3.2, standing, 2);
}

/** The east end, which closes with three sides of an octagon. */
function apse(
  scene: Scene,
  at: Within,
  from: number,
  long: number,
  foot: number,
  standing: Standing,
  next: () => number,
): void {
  const { deep, walls } = CHURCH;
  const [near, far, high, roof] = [1.8, deep - 1.8, walls - 1.6, 6.4];
  const cut = (far - near) * 0.3;
  const to = from + long;
  const ring: readonly (readonly [number, number])[] = [
    [from, near],
    [to - cut, near],
    [to, near + cut],
    [to, far - cut],
    [to - cut, far],
    [from, far],
  ];
  const wash = WALLS.stone;
  const sides: Side[] = [];
  const slopes: Side[] = [];
  const peak = to - cut - (far - near) * 0.24;
  const middle = (near + far) / 2;
  const o = 0.4;
  const wider = ring.map(([a, b]): readonly [number, number] => [
    a === from ? a : a + (a >= to - cut ? o : 0),
    b + (b < middle ? -o : o),
  ]);
  const low = high - 0.5;
  for (let nth = 0; nth < 5; nth += 1) {
    const [[a, b], [c, d]] = [ring[nth], ring[nth + 1]] as [
      readonly [number, number],
      readonly [number, number],
    ];
    sides.push({ corners: [at(a, b, 0), at(c, d, 0), at(c, d, high), at(a, b, high)], wash });
    const [[p, q], [r, s]] = [wider[nth], wider[nth + 1]] as [
      readonly [number, number],
      readonly [number, number],
    ];
    const crest = at(peak, middle, high + roof);
    const rest = at(from, middle, high + roof);
    const corners =
      nth === 0
        ? [at(p, q, low), at(r, s, low), crest, rest]
        : nth === 4
          ? [at(p, q, low), at(r, s, low), rest, crest]
          : [at(p, q, low), at(r, s, low), crest];
    slopes.push({ corners, wash: ROOFS.rose.wash });
    const length = Math.hypot(c - a, d - b);
    const [ux, uy] = [(c - a) / length, (d - b) / length];
    const face: Within = (x, y, up) => at(a + ux * x + uy * y, b + uy * x - ux * y, up);
    // The way into the wall is turned from the way along it, so a place in front of it is counted below nothing.
    const front: Within = (x, y, up) => face(x, -y, up);
    if (nth === 0)
      for (const share of [0.3, 0.74]) pointed(scene, front, length * share, 0.62, 2.8, 7.2, standing, 2);
    else if (nth < 4) pointed(scene, front, length / 2, 0.62, 2.8, 7.2, standing, 2);
  }
  addSolid(scene, sides, standing, { outline: 3, crease: 2.4, foot, roofed: foot + high });
  addSolid(scene, slopes, standing, { outline: 3.6, crease: 2.8 });
  for (const { corners } of slopes) if (corners.length === 4) layRoof(scene, corners, 'rose', standing, next);
}

function raiseTower(scene: Scene, at: Within, foot: number, standing: Standing): void {
  const { tower, deep, high } = CHURCH;
  const near = (deep - tower) / 2 - 1.4;
  const wash = WALLS.stone;
  const base = boxOf(at, [0, near, 0], [tower, near + tower, high], wash).map((side) => ({
    ...side,
    rows: 0.3,
  }));
  addSolid(scene, base, standing, { outline: 4, crease: 3.2, foot });
  // Strokes where the wall steps back. They lie on the wall and end at its corners.
  for (const up of [9.75, 16.5, high - 0.9]) {
    const pen = { width: 2.2, level: levelOf(3.4) };
    const [from, to] = [near - 0.02, near + tower];
    inkLine(scene.strokes, [at(0, from, up), at(tower, from, up)], standing, pen);
    inkLine(scene.strokes, [at(tower + 0.02, from, up), at(tower + 0.02, to, up)], standing, pen);
  }
  const front: Within = (a, b, up) => at(a, near + b, up);
  const right: Within = (a, b, up) => at(tower - b, near + a, up);
  for (const side of [front, right]) {
    for (const middle of [tower * 0.32, tower * 0.68])
      pointed(scene, side, middle, 0.72, 18.6, 24.8, standing, 2);
    pointed(scene, side, tower / 2, 0.42, 10.4, 13.2, standing, 1);
    dial(scene, side, tower / 2, 15, standing);
  }
  pointed(scene, front, tower / 2, 1.1, 0.05, 4.4, standing, 2);
  layStone(
    scene,
    {
      ...{ from: front, left: 0, right: tower, low: 0.25, high: 9.75, middle: CHURCH.opens },
      holes: [[tower / 2 - 1.3, 0, tower / 2 + 1.3, 4.6]],
    },
    standing,
  );
}

/** The face of the clock. */
function dial(scene: Scene, from: Within, middle: number, up: number, standing: Standing): void {
  const facing = facingOf([from(0, 0, 0), from(1, 0, 0), from(1, 0, 1)]);
  const round = 1.05;
  const place = (turn: number, share: number) => {
    return from(middle + Math.sin(turn) * round * share, -0.12, up + Math.cos(turn) * round * share);
  };
  const corners = Array.from({ length: 10 }, (_, nth) => place(-(nth / 10) * 2 * Math.PI, 1));
  scene.faces.add(corners, [0.995, 0.93, 0.74, 0.9], standing, {
    level: 2.4,
    nearer: 0.1,
    glow: 0.5,
    isEven: true,
  });
  for (let nth = 0; nth < 4; nth += 1) {
    const [a, b] = [(nth / 4) * 2 * Math.PI, ((nth + 1) / 4) * 2 * Math.PI];
    const [p, q, r] = [place(a, 1), place((a + b) / 2, 1.41), place(b, 1)];
    inkLine(scene.strokes, [p, q, r], standing, {
      width: 1.9,
      level: levelOf(2),
      facing,
      joined: [true, true],
      sort: 'plain',
    });
  }
  inkLine(scene.strokes, [place(0, 0), place(5.2, 0.62)], standing, {
    width: 1.8,
    level: levelOf(1),
    facing,
    sort: 'plain',
  });
  inkLine(scene.strokes, [place(0, 0), place(1.1, 0.85)], standing, {
    width: 1.5,
    level: levelOf(1),
    facing,
    sort: 'plain',
  });
}

/** An octagon that rises out of the square of the tower to a point, with a small one at each corner. */
function raiseSpire(scene: Scene, at: Within, standing: Standing, next: () => number): void {
  const { tower, deep, high } = CHURCH;
  const near = (deep - tower) / 2 - 1.4;
  const [cx, cy] = [tower / 2, near + tower / 2];
  spire(scene, at, [cx, cy, high], tower * 0.5, 25, standing, next);
  for (const [a, b] of [
    [0.7, near + 0.7],
    [tower - 0.7, near + 0.7],
    [tower - 0.7, near + tower - 0.7],
    [0.7, near + tower - 0.7],
  ] as const) {
    spire(scene, at, [a, b, high], 0.72, 4.6, standing, next);
  }
}

export function spire(
  scene: Scene,
  at: Within,
  [a, b, low]: Place,
  round: number,
  tall: number,
  standing: Standing,
  next: () => number,
  wash: Wash = COPPER,
): void {
  const sides = 8;
  const corner = (nth: number) => {
    const turn = ((nth + 0.5) / sides) * 2 * Math.PI;
    return at(a + Math.sin(turn) * round * 1.08, b - Math.cos(turn) * round * 1.08, low);
  };
  const peak = at(a, b, low + tall);
  const faces: Side[] = Array.from({ length: sides }, (_, nth) => {
    return { corners: [corner(nth), corner(nth + 1), peak], wash, rows: 0.2, shaded: 'blue' };
  });
  addSolid(scene, faces, standing, { outline: tall > 9 ? 3.4 : 2.2, crease: tall > 9 ? 1.7 : 1.1 });
  const top = tall > 9 ? 2.6 : 0.7;
  inkLine(scene.strokes, [add(peak, [0, 0, top]), peak], standing, {
    width: tall > 9 ? 2.4 : 1.6,
    sort: 'plain',
  });
  if (tall < 9) return;
  inkLine(scene.strokes, [add(peak, [-0.8, 0, top * 0.62]), add(peak, [0.8, 0, top * 0.62])], standing, {
    width: 2.1,
    sort: 'plain',
  });
  for (let up = 1.4; up < tall - 3; up += 1.4) {
    const share = 1 - up / tall;
    for (let nth = 0; nth < sides; nth += 1) {
      if (next() < 0.55) continue;
      const [p, q] = [corner(nth), corner(nth + 1)].map((place): Place => {
        const [x, y, z] = place;
        return [peak[0] + (x - peak[0]) * share, peak[1] + (y - peak[1]) * share, z + up];
      }) as [Place, Place];
      const facing = facingOf([corner(nth), corner(nth + 1), peak]);
      if (isTowardEye(facing))
        inkLine(scene.strokes, [p, q], standing, {
          width: 1.3,
          ink: 'blue',
          facing,
          sort: 'plain',
          level: levelOf(1.2),
        });
    }
  }
}
