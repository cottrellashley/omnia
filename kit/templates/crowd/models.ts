import { CROWDS, type NameOfCrowd, type SortOfCrowd } from '../../looks/crowds.ts';
import { barge, boatFromAfar, ferry, greatFerry, sail, tug, yacht } from './boats.ts';
import {
  bus,
  busCloseBy,
  busFromAfar,
  cab,
  carCloseBy,
  carFromAfar,
  carInAStreet,
  lorry,
  lorryFromAfar,
  van,
  vanCloseBy,
  vanFromAfar,
} from './cars.ts';
import {
  type Looks,
  personCloseBy,
  personFromAfar,
  personInAStreet,
  streetLamp,
  streetLampFromAfar,
} from './people.ts';
import { type Colour, type Corner, colourOf, type Face, type Limb, outOf, type Paint } from './shapes.ts';

/*
 * What the chip needs to draw whoever stands or goes along a line, in rows of 16 bytes: four numbers of 32 bits, the lowest
 * byte first. `kit/shaders/files.wgsl` reads them there.
 *
 * First come 66 rows for each sort, in the order of CROWDS. The first of them has four lengths: how long one of that sort is,
 * how wide and how high, in metres, and how strongly it stirs up the water. The second tells of the light that it throws on
 * the ground: where the lamp is, to the right of its middle, ahead of that and over the ground, and how far its beam
 * reaches, in metres. The other 64 are what one of them may be, and chance says which:
 *
 *   three numbers  its shape close by, in a street and from afar: in 20 bits the row of its first face, and in 12 how many
 *                  faces it has
 *   one number     its own paint in three bytes, as the root of how much it throws back of red, green and blue, and then how
 *                  much higher it is than its shape, in steps of 1/256
 *
 * Then come the faces, three rows for each: four corners with three numbers of 16 bits each, in steps of 1/256 m, then the
 * colour of the face in three bytes with what it shows in the fourth, by its place in SHOWN, and the limb that it is part
 * of, by its place in LIMBS, with 8 more where it gets no ink. The last row says which way the thing looks at each corner,
 * in three bytes with signs.
 */

/** So many of one sort may be told apart. */
export const KINDS = 64;
/** The rows of a sort that stand before its kinds. */
export const ABOUT_A_SORT = 2;
const ROWS_A_SORT = ABOUT_A_SORT + KINDS;
const ROWS_A_FACE = 3;
const BYTES_A_ROW = 16;
const STEP = 1 / 256;
/** A colour of a face, or what stands in its place. */
const SHOWN = ['own', 'colour', 'glass', 'white lamp', 'red lamp'] as const;
const LIMBS = [undefined, 'left leg', 'right leg', 'left arm', 'right arm'] as const satisfies readonly (
  | Limb
  | undefined
)[];

/** A thing from close by, as it stands in a street, and from afar. */
type Shape = readonly [close: readonly Face[], street: readonly Face[], afar: readonly Face[]];

/** What one of a sort may be. Of every 64 of them, so many are this. */
interface Kind {
  readonly shape: Shape;
  readonly of64: number;
  readonly paint?: Colour;
  /** How many times as high as its shape it is. */
  readonly high?: number;
}

const same = (faces: readonly Face[], afar = faces): Shape => [faces, faces, afar];

const CAR: Shape = [carCloseBy(), carInAStreet(), carFromAfar()];
const CAB: Shape = [cab(CAR[0]), cab(CAR[1]), CAR[2]];
const VAN: Shape = [vanCloseBy(), van(), vanFromAfar()];
const BUS: Shape = [busCloseBy(), bus(), busFromAfar()];
const WHITE = colourOf('#e4e3de');

/** The paints of private cars, and how many of a hundred have each. Most cars are white, grey or black. */
const PAINTS: readonly (readonly [Colour, number])[] = [
  [[0.74, 0.74, 0.73], 16],
  [[0.7, 0.71, 0.72], 6],
  [[0.018, 0.019, 0.021], 16],
  [[0.03, 0.032, 0.035], 10],
  [[0.1, 0.105, 0.11], 13],
  [[0.24, 0.25, 0.26], 10],
  [[0.4, 0.41, 0.42], 8],
  [[0.03, 0.06, 0.15], 5],
  [[0.05, 0.09, 0.16], 3],
  [[0.25, 0.02, 0.018], 4],
  [[0.17, 0.02, 0.02], 3],
  [[0.06, 0.09, 0.07], 3],
  [[0.32, 0.27, 0.2], 3],
];
/** Every other car is higher than the lowest, as many of them are. */
const HEIGHTS = [1, 1.18, 1, 1.28, 1, 1.18];

/** So many cars of all paints, in their shares. */
function cars(of64: number): readonly Kind[] {
  const all = PAINTS.reduce((sum, [, share]) => sum + share, 0);
  let [before, given] = [0, 0];
  return PAINTS.flatMap(([paint, share]) => {
    before += share;
    const many = Math.round((before / all) * of64) - given;
    given += many;
    return Array.from({ length: many }, (_, at) => {
      return { shape: CAR, of64: 1, paint, high: HEIGHTS[(given + at) % HEIGHTS.length] as number };
    });
  });
}

const VANS: Kind = { shape: VAN, of64: 4, paint: [0.56, 0.56, 0.55] };
/** Nobody looks at the paint of what has none of its own. */
const NONE: Colour = [0, 0, 0];

const BLACK: Colour = [0.011, 0.01, 0.012];
const DENIM: Colour = [0.022, 0.036, 0.075];
const LEATHER: Colour = [0.05, 0.026, 0.014];
/** How the people of a street look, from the lightest skin to the darkest. */
const PEOPLE: readonly Looks[] = [
  {
    skin: [0.5, 0.3, 0.21],
    hair: [0.36, 0.24, 0.11],
    legs: DENIM,
    shoes: LEATHER,
    wears: 'jacket',
    bag: BLACK,
  },
  {
    skin: [0.47, 0.27, 0.18],
    hair: [0.09, 0.042, 0.022],
    hasLongHair: true,
    legs: BLACK,
    shoes: BLACK,
    wears: 'coat',
  },
  {
    skin: [0.42, 0.24, 0.16],
    hair: [0.34, 0.33, 0.32],
    legs: [0.1, 0.1, 0.11],
    shoes: BLACK,
    wears: 'jacket',
  },
  {
    skin: [0.36, 0.2, 0.12],
    hair: BLACK,
    legs: BLACK,
    shoes: [0.55, 0.54, 0.52],
    wears: 'jacket',
    bag: LEATHER,
  },
  {
    skin: [0.27, 0.14, 0.08],
    hair: BLACK,
    hasLongHair: true,
    legs: [0.25, 0.13, 0.075],
    shoes: LEATHER,
    wears: 'dress',
  },
  { skin: [0.15, 0.072, 0.042], hair: BLACK, legs: [0.32, 0.25, 0.17], shoes: LEATHER, wears: 'jacket' },
  { skin: [0.1, 0.048, 0.03], hair: BLACK, legs: DENIM, shoes: [0.5, 0.49, 0.47], wears: 'coat' },
];
/** The colours of what they wear. */
const COATS = [
  [0.02, 0.02, 0.025],
  [0.04, 0.05, 0.09],
  [0.12, 0.12, 0.13],
  [0.45, 0.44, 0.42],
  [0.2, 0.03, 0.03],
  [0.05, 0.09, 0.06],
  [0.3, 0.24, 0.16],
  [0.62, 0.61, 0.59],
  [0.03, 0.035, 0.04],
  [0.1, 0.14, 0.24],
  [0.42, 0.26, 0.04],
] as const satisfies readonly Colour[];
/** The shapes are 1.65 m high, and the people up to 1.88 m. */
const TALL = [1.05, 1, 1.09, 1.03, 1.12, 1.01, 1.07, 1.14] as const;

/** So many people, each with a coat and a height of their own. The three lists have no common measure, so few are alike. */
function people(): readonly Kind[] {
  const shapes = PEOPLE.map(
    (looks): Shape => [personCloseBy(looks), personInAStreet(looks), personFromAfar(looks)],
  );
  return Array.from({ length: KINDS }, (_, at): Kind => {
    return {
      shape: shapes[at % shapes.length] as Shape,
      of64: 1,
      paint: COATS[at % COATS.length] as Colour,
      high: TALL[at % TALL.length] as number,
    };
  });
}

const alone = (shape: Shape, paint?: Colour): readonly Kind[] => [
  { shape, of64: KINDS, ...(paint && { paint }) },
];

/** What each sort looks like. Trees are drawn by themselves. */
const MODELS: Readonly<Record<Exclude<NameOfCrowd, 'broadleaf' | 'conifer'>, readonly Kind[]>> = {
  car: [...cars(KINDS - VANS.of64), VANS],
  'car or cab': [
    { shape: CAB, of64: 11, paint: [0.78, 0.42, 0.02] },
    { shape: BUS, of64: 1, paint: [0.55, 0.58, 0.62] },
    VANS,
    ...cars(KINDS - 12 - VANS.of64),
  ],
  lorry: alone(same(lorry(), lorryFromAfar()), [0.2, 0.05, 0.04]),
  bus: alone(BUS, [0.55, 0.58, 0.62]),
  lamp: alone(same(streetLamp(), streetLampFromAfar())),
  ferry: alone(same(ferry(), boatFromAfar([27, 8], [1.9, 5.4], [WHITE, WHITE, colourOf('#d9d7d0')]))),
  'great ferry': alone(same(greatFerry())),
  tug: alone(
    same(
      tug(),
      boatFromAfar([26, 8.6], [2.1, 5.6], [colourOf('#3a2f2b'), colourOf('#a8452e'), colourOf('#d9d7d0')]),
    ),
  ),
  barge: alone(same(barge())),
  yacht: alone(same(yacht(), boatFromAfar([15, 4.3], [1.5, 2.8], [WHITE, WHITE, WHITE]))),
  sail: alone(same(sail())),
  person: people(),
};

/** Each of the 64 things that one of a sort may be, for every sort. */
const EACH: readonly (readonly Kind[])[] = CROWDS.map(({ name }) => {
  const own: Readonly<Record<string, readonly Kind[]>> = MODELS;
  return (own[name] ?? []).flatMap((kind) => Array.from({ length: kind.of64 }, () => kind));
});

/** What one of them looks like from close by. */
export interface CloseShape {
  readonly faces: readonly Face[];
  /** How many times as high as its faces say it is. */
  readonly high: number;
  /** The least and the most of all its corners: to its right, ahead and up, in metres, whichever way its limbs swing. */
  readonly from: Corner;
  readonly to: Corner;
}

/** No arm and no leg of whoever walks comes further ahead or back than so many metres from where it hangs. */
const SWINGS = 0.6;

const CLOSE_BY: readonly (readonly CloseShape[])[] = EACH.map((kinds) => {
  return kinds.map(({ shape: [faces], high: times = 1 }): CloseShape => {
    // The chip has the height in steps of 1/256.
    const high = 1 + Math.round((times - 1) * 256) / 256;
    const corners = faces.flatMap(({ corners }) => corners);
    const swings = faces.some(({ limb }) => limb) ? SWINGS : 0;
    const end = (which: (...all: readonly number[]) => number, more: number): Corner => {
      const [right, ahead, up] = ([0, 1, 2] as const).map((axis) => which(...corners.map((at) => at[axis])));
      return [right as number, (ahead as number) + more, (up as number) * high];
    };
    return { faces, high, from: end(Math.min, -swings), to: end(Math.max, swings) };
  });
});

/** What somebody looks like from close by, by its place in CROWDS and the number that it has by chance. */
export function closeShapeOf(look: number, chance: number): CloseShape | undefined {
  return CLOSE_BY[look]?.[chance % KINDS];
}

/** How far any of a sort reaches to a side from where it stands, and how high it is at most, in metres. */
export function reachOf(look: number): readonly [aside: number, high: number] {
  const ends = (CLOSE_BY[look] ?? []).flatMap(({ from, to }) => [from, to]);
  return [Math.max(0, ...ends.map(([x, y]) => Math.hypot(x, y))), Math.max(0, ...ends.map(([, , up]) => up))];
}

export interface ModelsForChip {
  readonly rows: Uint8Array<ArrayBuffer>;
  /** How many faces the largest shape of a sort has, by its place in CROWDS: close by, in a street and from afar. */
  readonly most: readonly (readonly [close: number, street: number, afar: number])[];
}

export function modelsForChip(): ModelsForChip {
  const sorts = CROWDS.map((sort: SortOfCrowd, at) => ({ ...sort, kinds: EACH[at] ?? [] }));
  const shapes = new Set(sorts.flatMap(({ kinds }) => kinds.flatMap(({ shape }) => shape)));
  const count = [...shapes].reduce((sum, faces) => sum + faces.length, 0);
  const into = new DataView(
    new ArrayBuffer((CROWDS.length * ROWS_A_SORT + ROWS_A_FACE * count) * BYTES_A_ROW),
  );

  /** The number that stands for each shape: the row of its first face, and how many it has. */
  const told = new Map<readonly Face[], number>();
  let row = CROWDS.length * ROWS_A_SORT;
  for (const faces of shapes) {
    told.set(faces, row + faces.length * 2 ** 20);
    for (const face of faces) {
      writeFace(into, row * BYTES_A_ROW, face);
      row += ROWS_A_FACE;
    }
  }
  for (const [sort, { measures, foam = 0, light, kinds }] of sorts.entries()) {
    const lengths = measures === 'its own' ? [0, 0, 0] : measures;
    const thrown = light ? [...light.lamp, light.beam ?? 0] : [0, 0, 0, 0];
    const first = sort * ROWS_A_SORT * BYTES_A_ROW;
    for (const [at, length] of [...lengths, foam, ...thrown].entries()) {
      into.setFloat32(first + 4 * at, length, true);
    }
    for (const [at, { shape, paint = NONE, high = 1 }] of kinds.entries()) {
      const here = first + (ABOUT_A_SORT + at) * BYTES_A_ROW;
      for (const [far, faces] of shape.entries()) into.setUint32(here + 4 * far, told.get(faces) ?? 0, true);
      writeColour(into, here + 12, paint, Math.round((high - 1) * 256));
    }
  }
  const largest = (kinds: readonly Kind[], far: 0 | 1 | 2) => {
    return Math.max(0, ...kinds.map(({ shape }) => shape[far].length));
  };
  return {
    rows: new Uint8Array(into.buffer),
    most: sorts.map(({ kinds }) => [largest(kinds, 0), largest(kinds, 1), largest(kinds, 2)]),
  };
}

function writeFace(into: DataView, at: number, { corners, paint, limb, round, isPlain }: Face): void {
  for (const [place, number] of corners.flat().entries()) {
    into.setInt16(at + 2 * place, Math.round(number / STEP), true);
  }
  const shown: (typeof SHOWN)[number] = isColour(paint) ? 'colour' : paint;
  writeColour(into, at + 24, isColour(paint) ? paint : NONE, SHOWN.indexOf(shown));
  into.setUint32(at + 28, LIMBS.indexOf(limb) + (isPlain ? 8 : 0), true);
  const flat = outOf(corners);
  for (const [corner, way] of (round ?? [flat, flat, flat, flat]).entries()) {
    const long = Math.hypot(...way);
    for (const [axis, much] of way.entries()) {
      into.setInt8(at + 32 + 3 * corner + axis, Math.round((much / long) * 127));
    }
  }
}

function isColour(paint: Paint): paint is Colour {
  return typeof paint !== 'string';
}

/** A colour as the root of each part, because dark ones need finer steps, and then one byte more. */
function writeColour(into: DataView, at: number, colour: Colour, more: number): void {
  for (const [part, much] of colour.entries()) into.setUint8(at + part, Math.round(Math.sqrt(much) * 255));
  into.setUint8(at + 3, more);
}
