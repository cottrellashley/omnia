import type { BuildingFace } from '../../../contract/building-form.ts';
import { STAY_BYTES, type Stays } from '../../../contract/lives.ts';
import { ROOFINGS } from '../../../kit/looks/roofs.ts';
import { WALLS } from '../../../kit/looks/walls.ts';
import { dressIn } from '../../../kit/templates/building/dress.ts';
import { facesOf } from '../../../kit/templates/building/faces.ts';
import { solidAt } from '../../../kit/templates/building/packed.ts';
import { coverAt, shapeAt } from '../../../kit/templates/cover/packed.ts';
import { NOWHERE, type Reaches } from '../../../kit/templates/reaches.ts';
import type { BuildingToMeet, PartOfBuilding, ShapeOnGround } from '../../plan/shapes.ts';

/* What stands in a row of a page, as a line of sight meets it. */

/** So many shapes of a page are kept once they are unpacked. A line of sight comes near fewer at once. */
const KEPT = 16;

/** Answers what stands in each row of a page. It unpacks a shape when that is first asked about. */
export function shapesOf(
  stays: Pick<Stays, 'table' | 'shapes'>,
  reaches: Pick<Reaches, 'begins'>,
): (row: number) => ShapeOnGround | undefined {
  const kept = new Map<number, ShapeOnGround | undefined>();
  return (row) => {
    if (kept.has(row)) return kept.get(row);
    for (const first of kept.size < KEPT ? [] : [...kept.keys()].slice(0, 1)) kept.delete(first);
    const shape = shapeIn(stays, reaches, row);
    kept.set(row, shape);
    return shape;
  };
}

/** The shape in a row, or nothing for the copy of a model and for what is there by the many. */
function shapeIn(
  { table, shapes }: Pick<Stays, 'table' | 'shapes'>,
  { begins }: Pick<Reaches, 'begins'>,
  row: number,
): ShapeOnGround | undefined {
  const at = begins[row] ?? NOWHERE;
  if (at === NOWHERE) return undefined;
  const own = table.subarray(row * STAY_BYTES + 27, (row + 1) * STAY_BYTES);
  const { isCover, isCrowd } = shapeAt(shapes, at);
  if (isCrowd) return undefined;
  if (isCover) return { cover: { layer: own[1] as number, ...coverAt(shapes, at) } };
  return { building: buildingAt(shapes, at, own) };
}

function buildingAt(shapes: Uint8Array, at: number, own: Uint8Array): BuildingToMeet {
  const { solid, sight } = solidAt(shapes, at);
  const { walls, roofing } = dressIn(own);
  const [wall, roof] = [
    { walls: WALLS[walls]?.name ?? 'plain' },
    { roof: ROOFINGS[roofing]?.name ?? 'plain' },
  ];
  const faces = facesOf(solid).map((face): BuildingFace => {
    const isBare = face.edge !== undefined && sight.walls[face.edge]?.look === 'bare';
    return isBare ? { ...face, sort: 'bare wall' } : face;
  });
  const partAt = (face: number): PartOfBuilding => {
    const { sort } = faces[face] as BuildingFace;
    if (sort === 'wall' || sort === 'bare wall') return wall;
    if (sort === 'deck' || sort === 'slope') return roof;
    return { part: sort };
  };
  return { faces, partAt };
}
