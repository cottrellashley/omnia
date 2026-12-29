import type { BuildingForm } from '../../../contract/building-form.ts';
import { NO_MODEL, STAY_BYTES, type Stays } from '../../../contract/lives.ts';
import type { StaysHeader } from '../../../contract/pages.ts';
import { ROOFINGS } from '../../../kit/looks/roofs.ts';
import { WALLS } from '../../../kit/looks/walls.ts';
import { dressIn } from '../../../kit/templates/building/dress.ts';
import { facesOf } from '../../../kit/templates/building/faces.ts';
import { solidAt } from '../../../kit/templates/building/packed.ts';
import { linesOf } from '../../../kit/templates/building/polygon.ts';
import { shapeAt } from '../../../kit/templates/cover/packed.ts';

/**
 * Models have no inline shape. One cursor walks only the stays with their own, and steps over what is no building: what
 * covers the ground, crowds, and bridges.
 */
function* solids(header: StaysHeader, stays: Stays) {
  let at = 0;
  for (let row = 0; row < header.entries; row++) {
    const offset = row * STAY_BYTES;
    if (stays.table[offset + 7] !== NO_MODEL) continue;
    const from = at;
    const { isCover, isCrowd, isBridge, next } = shapeAt(stays.shapes, from);
    at = next;
    if (isCover || isCrowd || isBridge) continue;
    const { solid, sight } = solidAt(stays.shapes, from);
    yield { row, offset, solid, sight };
  }
}

/** The aerial view needs no dress, roof furniture, or triangles. */
export function plansOf(header: StaysHeader, stays: Stays) {
  return Array.from(solids(header, stays), ({ row, solid }) => ({
    row,
    seed: solid.chance,
    rings: linesOf(solid.plan),
  }));
}

export function formsOf(header: StaysHeader, stays: Stays): readonly BuildingForm[] {
  const result: BuildingForm[] = [];
  for (const { row, offset, solid, sight } of solids(header, stays)) {
    const dress = dressIn(stays.table.subarray(offset + 27, offset + 32));
    const faces = facesOf(solid).map((face) => {
      if (face.edge !== undefined && sight.walls[face.edge]?.look === 'bare')
        return { ...face, sort: 'bare wall' as const };
      return face;
    });
    result.push({
      row,
      height: solid.height + solid.roof.height,
      floor: solid.floor,
      bay: solid.bay,
      seed: solid.chance,
      walls: WALLS[dress.walls]?.name ?? 'plain',
      roofing: ROOFINGS[dress.roofing]?.name ?? 'plain',
      wallColour: dress.wallColour,
      roofColour: dress.roofColour,
      faces,
    });
  }
  return result;
}
