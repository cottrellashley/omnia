import type { Offset } from '../../../contract/plane.ts';
import { axesOnGround, type Facing } from '../../../contract/tilt.ts';
import { facesOf } from './faces.ts';
import { type Sight, solidAt } from './packed.ts';
import { linesOf, STEP } from './polygon.ts';
import { type Corner, type Face, SORTS_OF_FACE, type Solid } from './solid.ts';

/*
 * The faces of all buildings of a page, as the chip takes them. Each face is 32 bytes, with the lowest byte of every number
 * first:
 *
 *   24 bytes   four corners, each to the east, to the north and up from the place of its building, in steps of 1/32 m as
 *              whole numbers with a sign. A face of three corners gives its last one twice.
 *   2 bytes    which building of the page it belongs to
 *   1 byte     what it is: its place in SORTS_OF_FACE
 *   1 byte     for a wall with windows, how many bays its whole edge has
 *   2 bytes    for a wall, how high what stands opposite rises and how far off that is, as `lengthOf` reads them. For a
 *              roof and what stands on it, how much sky it sees from 0 to 255, and 0.
 *   2 bytes    for a wall, where on its edge it begins and ends, from 0 to 255. A gable stands in two pieces, and its
 *              windows go on from one to the next.
 *
 * So a building may reach 1,023 m from its place, and stand 1,023 m high.
 */
export const BYTES_A_FACE = 32;

export interface ChipFaces {
  /** The faces that the one angle sees, from the nearest to the eye to the furthest, and then those that it never sees. */
  readonly bytes: Uint8Array;
  readonly seen: number;
  /** Those that are never seen are there only for the shadows that they throw. */
  readonly onlyShadows: number;
  /** The buildings of the page, in the order of its table. */
  readonly solids: readonly Solid[];
}

/** A wall shorter than this share of a bay has no room for a window. */
const ROOM = 0.62;

/**
 * Makes the faces out of the solids of a page, which follow each other as `bytesOf` writes them. Which face is nearer to
 * the eye depends on where each building stands, so `placeOf` says that for each, with how high the ground lies there.
 */
export function facesForChip(
  block: Uint8Array,
  facing: Facing,
  placeOf: (building: number) => Corner,
): ChipFaces {
  const { toward } = axesOnGround(facing);
  const solids: Solid[] = [];
  const rows = new Rows();
  for (let at = 0; at < block.length; ) {
    const { solid, sight, next } = solidAt(block, at);
    const building = solids.length;
    if (building > 65_535)
      throw new Error('A page holds 65,536 buildings at most. Cut the ground into more tiles.');
    solids.push(solid);
    const place = placeOf(building);
    const lengths = lengthsOf(solid);
    for (const face of facesOf(solid)) {
      const isSeen = isInSight(face, sight) && facesTheEye(face, toward);
      // Light that comes in through a roof that is left out still meets a wall from behind.
      if (!isSeen && (face.sort === 'deck' || face.sort === 'rim')) continue;
      rows.add(face, building, nearness(face, place, toward), isSeen, sight, solid, lengths);
    }
    at = next;
  }
  return { ...rows.sorted(), solids };
}

/** How long each edge of a plan is, and where it begins. */
function lengthsOf({ plan }: Solid): readonly { from: Offset; length: number }[] {
  return linesOf(plan).flatMap((ring) => {
    return ring.map((from, at) => {
      const to = ring[(at + 1) % ring.length] as Offset;
      const [x, y] = [to[0] - from[0], to[1] - from[1]];
      return { from, length: Math.sqrt(x * x + y * y) };
    });
  });
}

/** Whether a face looks toward the eye, which lies the same way from everything on the ground. */
function facesTheEye({ corners }: Face, [x, y, up]: Corner): boolean {
  const [a, b, c] = corners as [Corner, Corner, Corner];
  // A face that ends in a point may have two corners in one place, so the diagonal is the surer way.
  const last = corners[3] ?? c;
  const [uX, uY, uZ] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const [vX, vY, vZ] = [last[0] - b[0], last[1] - b[1], last[2] - b[2]];
  return x * (uY * vZ - uZ * vY) + y * (uZ * vX - uX * vZ) + up * (uX * vY - uY * vX) > 0;
}

function isInSight({ edge }: Face, { walls, roof }: Sight): boolean {
  return edge === undefined ? roof !== undefined : walls[edge]?.look !== 'unseen';
}

/** How near a face is to the eye, in the middle of its four corners. Only which of two is nearer has a meaning. */
function nearness({ corners }: Face, place: Corner, [x, y, up]: Corner): number {
  let sum = 0;
  for (let at = 0; at < 4; at += 1) {
    const corner = cornerOf(corners, at);
    sum += (corner[0] * x + corner[1] * y + corner[2] * up) / 4;
  }
  return sum + place[0] * x + place[1] * y + place[2] * up;
}

/** One of four corners. A face of three has its last one twice. */
function cornerOf(corners: Face['corners'], at: number): Corner {
  return (corners[at] ?? corners[2]) as Corner;
}

/** Faces that come one by one, and go out in order. */
class Rows {
  private numbers = new Int16Array(16 * 1024);
  private readonly near: number[] = [];
  private readonly seen: boolean[] = [];

  add(
    { sort, corners, edge }: Face,
    building: number,
    near: number,
    isSeen: boolean,
    { walls, roof = 0 }: Sight,
    { floor, bay }: Solid,
    edges: ReturnType<typeof lengthsOf>,
  ): void {
    const row = this.near.length;
    this.near.push(near);
    this.seen.push(isSeen);
    if ((row + 1) * 16 > this.numbers.length) {
      const wider = new Int16Array(this.numbers.length * 2);
      wider.set(this.numbers);
      this.numbers = wider;
    }
    for (let at = 0; at < 4; at += 1) {
      const corner = cornerOf(corners, at);
      for (const axis of [0, 1, 2] as const) {
        this.numbers[16 * row + 3 * at + axis] = Math.max(
          -32_767,
          Math.min(32_767, Math.round(corner[axis] / STEP)),
        );
      }
    }
    const bytes = new Uint8Array(this.numbers.buffer, 32 * row + 24, 8);
    bytes[0] = building % 256;
    bytes[1] = Math.floor(building / 256);
    const wall = edge === undefined ? undefined : walls[edge];
    if (edge === undefined || wall === undefined) {
      bytes[2] = SORTS_OF_FACE.indexOf(sort);
      bytes[4] = roof;
      return;
    }
    const { from, length } = edges[edge] as { from: Offset; length: number };
    const hasWindows = floor > 0 && bay > 0 && wall.look !== 'bare' && length >= ROOM * bay;
    bytes[2] = SORTS_OF_FACE.indexOf(hasWindows ? 'wall' : 'bare wall');
    bytes[3] = hasWindows ? Math.min(255, Math.max(1, Math.round(length / bay))) : 0;
    bytes[4] = wall.rise;
    bytes[5] = wall.gap;
    for (const at of [0, 1] as const) {
      const [x, y] = corners[at] as Corner;
      const far = Math.sqrt((x - from[0]) ** 2 + (y - from[1]) ** 2);
      bytes[6 + at] = Math.min(255, Math.round((255 * far) / length));
    }
  }

  sorted(): { bytes: Uint8Array; seen: number; onlyShadows: number } {
    const { near, seen, numbers } = this;
    const count = near.length;
    const order = Uint32Array.from({ length: count }, (_, row) => row);
    order.sort((one, other) => {
      const first = Number(seen[other]) - Number(seen[one]);
      return first || (near[other] as number) - (near[one] as number) || one - other;
    });
    const bytes = new Int16Array(16 * count);
    for (const [at, row] of order.entries()) bytes.set(numbers.subarray(16 * row, 16 * row + 16), 16 * at);
    const inSight = seen.filter(Boolean).length;
    return { bytes: new Uint8Array(bytes.buffer), seen: inSight, onlyShadows: count - inSight };
  }
}
