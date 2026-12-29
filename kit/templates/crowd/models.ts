import { CROWDS, type SortOfCrowd } from '../../looks/crowds.ts';
import { KINDS, type Kind, kindsOf, NONE } from './kinds.ts';
import { type Colour, type Corner, type Face, type Limb, outOf, type Paint } from './shapes.ts';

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

/** The rows of a sort that stand before its kinds. */
export const ABOUT_A_SORT = 2;
const ROWS_A_SORT = ABOUT_A_SORT + KINDS;
const ROWS_A_FACE = 3;
const BYTES_A_ROW = 16;
const STEP = 1 / 256;
/** A colour of a face, or what stands in its place. */
const SHOWN = ['own', 'colour', 'glass', 'white lamp', 'red lamp'] as const;
const LIMBS = [
  undefined,
  'left leg',
  'right leg',
  'left arm',
  'right arm',
  'first pair',
  'second pair',
] as const satisfies readonly (Limb | undefined)[];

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

/** The least and the most of all corners of some faces: to the right, ahead and up. */
function endsOf(faces: readonly Face[]): readonly [least: Corner, most: Corner] {
  const [least, most] = [new Array<number>(3).fill(Infinity), new Array<number>(3).fill(-Infinity)];
  for (const { corners } of faces) {
    for (const corner of corners) {
      for (let axis = 0; axis < 3; axis += 1) {
        const at = corner[axis] as number;
        if (at < (least[axis] as number)) least[axis] = at;
        if (at > (most[axis] as number)) most[axis] = at;
      }
    }
  }
  return [least as unknown as Corner, most as unknown as Corner];
}

/** What each of the 64 of a sort looks like from close by. */
function madeCloseBy(look: number): readonly CloseShape[] {
  // Many of a sort have the same shape.
  const ends = new Map<readonly Face[], readonly [least: Corner, most: Corner]>();
  return kindsOf(look).map(({ shape: [faces], high: times = 1 }): CloseShape => {
    // The chip has the height in steps of 1/256.
    const high = 1 + Math.round((times - 1) * 256) / 256;
    const [least, most] = ends.get(faces) ?? endsOf(faces);
    ends.set(faces, [least, most]);
    const swings = faces.some(({ limb }) => limb) ? SWINGS : 0;
    return {
      faces,
      high,
      from: [least[0], least[1] - swings, least[2] * high],
      to: [most[0], most[1] + swings, most[2] * high],
    };
  });
}

/** Those of every sort that somebody has asked for. */
const CLOSE_BY = new Map<number, readonly CloseShape[]>();

function closeBy(look: number): readonly CloseShape[] {
  const all = CLOSE_BY.get(look) ?? madeCloseBy(look);
  CLOSE_BY.set(look, all);
  return all;
}

/** What somebody looks like from close by, by its place in CROWDS and the number that it has by chance. */
export function closeShapeOf(look: number, chance: number): CloseShape | undefined {
  return closeBy(look)[chance % KINDS];
}

/** How far any of a sort reaches to a side from where it stands, and how high it is at most, in metres. */
export function reachOf(look: number): readonly [aside: number, high: number] {
  const ends = closeBy(look).flatMap(({ from, to }) => [from, to]);
  return [Math.max(0, ...ends.map(([x, y]) => Math.hypot(x, y))), Math.max(0, ...ends.map(([, , up]) => up))];
}

export interface ModelsForChip {
  readonly rows: Uint8Array<ArrayBuffer>;
  /** How many faces the largest shape of a sort has, by its place in CROWDS: close by, in a street and from afar. */
  readonly most: readonly (readonly [close: number, street: number, afar: number])[];
}

/**
 * All shapes, ready for the chip. They take a tenth of a second to make, so between two sorts it waits for `rest`, in which
 * a picture can go by.
 */
export async function modelsForChip(rest: () => Promise<void>): Promise<ModelsForChip> {
  const about = new DataView(new ArrayBuffer(CROWDS.length * ROWS_A_SORT * BYTES_A_ROW));
  const faces: DataView<ArrayBuffer>[] = [];
  const most: (readonly [number, number, number])[] = [];
  /** The number that stands for each shape: the row of its first face, and how many it has. */
  const told = new Map<readonly Face[], number>();
  let row = CROWDS.length * ROWS_A_SORT;
  for (const [sort, { measures, foam = 0, light }] of (CROWDS as readonly SortOfCrowd[]).entries()) {
    const lengths = measures === 'its own' ? [0, 0, 0] : measures;
    const thrown = light ? [...light.lamp, light.beam ?? 0] : [0, 0, 0, 0];
    const first = sort * ROWS_A_SORT * BYTES_A_ROW;
    for (const [at, length] of [...lengths, foam, ...thrown].entries()) {
      about.setFloat32(first + 4 * at, length, true);
    }
    const kinds = kindsOf(sort);
    for (const [at, { shape, paint = NONE, high = 1 }] of kinds.entries()) {
      const here = first + (ABOUT_A_SORT + at) * BYTES_A_ROW;
      for (const [far, all] of shape.entries()) {
        const number = told.get(all) ?? row + all.length * 2 ** 20;
        if (!told.has(all)) {
          told.set(all, number);
          faces.push(facesForChip(all));
          row += ROWS_A_FACE * all.length;
        }
        about.setUint32(here + 4 * far, number, true);
      }
      writeColour(about, here + 12, paint, Math.round((high - 1) * 256));
    }
    most.push([largest(kinds, 0), largest(kinds, 1), largest(kinds, 2)]);
    await rest();
  }
  const rows = new Uint8Array(row * BYTES_A_ROW);
  let at = 0;
  for (const { buffer } of [about, ...faces]) {
    rows.set(new Uint8Array(buffer), at);
    at += buffer.byteLength;
  }
  return { rows, most };
}

function largest(kinds: readonly Kind[], far: 0 | 1 | 2): number {
  return Math.max(0, ...kinds.map(({ shape }) => shape[far].length));
}

function facesForChip(faces: readonly Face[]): DataView<ArrayBuffer> {
  const into = new DataView(new ArrayBuffer(faces.length * ROWS_A_FACE * BYTES_A_ROW));
  for (const [at, face] of faces.entries()) writeFace(into, at * ROWS_A_FACE * BYTES_A_ROW, face);
  return into;
}

function writeFace(into: DataView, at: number, { corners, paint, limb, round, isPlain }: Face): void {
  for (let place = 0; place < 12; place += 1) {
    const corner = corners[Math.floor(place / 3)] as Corner;
    into.setInt16(at + 2 * place, Math.round((corner[place % 3] as number) / STEP), true);
  }
  const shown: (typeof SHOWN)[number] = isColour(paint) ? 'colour' : paint;
  writeColour(into, at + 24, isColour(paint) ? paint : NONE, SHOWN.indexOf(shown));
  into.setUint32(at + 28, LIMBS.indexOf(limb) + (isPlain ? 8 : 0), true);
  const flat = round ? undefined : outOf(corners);
  for (let corner = 0; corner < 4; corner += 1) {
    const way = flat ?? ((round as Face['corners'])[corner] as Corner);
    const long = Math.hypot(way[0], way[1], way[2]);
    for (let axis = 0; axis < 3; axis += 1) {
      into.setInt8(at + 32 + 3 * corner + axis, Math.round(((way[axis] as number) / long) * 127));
    }
  }
}

function isColour(paint: Paint): paint is Colour {
  return typeof paint !== 'string';
}

/** A colour as the root of each part, because dark ones need finer steps, and then one byte more. */
function writeColour(into: DataView, at: number, colour: Colour, more: number): void {
  for (let part = 0; part < 3; part += 1) {
    into.setUint8(at + part, Math.round(Math.sqrt(colour[part] as number) * 255));
  }
  into.setUint8(at + 3, more);
}
