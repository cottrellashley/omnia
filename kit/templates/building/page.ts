import { sineAndCosine } from '../../../contract/angles.ts';
import { ROOFS } from '../../../contract/buildings.ts';
import { NO_MODEL, STAY_BYTES, STEPS_ACROSS, STEPS_ROUND, type Stays } from '../../../contract/lives.ts';
import type { Facing } from '../../../contract/tilt.ts';
import { bridgeAt } from '../bridge/packed.ts';
import type { StretchOfBridge } from '../bridge/stretch.ts';
import { shapeAt } from '../cover/packed.ts';
import { BYTES_A_FACE, facesForChip, type OnPage } from './chip.ts';
import { type Dress, dressIn, hasOwnDates, isMeadow, slopingIn } from './dress.ts';
import { solidAt } from './packed.ts';
import { STEP } from './polygon.ts';
import { areaOfPlan, rowsOn } from './rows.ts';
import type { Corner, Solid } from './solid.ts';

/*
 * What the chip gets for the buildings and bridges of a page: their faces, and beside the table of the page a second one
 * with the same row numbers. It ends at the last building or bridge. A row takes 16 bytes, the lowest byte of every
 * number first, and `faces.wgsl` reads it on the chip:
 *
 *   1 byte    how high a floor is, in steps of 1/32 m
 *   1 byte    how deep a row of houses is on it, in halves of a metre, or 0 where there is none
 *   1 byte    its chance
 *   1 byte    the shape of its roof, by its place in ROOFS, and in the upper half how much slopes of the roofs on it, from 0
 *             to 15
 *   4 bytes   where its walls end and where they begin, in steps of 1/32 m
 *   4 bytes   the way of the longest edge of its plan, to the east and to the north, each from -32,767 to 32,767
 *   2 bytes   how large its plan is, in square metres
 *   2 bytes   how high its roof rises over the walls, in steps of 1/32 m. Of a level roof, where the middle of the rows of
 *             houses lies, in the same steps, and in the lowest bit whether their number is odd
 *
 * The rows are those of `rows.ts`. They mean something only where a solid stands for several houses. A page does not say
 * whether its solids do, so each with a level roof has them, unless grass grows on that.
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
  readonly onRoofs: number;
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
  // builtOn walks the table in order. Only faces read a solid, by the original row of the building or bridge.
  const rows = (all.at(-1)?.row ?? -1) + 1;
  const solids = new Uint8Array(rows * BYTES_A_SOLID);
  for (const one of all) {
    const row =
      'bridge' in one ? rowOfStretch(one.bridge) : rowOfSolid(one.solid, dressIn(ownOf(table, one.row)));
    solids.set(row, one.row * BYTES_A_SOLID);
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
    yield { solid, sight, row, place, changesHeight: hasOwnDates(ownOf(table, row)) };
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

/** The bytes of a stay that are its dress. */
function ownOf(table: Uint8Array<ArrayBuffer>, row: number): Uint8Array {
  return table.subarray(row * STAY_BYTES + 27, (row + 1) * STAY_BYTES);
}

/** The row of a solid that has some dress. */
export function rowOfSolid(
  { plan, floor, chance, roof, height, from }: Solid,
  dress: Pick<Dress, 'roofColour'>,
): Uint8Array {
  const into = new DataView(new ArrayBuffer(BYTES_A_SOLID));
  const steps = (length: number) => Math.min(65_535, Math.round(length / STEP));
  const [east, north] = longestEdge(plan);
  into.setUint8(0, steps(floor));
  into.setUint8(2, chance);
  into.setUint8(3, ROOFS.indexOf(roof.shape));
  into.setUint16(4, steps(height), true);
  into.setUint16(6, steps(from), true);
  into.setInt16(8, Math.round(east * 32_767), true);
  into.setInt16(10, Math.round(north * 32_767), true);
  into.setUint16(12, Math.min(65_535, Math.round(areaOfPlan(plan))), true);
  into.setUint16(14, steps(roof.height), true);
  if (roof.shape === 'flat' && !isMeadow(dress)) {
    const slopes = slopingIn(dress);
    const { many, deep, middle } = rowsOn(plan, [east, north], slopes);
    into.setUint8(1, Math.min(255, Math.max(1, Math.round(2 * deep))));
    into.setUint8(3, 16 * Math.round(15 * slopes));
    into.setInt16(14, 2 * Math.round(middle / STEP / 2) + (many % 2), true);
  }
  return new Uint8Array(into.buffer);
}

function rowOfStretch({ corners, own, width, chance }: StretchOfBridge): Uint8Array {
  const into = new DataView(new ArrayBuffer(BYTES_A_SOLID));
  const [from = [0, 0], to = [0, 0]] = own.map((which) => corners[which]?.at);
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.sqrt(x * x + y * y) || 1;
  into.setUint8(2, chance);
  into.setInt16(8, Math.round((x / long) * 32_767), true);
  into.setInt16(10, Math.round((y / long) * 32_767), true);
  into.setUint16(12, Math.min(65_535, Math.round(width / STEP)), true);
  return new Uint8Array(into.buffer);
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
