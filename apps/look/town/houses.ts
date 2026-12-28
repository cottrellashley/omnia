import type { Life, Standing, Sure, Wash } from '../draw/faces.ts';
import { facingOf } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { add, between, long, minus, type Place, times, type Within, within } from '../draw/places.ts';
import { addSolid, boxOf, inkLine, isTowardEye, type Scene, type Side, UNDER_ROOF } from '../draw/solids.ts';
import { type Ink, levelOf, levelOfRow } from '../draw/strokes.ts';

/** What a roof is laid with: its wash, the pen for its small strokes, and how far apart its rows lie. */
export const ROOFS = {
  tile: { wash: [0.968, 0.785, 0.665, 0.95], pen: 'rust', row: 0.38 },
  rose: { wash: [0.975, 0.83, 0.75, 0.9], pen: 'rust', row: 0.38 },
  rust: { wash: [0.925, 0.72, 0.615, 0.95], pen: 'rust', row: 0.38 },
  slate: { wash: [0.77, 0.845, 0.91, 0.95], pen: 'blue', row: 0.34 },
  thatch: { wash: [0.985, 0.89, 0.66, 0.95], pen: 'ochre', row: 0.5 },
  lead: { wash: [0.82, 0.88, 0.9, 0.95], pen: 'blue', row: 0.9 },
} as const satisfies Record<string, { readonly wash: Wash; readonly pen: Ink; readonly row: number }>;

export const WALLS = {
  white: [0.997, 0.99, 0.965, 0.6],
  cream: [0.995, 0.95, 0.82, 0.75],
  ochre: [0.985, 0.88, 0.66, 0.75],
  rose: [0.98, 0.875, 0.82, 0.75],
  stone: [0.965, 0.94, 0.89, 0.8],
  brick: [0.94, 0.79, 0.7, 0.8],
  board: [0.9, 0.81, 0.69, 0.8],
} as const satisfies Record<string, Wash>;

const GLASS: Wash = [0.36, 0.42, 0.52, 1];
const WOOD: Wash = [0.62, 0.46, 0.33, 0.9];
const SHUTTERS: readonly Wash[] = [
  [0.55, 0.68, 0.6, 0.9],
  [0.5, 0.62, 0.74, 0.9],
  [0.74, 0.42, 0.33, 0.9],
];

export interface House {
  /** The left end of its front, for one who stands before it, at the height of the ground. */
  readonly corner: Place;
  /** The way along its front, to the right. */
  readonly along: Place;
  readonly wide: number;
  readonly deep: number;
  /** From the ground to the eaves, and from there to the ridge. */
  readonly walls: number;
  readonly roof: number;
  /**
   * Whether the ridge runs along the street, or a gable looks at it, plain or in steps, or the roof falls to all sides.
   */
  readonly shape: 'eaves' | 'gable' | 'stepped' | 'hipped';
  readonly roofed: keyof typeof ROOFS;
  readonly painted: keyof typeof WALLS;
  readonly storeys: number;
  readonly life: Life;
  readonly thing: number;
  readonly timbered?: boolean;
  readonly dormers?: number;
  readonly chimneys?: number;
  readonly shuttered?: boolean;
  /** Whether goods are lifted into its attic, by a beam over the street. */
  readonly hoist?: boolean;
  readonly age?: number;
  /** The height of the line that stands for the whole row in a wide view, and that this roof comes out of. */
  readonly row?: number;
  /** Whether a house may stand against its left side, and against its right side. No roof hangs over there. */
  readonly against?: readonly [boolean, boolean];
  readonly sure?: Sure;
}

/** From afar a row of houses is one long shape. Its roof line breaks into gables where the picture is this wide. */
export const BREAKS = 1.25;

/** How far a roof reaches out over a wall, in metres. */
const EAVES = 0.4;

/** How far the steps of a gable stand out from its wall, in metres. */
const STEPS_OUT = 0.06;

/** Whether the ridge runs away from the street. A roof that falls to all sides has it along the longer side. */
function isRidgeAcross({ shape, wide, deep }: House): boolean {
  return shape === 'gable' || shape === 'stepped' || (shape === 'hipped' && deep > wide);
}

/** The two ends of the ridge, from the one by the street or on the left. */
function ridgeOf(house: House, at: Within): readonly [Place, Place] {
  const { shape, wide, deep, walls, roof } = house;
  const top = walls + roof;
  const inset = shape === 'hipped' ? 0.46 * Math.min(wide, deep) : 0;
  if (isRidgeAcross(house)) return [at(wide / 2, inset, top), at(wide / 2, deep - inset, top)];
  return [at(inset, deep / 2, top), at(wide - inset, deep / 2, top)];
}

export function buildHouse(scene: Scene, house: House): void {
  const { corner, along, wide, deep, walls, roof, shape, life, thing, painted } = house;
  const next = chances(thing * 7919);
  const at = within(corner, along);
  const top = walls + roof;
  const { age = 0, sure } = house;
  const standing: Standing = { life, thing, rise: [corner[2] - 1.5, top + 2.6], age, ...(sure && { sure }) };
  const wash = WALLS[painted];
  const isGable = shape === 'gable' || shape === 'stepped';
  const crown = (across: number, whole: number) => walls + roof * (1 - Math.abs((2 * across) / whole - 1));
  const frontHigh = (a: number) => (isGable ? crown(a, wide) : walls);
  const sideHigh = (b: number) => (isGable || shape === 'hipped' ? walls : crown(b, deep));

  skirt(scene, at, wide, deep, wash, standing);
  const peaked = (a: Place, b: Place, c: Place, d: Place, peak: Place, isPeaked: boolean): Side => {
    return { corners: isPeaked ? [a, b, c, peak, d] : [a, b, c, d], wash };
  };
  const [p, q, r, s] = [at(0, 0, 0), at(wide, 0, 0), at(wide, deep, 0), at(0, deep, 0)];
  const up = (place: Place): Place => add(place, [0, 0, walls]);
  const facade = peaked(p, q, up(q), up(p), at(wide / 2, 0, top), isGable);
  // The steps of a gable are drawn by themselves.
  const manner = shape === 'stepped' ? { rimmed: [true, true, false, false, true] } : {};
  addSolid(
    scene,
    [
      { ...facade, manner },
      peaked(q, r, up(r), up(q), at(wide, deep / 2, top), shape === 'eaves'),
      peaked(r, s, up(s), up(r), at(wide / 2, deep, top), isGable),
      peaked(s, p, up(p), up(s), at(0, deep / 2, top), shape === 'eaves'),
    ],
    standing,
    {
      outline: 3,
      crease: 2.6,
      foot: corner[2],
      roofed: corner[2] + walls,
      later: house.row === undefined ? 0 : 0.5,
    },
  );
  coverHouse(scene, house, at, standing, next);
  if (shape === 'stepped') stepGable(scene, at, wide, walls, top, wash, standing);

  const front: Within = (a, b, high) => at(a, shape === 'stepped' ? b - STEPS_OUT : b, high);
  const right: Within = (a, b, high) => at(wide - b, a, high);
  const back: Within = (a, b, high) => at(wide - a, deep - b, high);
  const left: Within = (a, b, high) => at(b, deep - a, high);
  if (house.timbered) {
    frame(scene, front, wide, house, frontHigh, standing, next);
    frame(scene, right, deep, house, sideHigh, standing, next);
    frame(scene, back, wide, house, frontHigh, standing, next);
  }
  openings(scene, front, wide, house, true, standing, next);
  openings(scene, right, deep, house, false, standing, next);
  openings(scene, back, wide, house, false, standing, next);
  openings(scene, left, deep, house, false, standing, next);
  if (isGable) attic(scene, front, house, standing);

  for (let nth = 0; nth < (house.chimneys ?? 1); nth += 1) {
    const share = 0.18 + 0.64 * next();
    const [a, b] = isRidgeAcross(house)
      ? [wide / 2 + 0.55, deep * (0.25 + 0.6 * share)]
      : [wide * share, deep / 2 + 0.5];
    chimney(scene, at, a, b, top, standing);
  }
}

/** The walls go a little way into the ground, so that no gap shows where the land falls. */
function skirt(scene: Scene, at: Within, wide: number, deep: number, wash: Wash, standing: Standing): void {
  const manner = { rimmed: [false, false, false, false] } as const;
  const sides: readonly (readonly [number, number])[] = [
    [0, 0],
    [wide, 0],
    [wide, deep],
    [0, deep],
  ];
  for (const [nth, [a, b]] of sides.entries()) {
    const [c, d] = sides[(nth + 1) % 4] as readonly [number, number];
    scene.faces.add([at(a, b, -1.4), at(c, d, -1.4), at(c, d, 0), at(a, b, 0)], wash, standing, manner);
  }
}

type Next = () => number;

/** One side of a roof. */
interface Slope {
  readonly corners: readonly Place[];
  readonly seams?: readonly number[];
  /** The two ends of its lowest row of tiles, and then of the highest one, if its own corners do not say so. */
  readonly courses?: readonly Place[];
}

/**
 * The slopes of a roof that falls to all sides. Where a house stands against it, the roof ends at the top of the wall.
 */
function fallToAllSides(house: House, at: Within, low: number): readonly Slope[] {
  const { wide, deep, walls, against = [false, false] } = house;
  const isAcross = isRidgeAcross(house);
  const [first, last] = ridgeOf(house, at);
  const isFree = (a: number) => !against[a === 0 ? 0 : 1];
  const out = (a: number) => (a === 0 ? -EAVES : wide + EAVES);
  // Where the slope over the street or over the yard meets the one at the side.
  const hip = (a: number, b: number) =>
    isFree(a) ? at(out(a), b === 0 ? -EAVES : deep + EAVES, low) : at(a, b, walls);
  const eave = (a: number, b: number) => at(isFree(a) ? out(a) : a, b === 0 ? -EAVES : deep + EAVES, low);
  const long = (a: number, b: number, ridge: readonly Place[]): Slope => {
    const c = wide - a;
    const [from, to] = [eave(a, b), eave(c, b)];
    const corners = [
      ...(isFree(a) ? [] : [hip(a, b)]),
      from,
      to,
      ...(isFree(c) ? [] : [hip(c, b)]),
      ...ridge,
    ];
    return { corners, courses: [from, to, ...ridge] };
  };
  const side = (a: number, b: number, ridge: readonly Place[]): Slope => {
    return { corners: [hip(a, b), hip(a, deep - b), ...ridge], seams: isFree(a) ? [] : [0] };
  };
  // Two of the slopes reach up to the whole ridge, and the other two to one end of it.
  return [
    long(0, 0, isAcross ? [first] : [last, first]),
    long(wide, deep, isAcross ? [last] : [first, last]),
    side(wide, 0, isAcross ? [last, first] : [last]),
    side(0, deep, isAcross ? [first, last] : [first]),
  ];
}

/** The roof, with what stands on it. */
function coverHouse(scene: Scene, house: House, at: Within, standing: Standing, next: Next): void {
  const { wide, deep, walls, roof, shape, roofed, against = [false, false] } = house;
  const top = walls + roof;
  const isGable = shape === 'gable' || shape === 'stepped';
  const isAcross = isRidgeAcross(house);
  const half = (isAcross ? wide : deep) / 2;
  const [left, right] = against.map((isAgainst) => (isAgainst ? 0 : EAVES)) as [number, number];
  // The eaves hang down as far as the slope takes them.
  const lowAt = (over: number) => walls - (roof * over) / half;
  const low = lowAt(EAVES);
  const out = shape === 'stepped' ? -0.6 : EAVES;
  const full = ROOFS[roofed].wash;
  // Some roofs got little colour, so that no two neighbours are alike.
  const thin = 0.35 + 0.7 * next();
  const wash: Wash = [full[0], full[1], full[2], full[3] * Math.min(1, thin)];
  const slopes: Slope[] = [];
  const [front, back] = [-EAVES, deep + EAVES];
  const [west, east] = [-left, wide + right];
  const seam = (side: 0 | 1, edge: number) => (against[side] ? [edge] : []);
  if (isGable) {
    const [a, b] = [lowAt(left), lowAt(right)];
    slopes.push({
      corners: [at(west, back, a), at(west, -out, a), at(half, -out, top), at(half, back, top)],
      seams: seam(0, 0),
    });
    slopes.push({
      corners: [at(east, -out, b), at(east, back, b), at(half, back, top), at(half, -out, top)],
      seams: seam(1, 0),
    });
  } else if (shape === 'hipped') {
    slopes.push(...fallToAllSides(house, at, low));
  } else {
    const [from, to] = [at(west, half, top), at(east, half, top)];
    slopes.push({
      corners: [at(west, front, low), at(east, front, low), to, from],
      seams: [...seam(0, 3), ...seam(1, 1)],
    });
    slopes.push({
      corners: [at(east, back, low), at(west, back, low), from, to],
      seams: [...seam(0, 1), ...seam(1, 3)],
    });
  }
  const later = house.row === undefined ? 0 : 0.55;
  addSolid(
    scene,
    slopes.map((slope) => ({ ...slope, wash, rows: 0.26 })),
    standing,
    { outline: 3.7, crease: 3, later },
  );
  if (house.row !== undefined) breakOut(scene, house, at, standing, house.row);
  for (const { corners, courses = corners } of slopes) layRoof(scene, courses, roofed, standing, next);
  for (let nth = 0; nth < (house.dormers ?? 0); nth += 1) {
    const middle = (wide * (nth + 1)) / ((house.dormers ?? 0) + 1);
    if (!isAcross) dormer(scene, at, middle, house, standing);
  }
}

/**
 * The line of its roof as it comes out of the line of the whole row: a flat ridge rises to its height, a gable to its
 * peak.
 */
function breakOut(scene: Scene, house: House, at: Within, standing: Standing, row: number): void {
  const { wide, walls } = house;
  const flat = (a: number) => at(a, 4.5, row);
  const line = (from: Place, to: Place, start: Place, end: Place) => {
    const middle = minus(between(start, end, 0.5), between(from, to, 0.5));
    scene.strokes.add({
      ...{
        ...standing,
        from,
        to,
        width: 2.6,
        level: BREAKS,
        retires: BREAKS + 1.3,
        over: 1.4,
        sort: 'plain',
      },
      out: [minus(start, from), middle, minus(end, to)],
    });
  };
  const [first, last] = ridgeOf(house, at);
  if (isRidgeAcross(house)) {
    line(at(0, 0, walls), first, flat(0), flat(wide / 2));
    line(first, at(wide, 0, walls), flat(wide / 2), flat(wide));
    return;
  }
  line(first, last, flat(0), flat(wide));
}

/** Here and there a run of tiles, drawn where the pen felt like it, and mostly near the eaves and the ridge. */
export function layRoof(
  scene: Scene,
  slope: readonly Place[],
  roofed: keyof typeof ROOFS,
  standing: Standing,
  next: Next,
): void {
  const facing = facingOf(slope);
  if (!isTowardEye(facing)) return;
  const { pen, row: step } = ROOFS[roofed];
  const [low, lowTo] = slope as [Place, Place];
  const [highTo, high] = [slope[2] as Place, slope[3] ?? (slope[2] as Place)];
  const tall = long(minus(between(high, highTo, 0.5), between(low, lowTo, 0.5)));
  const rows = Math.floor(tall / step);
  const fine = { sort: 'plain', facing, ink: pen } as const;
  for (let row = 1; row < rows; row += 1) {
    const share = row / rows;
    const [from, to] = [between(low, high, share), between(lowTo, highTo, share)];
    const wide = long(minus(to, from));
    const often = 0.34 + 0.5 * Math.abs(2 * share - 1) ** 1.5;
    for (let a = 0.1 + next(); a < wide - 0.4; ) {
      const run = Math.min(wide - 0.15 - a, 0.9 + 3.4 * next());
      if (next() < often) {
        const place = (along: number) => between(from, to, along / wide);
        const dip = between(place(a + run / 2), low, 0.006);
        inkLine(scene.strokes, [place(a), dip, place(a + run)], standing, {
          ...{ ...fine, width: 1.45 + 0.75 * next(), level: Math.max(levelOf(run), levelOfRow(row, step)) },
        });
        if (roofed === 'thatch' || roofed === 'lead') {
          a += run + 0.5;
          continue;
        }
        // Close by, the joints between single tiles.
        const up = times(minus(high, low), step / tall);
        for (let tile = a + 0.2; tile < a + run; tile += 0.25) {
          if (next() < 0.4) continue;
          inkLine(scene.strokes, [place(tile), add(place(tile), times(up, 0.8))], standing, {
            ...fine,
            width: 1.1,
          });
        }
      }
      a += run + 0.3 + 1.6 * next();
    }
  }
}

function dormer(
  scene: Scene,
  at: Within,
  middle: number,
  { deep, walls, roof, painted, roofed }: House,
  standing: Standing,
): void {
  const [half, tan] = [0.95, roof / (deep / 2)];
  const into = 0.9;
  const low = walls + into * tan;
  const [eaves, top] = [low + 1.35, low + 2.35];
  const back = Math.min(deep / 2, (top - walls) / tan);
  const wash = WALLS[painted];
  const cover = ROOFS[roofed].wash;
  const [a, b] = [middle - half, middle + half];
  addSolid(
    scene,
    [
      {
        corners: [
          at(a, into, low),
          at(b, into, low),
          at(b, into, eaves),
          at(middle, into, top),
          at(a, into, eaves),
        ],
        wash,
      },
      { corners: [at(b, into, low), at(b, back, low), at(b, back, eaves), at(b, into, eaves)], wash },
    ],
    standing,
    { outline: 2.2, crease: 1.8, later: 0.5 },
  );
  const over = 0.2;
  const drop = (0.8 * over) / half;
  addSolid(
    scene,
    [
      {
        corners: [
          at(a - over, back, eaves - drop),
          at(a - over, into - over, eaves - drop),
          at(middle, into - over, top),
          at(middle, back, top),
        ],
        wash: cover,
      },
      {
        corners: [
          at(b + over, into - over, eaves - drop),
          at(b + over, back, eaves - drop),
          at(middle, back, top),
          at(middle, into - over, top),
        ],
        wash: cover,
      },
    ],
    standing,
    { outline: 2.5, crease: 1.8, later: 0.5 },
  );
  opening(
    scene,
    (along, b2, up) => at(along, into + b2, up),
    [middle - 0.42, low + 0.3],
    [middle + 0.42, low + 1.35],
    standing,
    {
      glow: 0,
      isDoor: false,
    },
  );
}

/** A gable that climbs to its peak in steps and stands up over the roof behind it. */
function stepGable(
  scene: Scene,
  at: Within,
  wide: number,
  walls: number,
  top: number,
  wash: Wash,
  standing: Standing,
): void {
  const steps = 4;
  const crest = top + 0.75;
  const thick = 0.45;
  const [run, climb] = [wide / 2 / (steps + 0.5), (crest - walls) / steps];
  const { strokes, faces } = scene;
  for (let step = 0; step < steps; step += 1) {
    const [a, b] = [step * run, wide - step * run];
    const [low, high] = [
      walls - 0.4 + step * climb,
      walls - 0.4 + (step + 1) * climb + (step === steps - 1 ? 0.4 : 0),
    ];
    const y = -STEPS_OUT;
    faces.add([at(a, y, low), at(b, y, low), at(b, y, high), at(a, y, high)], wash, standing, {
      rimmed: [false, true, step === steps - 1, true],
    });
    faces.add(
      [at(b, thick, low), at(a, thick, low), at(a, thick, high), at(b, thick, high)],
      wash,
      standing,
      {
        rimmed: [false, true, step === steps - 1, true],
      },
    );
    faces.add([at(b, y, low), at(b, thick, low), at(b, thick, high), at(b, y, high)], wash, standing);
    faces.add([at(a, thick, low), at(a, y, low), at(a, y, high), at(a, thick, high)], wash, standing);
    for (const [from, to] of [
      [a, a + run],
      [b - run, b],
    ] as const) {
      faces.add(
        [at(from, y, high), at(to, y, high), at(to, thick, high), at(from, thick, high)],
        wash,
        standing,
      );
      inkLine(strokes, [at(from, y, high), at(to, y, high)], standing, { width: 2.5, level: levelOf(climb) });
      inkLine(strokes, [at(from, thick, high), at(to, thick, high)], standing, {
        width: 2,
        level: levelOf(climb * 0.6),
      });
    }
    if (step === steps - 1) {
      inkLine(strokes, [at(a, y, high), at(b, y, high)], standing, { width: 2.8, level: levelOf(climb) });
    }
    inkLine(strokes, [at(a, y, high), at(a, y, low)], standing, { width: 2.4, level: levelOf(climb) });
    inkLine(strokes, [at(b, y, high), at(b, y, low)], standing, { width: 2.8, level: levelOf(climb) });
    inkLine(strokes, [at(b, thick, high), at(b, thick, low + 0.2)], standing, {
      width: 2,
      level: levelOf(climb * 0.6),
    });
  }
}

/** The beams of a timbered wall: posts, rails and braces. */
function frame(
  scene: Scene,
  from: Within,
  length: number,
  { walls, storeys }: House,
  high: (along: number) => number,
  standing: Standing,
  next: Next,
): void {
  const facing = facingOf([from(0, 0, 0), from(1, 0, 0), from(1, 0, 1)]);
  if (!isTowardEye(facing)) return;
  const beam = { facing, sort: 'plain', ink: 'rust', width: 2.7, level: levelOf(1.3), over: 0.2 } as const;
  const tall = walls / storeys;
  const y = -0.05;
  const peak = high(length / 2);
  // How far from the corner of a gable its slope is so high over a rail that the rail does not show through the roof.
  const inFrom = (up: number) => ((up - walls + UNDER_ROOF) / (peak - walls)) * (length / 2);
  for (let storey = 1; storey <= storeys; storey += 1) {
    const isTop = storey === storeys;
    // Under straight eaves nobody can see the uppermost rail.
    if (isTop && peak - walls < 0.1) continue;
    const [up, a] = [storey * tall, isTop ? inFrom(walls) : 0];
    inkLine(scene.strokes, [from(a, y, up), from(length - a, y, up)], standing, {
      ...beam,
      width: 3,
      level: levelOf(tall),
    });
  }
  const bays = Math.max(2, Math.round(length / 1.45));
  const step = length / bays;
  for (let post = 0; post <= bays; post += 1) {
    const a = post * step;
    const head = high(a) - UNDER_ROOF;
    if (head > tall + 0.2) inkLine(scene.strokes, [from(a, y, head), from(a, y, tall)], standing, beam);
    if (post === bays) continue;
    for (let storey = 1; storey < storeys; storey += 1) {
      if (next() > 0.34) continue;
      const [low, up] = [storey * tall, (storey + 1) * tall];
      const isRising = next() < 0.5;
      inkLine(
        scene.strokes,
        [from(isRising ? a : a + step, y, low), from(isRising ? a + step : a, y, up)],
        standing,
        { ...beam, width: 2.2 },
      );
    }
  }
  // The gable has one more rail, and a post under its peak.
  if (peak - walls < 1.5) return;
  const rail = walls + (peak - walls) * 0.48;
  const a = inFrom(rail);
  inkLine(scene.strokes, [from(a, y, rail), from(length - a, y, rail)], standing, beam);
}

/** Windows in rows, and a door. */
function openings(
  scene: Scene,
  from: Within,
  length: number,
  house: House,
  hasDoor: boolean,
  standing: Standing,
  next: Next,
): void {
  if (!isTowardEye(facingOf([from(0, 0, 0), from(1, 0, 0), from(1, 0, 1)]))) return;
  const bays = Math.max(1, Math.round((length - 0.8) / (house.timbered ? 2.1 : 2.4)));
  const tall = house.walls / house.storeys;
  const doorAt = hasDoor ? Math.floor(next() * bays) : -1;
  const shutter = SHUTTERS[house.thing % SHUTTERS.length] as Wash;
  for (let storey = 0; storey < house.storeys; storey += 1) {
    for (let bay = 0; bay < bays; bay += 1) {
      const middle = 0.4 + ((bay + 0.5) / bays) * (length - 0.8);
      const isDoor = storey === 0 && bay === doorAt;
      if (!isDoor && next() < (hasDoor ? 0.05 : 0.42)) continue;
      const half = isDoor ? 0.6 : 0.43;
      const [low, high] = isDoor
        ? [0.02, Math.min(2.25, tall * 0.8)]
        : [(storey + 0.34) * tall, (storey + 0.82) * tall];
      const glow = !isDoor && next() < 0.42 ? 0.7 + 0.3 * next() : 0;
      opening(scene, from, [middle - half, low], [middle + half, high], standing, { glow, isDoor });
      if (!isDoor && house.shuttered) {
        for (const a of [middle - half - 0.46, middle + half + 0.04])
          shutters(scene, from, a, low, high, shutter, standing);
      }
    }
  }
}

function shutters(
  scene: Scene,
  from: Within,
  a: number,
  low: number,
  high: number,
  wash: Wash,
  standing: Standing,
): void {
  const y = -0.07;
  const corners = [
    from(a, y, low),
    from(a + 0.42, y, low),
    from(a + 0.42, y, high),
    from(a, y, high),
  ] as const;
  scene.faces.add(corners, wash, standing, {
    level: 3.4,
    nearer: 0.06,
    rimmed: [false, false, false, false],
  });
  for (const [nth, start] of corners.entries()) {
    const end = corners[(nth + 1) % 4] as Place;
    inkLine(scene.strokes, [start, end], standing, { width: 1.3, level: levelOf(0.5) });
  }
}

/** One hole in a wall, with its frame, its sill and its bars. */
export function opening(
  scene: Scene,
  from: Within,
  [a, low]: readonly [number, number],
  [b, high]: readonly [number, number],
  standing: Standing,
  { glow, isDoor }: { readonly glow: number; readonly isDoor: boolean },
): void {
  const y = -0.03;
  const { faces, strokes } = scene;
  const manner = {
    level: 3,
    nearer: 0.05,
    stuff: isDoor ? 'plain' : 'glass',
    glow,
    rimmed: [false, false, false, false],
  } as const;
  faces.add(
    [from(a, y, low), from(b, y, low), from(b, y, high), from(a, y, high)],
    isDoor ? WOOD : GLASS,
    standing,
    manner,
  );
  const facing = facingOf([from(a, 0, low), from(b, 0, low), from(b, 0, high)]);
  const line = (p: readonly [number, number], q: readonly [number, number], width: number, level: number) => {
    inkLine(strokes, [from(p[0], y, p[1]), from(q[0], y, q[1])], standing, { width, level, facing });
  };
  const size = levelOf(high - low);
  line([a, high], [b, high], 1.9, size);
  line([a, high], [a, low], 1.5, size + 0.2);
  line([b, high], [b, low], 1.2, size + 0.4);
  line([a, low], [b, low], 1.4, size + 0.4);
  if (isDoor) return;
  const middle = (a + b) / 2;
  line([a - 0.13, low - 0.09], [b + 0.13, low - 0.09], 1.6, levelOf(0.4));
  line([middle, high], [middle, low], 1.2, levelOf(0.45));
  line([a, low + 0.62 * (high - low)], [b, low + 0.62 * (high - low)], 1.1, levelOf(0.4));
}

/** The window high in a gable, or the hatch and the beam that goods were lifted by. */
function attic(scene: Scene, from: Within, house: House, standing: Standing): void {
  if (!isTowardEye(facingOf([from(0, 0, 0), from(1, 0, 0), from(1, 0, 1)]))) return;
  const { wide, walls, roof, hoist } = house;
  const middle = wide / 2;
  const half = hoist ? 0.55 : 0.34;
  const [low, high] = [walls + roof * 0.16, walls + roof * (hoist ? 0.55 : 0.42)];
  opening(scene, from, [middle - half, low], [middle + half, high], standing, {
    glow: 0,
    isDoor: hoist === true,
  });
  if (!hoist) return;
  const up = walls + roof * 0.68;
  const end = from(middle, -1.25, up);
  inkLine(scene.strokes, [from(middle, 0, up), end], standing, { width: 2.6, level: levelOf(1) });
  inkLine(scene.strokes, [end, from(middle, -1.2, walls * 0.45)], standing, {
    width: 1.1,
    level: levelOf(0.7),
    sort: 'plain',
  });
}

function chimney(scene: Scene, at: Within, a: number, b: number, top: number, standing: Standing): void {
  const wash = WALLS.brick;
  addSolid(
    scene,
    boxOf(at, [a - 0.42, b - 0.36, top - 1.6], [a + 0.42, b + 0.36, top + 1.05], wash),
    standing,
    {
      ...{ outline: 2.6, crease: 2, later: 0.3 },
    },
  );
  const cap = boxOf(at, [a - 0.52, b - 0.46, top + 1.05], [a + 0.52, b + 0.46, top + 1.25], wash);
  addSolid(
    scene,
    cap.map((side) => ({ ...side, rows: 0 })),
    standing,
    { outline: 2.3, crease: 1.7, later: 0.6 },
  );
}
