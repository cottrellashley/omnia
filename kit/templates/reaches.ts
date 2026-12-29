import { NO_MODEL, STAY_BYTES, type Stays } from '../../contract/lives.ts';
import type { Offset } from '../../contract/plane.ts';
import { madeOfBridge } from './bridge/faces.ts';
import { bridgeAt } from './bridge/packed.ts';
import { solidAt } from './building/packed.ts';
import { mostStandingOn } from './building/standing.ts';
import { coverAt, type ShapeOnPage, shapeAt } from './cover/packed.ts';
import { reachOf as reachOfSort } from './crowd/models.ts';
import { someOfCrowdAt } from './crowd/packed.ts';

/*
 * Where each shape of a page begins, and how far it goes to any side.
 *
 * Whoever looks along a line and asks what stands there goes through hundreds of stays, and unpacks the few that the line
 * comes near. The shapes of a page follow each other, and none says where the others begin. So this is found out once, in a
 * worker where no picture waits for it.
 */
export interface Reaches {
  /** For each row of the table where its shape begins. A copy of a model has none, and there it is `NOWHERE`. */
  readonly begins: Uint32Array<ArrayBuffer>;
  /** For each row how far the furthest part of it lies from its place, along the ground, in metres. */
  readonly far: Float32Array<ArrayBuffer>;
  /** And how high it reaches over its place at most. What only covers the ground has 0. */
  readonly high: Float32Array<ArrayBuffer>;
}

export const NOWHERE = 0xffffffff;

/** A small number is rounded, and might come out a little too short. */
const ROUNDED = 1.000001;

export function reachesIn({ table, shapes }: Pick<Stays, 'table' | 'shapes'>): Reaches {
  const rows = table.length / STAY_BYTES;
  const begins = new Uint32Array(rows).fill(NOWHERE);
  const [far, high] = [new Float32Array(rows), new Float32Array(rows)];
  let at = 0;
  for (let row = 0; row < rows; row += 1) {
    if (table[row * STAY_BYTES + 7] !== NO_MODEL) continue;
    const shape = shapeAt(shapes, at);
    begins[row] = at;
    const [aside, up] = reachOf(shapes, at, shape, table[row * STAY_BYTES + 27] as number);
    far[row] = ROUNDED * aside;
    high[row] = ROUNDED * up;
    at = shape.next;
  }
  return { begins, far, high };
}

type Reach = readonly [aside: number, up: number];

function reachOf(shapes: Uint8Array, at: number, shape: ShapeOnPage, look: number): Reach {
  if (shape.isCover) return reachOfCover(shapes, at);
  if (shape.isCrowd) return reachOfCrowd(shapes, at, look);
  return shape.isBridge ? reachOfBridge(shapes, at) : reachOfBuilding(shapes, at);
}

function reachOfBuilding(shapes: Uint8Array, at: number): Reach {
  const { plan, height, roof } = solidAt(shapes, at).solid;
  return [furthest(plan.outline), height + roof.height + mostStandingOn(roof)];
}

function reachOfCover(shapes: Uint8Array, at: number): Reach {
  const { line, width = 0 } = coverAt(shapes, at);
  return [furthest(line) + width / 2, 0];
}

/** The feet of a bridge may stand lower than its place, and are then met further off from that, as below. */
function reachOfBridge(shapes: Uint8Array, at: number): Reach {
  const corners = madeOfBridge(bridgeAt(shapes, at)).faces.flatMap(({ corners }) => corners);
  const ups = corners.map(([, , up]) => up);
  const [lowest, highest] = [Math.min(0, ...ups), Math.max(0, ...ups)];
  return [furthest(corners.map(([right, ahead]) => [right, ahead])) - lowest, highest];
}

/** So far from its middle the leaves of a crown reach, in halves of its width or of its height, whichever is more. */
const CROWN = 1.5;

/**
 * Whoever goes along a line may be anywhere on it, and turns with it. A line of sight leans by a half of a right angle. So
 * whatever stands lower than the place of the stay is met further off from that, by as much as it is lower.
 */
function reachOfCrowd(shapes: Uint8Array, at: number, look: number): Reach {
  const some = someOfCrowdAt(shapes, at);
  if ('files' in some) {
    const [wide, high] = reachOfSort(look);
    const aside = Math.max(0, ...some.files.map(({ aside }) => Math.abs(aside)));
    const ups = some.corners.map(({ up }) => up);
    const far = furthest(some.corners.map(({ at }) => at)) + aside + wide;
    return [far + Math.max(0, -Math.min(...ups)), Math.max(0, ...ups) + high];
  }
  const each = some.map(({ at, up, high, wide }) => {
    const crown = CROWN * Math.max(wide / 2, high / 3);
    return [furthest([at]) + crown + Math.max(0, -up), up + high + crown] as const;
  });
  return [Math.max(0, ...each.map(([far]) => far)), Math.max(0, ...each.map(([, high]) => high))];
}

function furthest(corners: readonly Offset[]): number {
  return Math.sqrt(corners.reduce((far, [x, y]) => Math.max(far, x * x + y * y), 0));
}
