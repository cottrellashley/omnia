import { cross } from '../../contract/directions.ts';
import {
  NEVER,
  NO_MODEL,
  OWN_BYTES,
  STAY_BYTES,
  STEPS_A_METRE,
  STEPS_ACROSS,
  STEPS_ROUND,
  SURENESS,
} from '../../contract/lives.ts';
import type { PageName } from '../../contract/pages.ts';
import { compassAt, type Offset, offsetOf } from '../../contract/plane.ts';
import { type Direction, directionIn, FACES, type Face } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { shapeAt } from '../../kit/templates/cover/packed.ts';
import type { Cooked } from './cooked.ts';
import { opened } from './loader.ts';

/* What stands on a piece of ground, read back from the pages as the engine will read it. */

/** A row of the table of a page: a building, or a piece of what covers the ground. */
export interface RowOnPage {
  readonly page: PageName;
  readonly from: ExactDate;
  readonly to?: ExactDate;
  /** Where it lies on the sheet of its ground, and where a place one metre ahead of it by its own word lies from there. */
  readonly at: Offset;
  readonly ahead: Offset;
  readonly height: number;
  /** Its size as a step. */
  readonly size: number;
  readonly sure: string;
  /** The bytes that are left to whoever draws it. */
  readonly own: Uint8Array;
  readonly isCover: boolean;
  /** Whether it is some of what is there by the many, such as trees. */
  readonly isCrowd: boolean;
  /** Whether it is a stretch of a bridge. */
  readonly isBridge: boolean;
  /** Its shape begins at this place in all the shapes of its page. */
  readonly shape: { readonly bytes: Uint8Array; readonly begins: number };
}

/** All rows of all pages. The ground lies round a place on a ball of this radius. */
export async function rowsOnPages(
  { shelf, record }: Cooked,
  middle: Offset,
  radius: number,
): Promise<RowOnPage[]> {
  const compass = compassAt(middle);
  const rows: RowOnPage[] = [];
  for (const name of record.makings.flatMap(({ sort, pages }) => (sort === 'stays' ? pages : []))) {
    const page = await opened(shelf, name);
    if (!('stays' in page)) throw new Error('This is no page of stays.');
    const { header, stays } = page;
    const view = new DataView(stays.table.buffer);
    let begins = 0;
    for (let row = 0; row < header.entries; row += 1) {
      const byte = row * STAY_BYTES;
      if (view.getUint8(byte + 7) !== NO_MODEL)
        throw new Error('Nothing in a town of these worlds is a copy.');
      const three = (at: number) => view.getUint32(byte + at, true) % 2 ** 24;
      const way = directionIn(header.tile, three(4) / STEPS_ACROSS, three(8) / STEPS_ACROSS);
      const [start, end] = [view.getUint16(byte, true), view.getUint16(byte + 2, true)];
      const facing = facingOf(header.tile.face, way, view.getUint16(byte + 20, true));
      const at = offsetOf(compass, way, radius);
      const further = [0, 1, 2].map((axis) => {
        return (way[axis] as number) + (facing[axis] as number) / radius;
      }) as unknown as Direction;
      const [east, north] = offsetOf(compass, further, radius);
      const { isCover, isCrowd = false, isBridge = false, next } = shapeAt(stays.shapes, begins);
      rows.push({
        page: name,
        from: stays.dates[start] as ExactDate,
        ...(end !== NEVER && { to: stays.dates[end] as ExactDate }),
        at,
        ahead: [east - at[0], north - at[1]],
        height: header.base + three(24) / STEPS_A_METRE,
        size: view.getUint8(byte + 22),
        sure: SURENESS[view.getUint8(byte + 11)] as string,
        own: stays.table.subarray(byte + STAY_BYTES - OWN_BYTES, byte + STAY_BYTES),
        isCover,
        isCrowd,
        isBridge,
        shape: { bytes: stays.shapes, begins },
      });
      begins = next;
    }
    if (begins !== header.shapes) throw new Error('A page holds more shapes than its table tells of.');
  }
  return rows;
}

/** The way that something faces which is turned so far from the way up on its face of the cube. */
function facingOf(face: number, way: Direction, turn: number): Direction {
  const right = unit(cross((FACES[face] as Face).up, way));
  const ahead = cross(way, right);
  const angle = (turn / STEPS_ROUND) * 2 * Math.PI;
  const along = (axis: 0 | 1 | 2) => Math.sin(angle) * right[axis] + Math.cos(angle) * ahead[axis];
  return [along(0), along(1), along(2)];
}

function unit(way: Direction): Direction {
  const length = Math.hypot(...way);
  return [way[0] / length, way[1] / length, way[2] / length];
}
