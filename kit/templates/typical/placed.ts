import { cross, dot } from '../../../contract/directions.ts';
import { STEPS_ACROSS, type Stay } from '../../../contract/lives.ts';
import type { Offset } from '../../../contract/plane.ts';
import { type Direction, directionIn, FACES, type Face, type Tile } from '../../../contract/tiles.ts';

/*
 * Where something lies on its tile, as a page can hold it.
 */

/** One stay with its shape, before the heights of the page are counted from its lowest. */
export interface StayMade extends Pick<Stay, 'across' | 'up' | 'size' | 'own'> {
  /** How high its place lies over the globe, in metres. */
  readonly height: number;
  readonly shape: Uint8Array;
  /** How many faces it takes on the chip. */
  readonly faces: number;
  /** The days on which it begins and ends, as exact dates count them. Without them it is there for as long as its page is. */
  readonly from?: number;
  readonly to?: number;
  /** Where a page has no room for all, those with the least of this are left out. From 0 to 1. */
  readonly chance?: number;
}

/** A sheet that touches a globe in one place of a tile, and lies there as a stay does that is not turned. */
export interface Sheet {
  readonly way: Direction;
  /** Where on the sheet another way from the middle of the globe lies, in metres to the right and ahead. */
  readonly offsetOf: (way: Direction) => Offset;
}

/** A place in a tile, by its shares from the left and from the bottom, and the sheet that touches the globe there. */
export function placedIn(
  tile: Tile,
  [right, high]: Offset,
  radius: number,
): Pick<StayMade, 'across' | 'up'> & { readonly sheet: Sheet } {
  const step = (share: number) => {
    return Math.min(STEPS_ACROSS - 1, Math.max(0, Math.round(share * STEPS_ACROSS)));
  };
  const [across, up] = [step(right), step(high)];
  return { across, up, sheet: sheetAt(tile, across / STEPS_ACROSS, up / STEPS_ACROSS, radius) };
}

function sheetAt(tile: Tile, across: number, up: number, radius: number): Sheet {
  const way = directionIn(tile, across, up);
  const [x, y, z] = cross((FACES[tile.face] as Face).up, way);
  const length = Math.sqrt(x * x + y * y + z * z);
  const right: Direction = [x / length, y / length, z / length];
  const ahead = cross(way, right);
  return { way, offsetOf: (other) => [radius * dot(other, right), radius * dot(other, ahead)] };
}
