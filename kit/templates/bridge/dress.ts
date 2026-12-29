import type { Bridge } from '../../../contract/bridges.ts';
import type { Colour } from '../../../contract/buildings.ts';
import { GROUNDS, numberOfGround } from '../../looks/grounds.ts';
import { bytesOfColours } from '../building/dress.ts';

/** The colour of what holds a bridge, where nobody says one: painted steel, and stone. */
const USUAL: { readonly [towers in Bridge['towers']]: Colour } = { frames: '#7f8886', gates: '#a3947c' };

/**
 * What a bridge looks like, apart from its shape, in the five bytes that a page leaves to whoever draws it. They are told as
 * those of a building are. Its frame has the colour of the walls, and its deck that of the roof.
 */
export function dressOfBridge({ towers, colour, look }: Bridge): Uint8Array {
  return bytesOfColours(
    colour ?? USUAL[towers],
    (GROUNDS[numberOfGround(look)] as { colour: Colour }).colour,
  );
}

/** Whether cars go over a deck of this look, so that it has lanes. */
export function isRoad(look: string): boolean {
  return look === 'asphalt';
}
