import type { Offset } from '../../../contract/plane.ts';
import { axesOnGround, type Facing } from '../../../contract/tilt.ts';
import { type FaceOfBridge, madeOfBridge, PAINTS, type Rod } from '../bridge/faces.ts';
import type { StretchOfBridge } from '../bridge/stretch.ts';
import { facesOf } from './faces.ts';
import type { Sight } from './packed.ts';
import { linesOf, STEP } from './polygon.ts';
import { type Corner, type Face, SORTS_OF_FACE, type Solid } from './solid.ts';

/*
 * The faces of all buildings and bridges of a page, as the chip takes them. `faces.wgsl` reads them there. Each face is 32
 * bytes, with the lowest byte of every number first:
 *
 *   24 bytes   four corners, each to the east, to the north and up from the place of its building, in steps of 1/32 m as
 *              whole numbers with a sign. A face of three corners gives its last one twice.
 *   2 bytes    the row of its building in the table of the page
 *   1 byte     what it is: its place in SORTS_OF_FACE
 *   1 byte     for a wall with windows, how many bays its whole edge has. The deck of a bridge and the paths beside it have
 *              one, and a roof has none.
 *   2 bytes    for a wall, how high what stands opposite rises and how far off that is, as `lengthOf` reads them. For a
 *              roof and what stands on it, how much sky it sees from 0 to 255, and 0.
 *   2 bytes    for a wall and for a deck, where on its edge it begins and ends, from 0 to 255. A gable stands in two
 *              pieces, and its windows go on from one to the next. For a flat roof with a painted rim, along which sides that
 *              stands, and how high, in steps of 1/32 m. For what stands on a roof, how high the walls under it end, in the
 *              same steps.
 *
 * So a building may reach 1,023 m from its place, and stand 1,023 m high.
 *
 * A cable or a rail of a bridge is a face too, of the sort `rod`. Its first two corners are its ends. In place of the third
 * stand half of how thick it is, in steps of 1/256 m, then how large it counts, in steps of 1/32 m, and the place of its
 * paint in PAINTS.
 */
export const BYTES_A_FACE = 32;

/** A building of a page, or a stretch of a bridge there. */
export type OnPage = BuildingOnPage | BridgeOnPage;

interface PlacedOnPage {
  /** Its row in the table of the page. */
  readonly row: number;
  /** Where it stands, against the others of the page. Which face is nearer to the eye goes by it. */
  readonly place: Corner;
}

export interface BuildingOnPage extends PlacedOnPage {
  readonly solid: Solid;
  readonly sight: Sight;
  /** Whether it goes up and comes down by date. */
  readonly changesHeight?: boolean;
}

export interface BridgeOnPage extends PlacedOnPage {
  readonly bridge: StretchOfBridge;
}

export interface ChipFaces {
  /**
   * The faces of what stands on roofs come before all others, so that somebody who is far off can leave them out. After
   * them come the others that the one angle sees, and last those that it never does. Each of the three begins with the
   * nearest to the eye and ends with the furthest.
   */
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** How many of all of them are seen, and how many are there only for the shadows that they throw. */
  readonly seen: number;
  readonly onlyShadows: number;
  /** How many of those that are seen stand on roofs. */
  readonly onRoofs: number;
}

/**
 * What stands on roofs comes out where something of this size does, in metres. So nobody pays for it who sees a whole
 * city, where it would be a pixel or two.
 */
export const SIZE_ON_ROOFS = 7.5;

/** A wall shorter than this share of a bay has no room for a window. */
const ROOM = 0.62;

/** Makes the faces of what stands on a page. */
export function facesForChip(all: Iterable<OnPage>, facing: Facing): ChipFaces {
  const { toward } = axesOnGround(facing);
  const rows = new Rows();
  for (const one of all) {
    if ('bridge' in one) addBridge(rows, one, toward);
    else addBuilding(rows, one, toward);
  }
  return rows.sorted();
}

function addBuilding(
  rows: Rows,
  { solid, sight, row, place, changesHeight }: BuildingOnPage,
  toward: Corner,
): void {
  const lengths = lengthsOf(solid);
  for (const face of facesOf(solid)) {
    // A steep roof can show both slopes on its way up. Both were already kept for shadows.
    // The chip culls the far side after it has raised the corners.
    const isSeen =
      isInSight(face, sight) && ((changesHeight && face.sort === 'slope') || facesTheEye(face, toward));
    if (!isSeen && !throwsShade(face)) continue;
    const dress = dressOfFace(face, sight, solid, lengths);
    rows.add(face.corners, dress, row, nearness(face.corners, place, toward), turnOf(face.sort, isSeen));
  }
}

/** How many of the faces of a building the chip gets. */
export function manyForChip(faces: readonly Face[], sight: Sight, facing: Facing): number {
  const { toward } = axesOnGround(facing);
  return faces.filter((face) => {
    return throwsShade(face) || (isInSight(face, sight) && facesTheEye(face, toward));
  }).length;
}

function addBridge(rows: Rows, { bridge, row, place }: BridgeOnPage, toward: Corner): void {
  const { faces, rods } = madeOfBridge(bridge);
  for (const face of faces) {
    const isSeen = facesTheEye(face, toward);
    if (!isSeen && !throwsShade(face)) continue;
    const near = nearness(face.corners, place, toward);
    rows.add(face.corners, openDress(face), row, near, turnOf(face.sort, isSeen));
  }
  for (const rod of rods) rows.addRod(rod, row, nearness([rod.from, rod.to], place, toward));
}

type Sort = (typeof SORTS_OF_FACE)[number];

/** Whether something stands on a roof, and is no part of it. */
function isOnRoof(sort: Sort): boolean {
  return sort === 'unit' || sort === 'tank';
}

/** When a face comes among all of a page: as one of the three in `ChipFaces`. */
type Turn = 0 | 1 | 2;

function turnOf(sort: Sort, isSeen: boolean): Turn {
  if (isOnRoof(sort)) return 0;
  return isSeen ? 1 : 2;
}

/**
 * Whether a face that nobody sees is there for its shadow. Light that comes in through a roof that is left out still meets a
 * wall from behind, so nobody misses the shadow of a roof. What stands on a roof is small, and what light gets past it
 * where its far sides are left out falls behind it, where nobody sees that.
 */
function throwsShade({ sort }: Face | FaceOfBridge): boolean {
  return sort !== 'deck' && sort !== 'rim' && !isOnRoof(sort);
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
function facesTheEye({ corners }: Pick<Face, 'corners'>, [x, y, up]: Corner): boolean {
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
function nearness(corners: Face['corners'], place: Corner, [x, y, up]: Corner): number {
  let sum = 0;
  for (let at = 0; at < 4; at += 1) {
    const corner = cornerOf(corners, at);
    sum += (corner[0] * x + corner[1] * y + corner[2] * up) / 4;
  }
  return sum + place[0] * x + place[1] * y + place[2] * up;
}

/** One of four corners. A face of three has its last one twice, and a rod both of its ends. */
function cornerOf(corners: Face['corners'], at: number): Corner {
  return (corners.length === 2 ? corners[at % 2] : (corners[at] ?? corners[2])) as Corner;
}

/** The last six bytes of a face: its sort, its bays, its sky in two, and where on its edge it begins and ends. */
type DressOfFace = readonly [number, number, number, number, number, number];

function dressOfFace(
  face: Face,
  { walls, roof = 0 }: Sight,
  { floor, bay, height }: Solid,
  edges: ReturnType<typeof lengthsOf>,
): DressOfFace {
  const { sort, corners, edge } = face;
  const wall = edge === undefined ? undefined : walls[edge];
  if (edge === undefined || wall === undefined) {
    return [SORTS_OF_FACE.indexOf(sort), 0, roof, 0, ...onItsRoof(face, height)];
  }
  const { from, length } = edges[edge] as { from: Offset; length: number };
  const hasWindows = floor > 0 && bay > 0 && wall.look !== 'bare' && length >= ROOM * bay;
  const [begins, ends] = ([0, 1] as const).map((at) => {
    const [x, y] = corners[at] as Corner;
    const far = Math.sqrt((x - from[0]) ** 2 + (y - from[1]) ** 2);
    return Math.min(255, Math.round((255 * far) / length));
  }) as [number, number];
  return [
    SORTS_OF_FACE.indexOf(hasWindows ? 'wall' : 'bare wall'),
    hasWindows ? Math.min(255, Math.max(1, Math.round(length / bay))) : 0,
    wall.rise,
    wall.gap,
    begins,
    ends,
  ];
}

/** Of a flat roof, the rim that is painted on it. Of what stands on a roof, how high the walls under that end, in 2 bytes. */
function onItsRoof({ sort, rim }: Face, height: number): readonly [number, number] {
  if (rim) return [rim.sides, Math.round(rim.high / STEP)];
  if (!isOnRoof(sort)) return [0, 0];
  const steps = Math.round(height / STEP);
  return [steps & 0xff, (steps >> 8) & 0xff];
}

/**
 * The same for a face of a bridge. It stands free under the sky, with nothing opposite. A deck and the paths beside it have
 * one bay, which no roof has, and by that the shader knows a road from a roof. They tell where along it they begin and end,
 * as a wall does.
 */
function openDress({ sort }: FaceOfBridge): DressOfFace {
  const at = SORTS_OF_FACE.indexOf(sort);
  if (sort === 'bare wall') return [at, 0, 0, 255, 0, 255];
  return sort === 'beam' ? [at, 0, 255, 0, 0, 0] : [at, 1, 255, 0, 0, 255];
}

/** Half of how thick a rod is, is told in steps of so many metres. */
const STEP_OF_ROD = 1 / 256;

/** Faces that come one by one, and go out in order. */
class Rows {
  private numbers = new Int16Array(16 * 1024);
  private readonly near: number[] = [];
  private readonly turns: Turn[] = [];

  add(corners: Face['corners'], dress: DressOfFace, of: number, near: number, turn: Turn): void {
    const row = this.next(near, turn);
    for (let at = 0; at < 4; at += 1) this.write(row, at, cornerOf(corners, at));
    this.belong(row, of, dress);
  }

  /** Whatever is thin turns its full width to every eye, so it is always seen. */
  addRod({ from, to, half, counts, paint }: Rod, of: number, near: number): void {
    const row = this.next(near, turnOf('rod', true));
    this.write(row, 0, from);
    this.write(row, 1, to);
    const thick = Math.max(1, Math.round(half / STEP_OF_ROD)) * STEP;
    this.write(row, 2, [thick, counts, PAINTS.indexOf(paint) * STEP]);
    this.belong(row, of, [SORTS_OF_FACE.indexOf('rod'), 0, 255, 0, 0, 0]);
  }

  private next(near: number, turn: Turn): number {
    const row = this.near.length;
    this.near.push(near);
    this.turns.push(turn);
    if ((row + 1) * 16 > this.numbers.length) {
      const wider = new Int16Array(this.numbers.length * 2);
      wider.set(this.numbers);
      this.numbers = wider;
    }
    return row;
  }

  private write(row: number, at: number, corner: Corner): void {
    for (const axis of [0, 1, 2] as const) {
      const steps = Math.round(corner[axis] / STEP);
      this.numbers[16 * row + 3 * at + axis] = Math.max(-32_767, Math.min(32_767, steps));
    }
  }

  private belong(row: number, of: number, dress: DressOfFace): void {
    new Uint8Array(this.numbers.buffer, 32 * row + 24, 8).set([of % 256, Math.floor(of / 256), ...dress]);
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
    const until = (turn: Turn) => turns.filter((own) => own <= turn).length;
    const [onRoofs, seen] = [until(0), until(1)];
    return { bytes: new Uint8Array(bytes.buffer), seen, onlyShadows: count - seen, onRoofs };
  }
}
