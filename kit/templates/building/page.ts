import { sineAndCosine } from '../../../contract/angles.ts';
import { ROOFS } from '../../../contract/buildings.ts';
import { NO_MODEL, STAY_BYTES, STEPS_ACROSS, STEPS_ROUND, type Stays } from '../../../contract/lives.ts';
import type { Facing } from '../../../contract/tilt.ts';
import { bridgeAt } from '../bridge/packed.ts';
import type { StretchOfBridge } from '../bridge/stretch.ts';
import { shapeAt } from '../cover/packed.ts';
import { BYTES_A_FACE, facesForChip, type OnPage, type OnRoofs } from './chip.ts';
import { solidAt } from './packed.ts';
import { areaOf, linesOf, STEP } from './polygon.ts';
import type { Corner, Solid } from './solid.ts';

/*
 * What the chip gets for the buildings and bridges of a page: their faces, and beside the table of the page a second one
 * with a row for each stay. That one says of a building what its faces share. A row takes 16 bytes, the lowest byte of every
 * number first, and `faces.wgsl` reads it on the chip:
 *
 *   2 bytes   how high a floor is and how wide a bay, in steps of 1/32 m
 *   1 byte    its chance
 *   1 byte    the shape of its roof, by its place in ROOFS
 *   4 bytes   where its walls end and where they begin, in the same steps
 *   4 bytes   the way of the longest edge of its plan, to the east and to the north, each from -32,767 to 32,767
 *   2 bytes   how large its plan is, in square metres
 *   2 bytes   how high its roof rises over the walls, in steps of 1/32 m
 *
 * Of a stretch of a bridge it tells the way that this runs. All else is the same for every stretch of one bridge, so that
 * nothing which follows from it changes where two of them meet.
 */
export const BYTES_A_SOLID = 16;

export interface BuildingsForChip {
  readonly faces: Uint8Array<ArrayBuffer>;
  /** How many faces there are, how many of them are seen, and how many stand on roofs. `ChipFaces` tells their order. */
  readonly many: number;
  readonly seen: number;
  readonly onRoofs: OnRoofs;
  /** How far the highest of them reaches over the height that the page counts from, in metres. */
  readonly high: number;
  readonly solids: Uint8Array<ArrayBuffer>;
}

/** Makes all that the chip needs to draw the buildings and bridges of a page, for an eye that sees them from one side for ever. */
export function buildingsForChip(
  { table, shapes }: Pick<Stays, 'table' | 'shapes'>,
  facing: Facing,
): BuildingsForChip {
  const all = [...builtOn(table, shapes)];
  const solids = new Uint8Array((table.length / STAY_BYTES) * BYTES_A_SOLID);
  const into = new DataView(solids.buffer);
  for (const one of all) {
    const at = one.row * BYTES_A_SOLID;
    if ('bridge' in one) writeStretch(into, at, one.bridge);
    else writeSolid(into, at, one.solid);
  }
  const { bytes, seen, onlyShadows, onRoofs } = facesForChip(all, facing);
  return { faces: bytes, many: seen + onlyShadows, seen, onRoofs, high: highestIn(bytes, table), solids };
}

/** The highest corner of all these faces, each counted from the ground under its building. */
function highestIn(faces: Uint8Array<ArrayBuffer>, table: Uint8Array<ArrayBuffer>): number {
  const [corners, rows] = [new Int16Array(faces.buffer), new Uint16Array(faces.buffer)];
  const stays = new DataView(table.buffer, table.byteOffset, table.byteLength);
  let highest = 0;
  for (let face = 0; face < corners.length; face += BYTES_A_FACE / 2) {
    const ground = (stays.getUint32((rows[face + 12] as number) * STAY_BYTES + 24, true) % 2 ** 24) / 512;
    for (const up of [2, 5, 8, 11])
      highest = Math.max(highest, ground + (corners[face + up] as number) * STEP);
  }
  return highest;
}

/**
 * The shapes of a page follow each other in the order of its table. What is a copy of a model has none there. Some of them
 * are not built, but pieces of the cover of the ground, or crowds.
 */
function* builtOn(table: Uint8Array<ArrayBuffer>, shapes: Uint8Array): Generator<OnPage> {
  const told = new DataView(table.buffer, table.byteOffset, table.byteLength);
  let at = 0;
  for (let row = 0; row * STAY_BYTES < table.length; row += 1) {
    if (table[row * STAY_BYTES + 7] !== NO_MODEL) continue;
    const from = at;
    const { isCover, isCrowd, isBridge, next } = shapeAt(shapes, from);
    at = next;
    if (isCover || isCrowd) continue;
    const place = placeOf(told, row * STAY_BYTES);
    if (isBridge) {
      yield { bridge: bridgeAt(shapes, from), row, place };
      continue;
    }
    const { solid, sight } = solidAt(shapes, from);
    yield { solid, sight, row, place };
  }
}

/**
 * Where a building stands in the tile of its page, to its own east and north. A tile counts as far more metres here than
 * it has. So of two buildings the nearer one comes first with all its faces.
 */
function placeOf(told: DataView, at: number): Corner {
  const [across, up] = [4, 8].map((place) => {
    return ((told.getUint32(at + place, true) % STEPS_ACROSS) / STEPS_ACROSS) * 2 ** 24;
  }) as [number, number];
  const [sine, cosine] = sineAndCosine((told.getUint16(at + 20, true) / STEPS_ROUND) * 360);
  return [across * cosine - up * sine, across * sine + up * cosine, 0];
}

function writeSolid(
  into: DataView,
  at: number,
  { plan, floor, bay, chance, roof, height, from }: Solid,
): void {
  const steps = (length: number) => Math.min(65_535, Math.round(length / STEP));
  const [east, north] = longestEdge(plan);
  const area = linesOf(plan).reduce((sum, ring) => sum + areaOf(ring), 0);
  into.setUint8(at, steps(floor));
  into.setUint8(at + 1, steps(bay));
  into.setUint8(at + 2, chance);
  into.setUint8(at + 3, ROOFS.indexOf(roof.shape));
  into.setUint16(at + 4, steps(height), true);
  into.setUint16(at + 6, steps(from), true);
  into.setInt16(at + 8, Math.round(east * 32_767), true);
  into.setInt16(at + 10, Math.round(north * 32_767), true);
  into.setUint16(at + 12, Math.min(65_535, Math.round(Math.abs(area))), true);
  into.setUint16(at + 14, steps(roof.height), true);
}

function writeStretch(into: DataView, at: number, { corners, own, width, chance }: StretchOfBridge): void {
  const [from = [0, 0], to = [0, 0]] = own.map((which) => corners[which]?.at);
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.sqrt(x * x + y * y) || 1;
  into.setUint8(at + 2, chance);
  into.setInt16(at + 8, Math.round((x / long) * 32_767), true);
  into.setInt16(at + 10, Math.round((y / long) * 32_767), true);
  into.setUint16(at + 12, Math.min(65_535, Math.round(width / STEP)), true);
}

/** The way of the longest edge of an outline, with the length 1. */
function longestEdge({ outline }: Solid['plan']): readonly [east: number, north: number] {
  let [far, way]: [number, readonly [number, number]] = [0, [1, 0]];
  for (const [at, from] of outline.entries()) {
    const to = outline[(at + 1) % outline.length] ?? from;
    const [x, y] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.sqrt(x * x + y * y);
    if (length > far) [far, way] = [length, [x / length, y / length]];
  }
  return way;
}
