import type { Offset } from '../../../contract/plane.ts';
import { axesOnGround, type Facing } from '../../../contract/tilt.ts';
import { facesOf } from './faces.ts';
import type { Sight } from './packed.ts';
import { linesOf, STEP } from './polygon.ts';
import { type Corner, type Face, SORTS_OF_FACE, type Solid } from './solid.ts';

/*
 * The faces of all buildings of a page, as the chip takes them. `faces.wgsl` reads them there. Each face is 32 bytes, with
 * the lowest byte of every number first:
 *
 *   24 bytes   four corners, each to the east, to the north and up from the place of its building, in steps of 1/32 m as
 *              whole numbers with a sign. A face of three corners gives its last one twice.
 *   2 bytes    the row of its building in the table of the page
 *   1 byte     what it is: its place in SORTS_OF_FACE
 *   1 byte     for a wall with windows, how many bays its whole edge has
 *   2 bytes    for a wall, how high what stands opposite rises and how far off that is, as `lengthOf` reads them. For a
 *              roof and what stands on it, how much sky it sees from 0 to 255, and 0.
 *   2 bytes    for a wall, where on its edge it begins and ends, from 0 to 255. A gable stands in two pieces, and its
 *              windows go on from one to the next. For a flat roof with a painted rim, along which sides that stands, and how
 *              high, in steps of 1/32 m. For what stands on a roof, how high the walls under it end, in the same steps.
 *
 * So a building may reach 1,023 m from its place, and stand 1,023 m high.
 */
export const BYTES_A_FACE = 32;

/** A building of a page. */
export interface OnPage {
  readonly solid: Solid;
  readonly sight: Sight;
  /** Its row in the table of the page. */
  readonly row: number;
  /** Where it stands, against the others of the page. Which face is nearer to the eye goes by it. */
  readonly place: Corner;
}

export interface ChipFaces {
  /**
   * The faces of what stands on roofs come before all others, so that somebody who is far off can leave them out: first
   * those that the one angle never sees, and then those that it sees. After them come the others that it sees, and last the
   * others that it never does. Each of the four begins with the nearest to the eye and ends with the furthest.
   */
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** How many of all of them are seen, and how many are there only for the shadows that they throw. */
  readonly seen: number;
  readonly onlyShadows: number;
  readonly onRoofs: OnRoofs;
}

/** How many faces what stands on roofs has, and how many of those are seen. */
export interface OnRoofs {
  readonly seen: number;
  readonly all: number;
}

/**
 * What stands on roofs comes out where something of this size does, in metres. So nobody pays for it who sees a whole
 * city, where it would be a pixel or two.
 */
export const SIZE_ON_ROOFS = 7.5;

/** A wall shorter than this share of a bay has no room for a window. */
const ROOM = 0.62;

/** Makes the faces of the buildings of a page. */
export function facesForChip(buildings: Iterable<OnPage>, facing: Facing): ChipFaces {
  const { toward } = axesOnGround(facing);
  const rows = new Rows();
  for (const { solid, sight, row, place } of buildings) {
    const lengths = lengthsOf(solid);
    for (const face of facesOf(solid)) {
      const isSeen = isInSight(face, sight) && facesTheEye(face, toward);
      // Light that comes in through a roof that is left out still meets a wall from behind.
      if (!isSeen && (face.sort === 'deck' || face.sort === 'rim')) continue;
      rows.add(face, row, nearness(face, place, toward), isSeen, sight, solid, lengths);
    }
  }
  return rows.sorted();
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
  private readonly turns: number[] = [];

  add(
    { sort, corners, edge, rim }: Face,
    building: number,
    near: number,
    isSeen: boolean,
    { walls, roof = 0 }: Sight,
    { floor, bay, height }: Solid,
    edges: ReturnType<typeof lengthsOf>,
  ): void {
    const row = this.near.length;
    const isOnRoof = sort === 'unit' || sort === 'tank';
    this.near.push(near);
    this.turns.push(isOnRoof ? (isSeen ? 1 : 0) : isSeen ? 2 : 3);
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
      if (rim) [bytes[6], bytes[7]] = [rim.sides, Math.round(rim.high / STEP)];
      if (isOnRoof) this.numbers[16 * row + 15] = Math.round(height / STEP);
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

  sorted(): ChipFaces {
    const { near, turns, numbers } = this;
    const count = near.length;
    const order = Uint32Array.from({ length: count }, (_, row) => row);
    order.sort((one, other) => {
      const first = (turns[one] as number) - (turns[other] as number);
      return first || (near[other] as number) - (near[one] as number) || one - other;
    });
    const bytes = new Int16Array(16 * count);
    for (const [at, row] of order.entries()) bytes.set(numbers.subarray(16 * row, 16 * row + 16), 16 * at);
    const [hidden, seen, others] = [0, 1, 2].map((turn) => turns.filter((own) => own === turn).length) as [
      number,
      number,
      number,
    ];
    return {
      bytes: new Uint8Array(bytes.buffer),
      seen: seen + others,
      onlyShadows: count - seen - others,
      onRoofs: { seen, all: hidden + seen },
    };
  }
}
