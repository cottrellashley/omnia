import { NO_MODEL, STAY_BYTES, type Stays } from '../../contract/lives.ts';
import type { Offset } from '../../contract/plane.ts';
import { heightOfCrowd, sortOfCrowd } from '../looks/crowds.ts';
import { solidAt } from './building/packed.ts';
import { mostStandingOn } from './building/standing.ts';
import { coverAt, shapeAt } from './cover/packed.ts';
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
    const { isCover, isCrowd, next } = shapeAt(shapes, at);
    begins[row] = at;
    const [aside, up] = isCover
      ? reachOfCover(shapes, at)
      : isCrowd
        ? reachOfCrowd(shapes, at, table[row * STAY_BYTES + 27] as number)
        : reachOfBuilding(shapes, at);
    far[row] = ROUNDED * aside;
    high[row] = ROUNDED * up;
    at = next;
  }
  return { begins, far, high };
}

type Reach = readonly [aside: number, up: number];

function reachOfBuilding(shapes: Uint8Array, at: number): Reach {
  const { plan, height, roof } = solidAt(shapes, at).solid;
  return [furthest(plan.outline), height + roof.height + mostStandingOn(roof)];
}

function reachOfCover(shapes: Uint8Array, at: number): Reach {
  const { line, width = 0 } = coverAt(shapes, at);
  return [furthest(line) + width / 2, 0];
}

/** Whoever goes along a line may be anywhere on it, and turns with it. */
function reachOfCrowd(shapes: Uint8Array, at: number, look: number): Reach {
  const some = someOfCrowdAt(shapes, at);
  if (!('files' in some)) {
    const trees = some.map(({ at, wide }) => furthest([at]) + wide / 2);
    return [Math.max(0, ...trees), Math.max(0, ...some.map(({ up, high }) => up + high))];
  }
  const measures = sortOfCrowd(look)?.measures;
  const [long, wide] = measures && measures !== 'its own' ? measures : [0, 0];
  const aside = Math.max(0, ...some.files.map(({ aside }) => Math.abs(aside)));
  const up = Math.max(0, ...some.corners.map(({ up }) => up));
  const corners = some.corners.map(({ at }) => at);
  return [
    furthest(corners) + aside + Math.sqrt(long * long + wide * wide) / 2,
    up + heightOfCrowd(look),
  ];
}

function furthest(corners: readonly Offset[]): number {
  return Math.sqrt(corners.reduce((far, [x, y]) => Math.max(far, x * x + y * y), 0));
}
