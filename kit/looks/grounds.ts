import type { Colour } from '../../contract/buildings.ts';

/*
 * The sorts of cover that this kit can draw on a ground close by. A layer of a ground gives one of these names for its
 * `look`.
 */

/**
 * Each name, what somebody sees of such a ground, and its colour in white light. The number of a sort is its place in this
 * list, so add at the end. There is room for 256.
 */
export const GROUNDS = [
  { name: 'plain', shows: 'one even colour', colour: '#a39e92' },
  { name: 'paving', shows: 'slabs of stone or concrete, with their joints', colour: '#a8a398' },
  { name: 'asphalt', shows: 'a road, dark and mended here and there', colour: '#6d6b6a' },
  { name: 'soil', shows: 'bare earth', colour: '#977f63' },
  { name: 'sand', shows: 'sand, with faint ripples', colour: '#cdb98f' },
  { name: 'rock', shows: 'bare rock, with cracks', colour: '#8d887e' },
  { name: 'gravel', shows: 'small stones', colour: '#9b958a' },
  { name: 'grass', shows: 'a lawn or a meadow, worn in places', colour: '#7d9654' },
  { name: 'scrub', shows: 'low bushes with grass between them', colour: '#78855a' },
  { name: 'wood', shows: 'the floor of a wood, under its trees', colour: '#5f7a48' },
  { name: 'turf', shows: 'a pitch that is mown in stripes', colour: '#6f9c50' },
  { name: 'field', shows: 'a field with its rows', colour: '#a9a35f' },
  { name: 'marsh', shows: 'wet ground, with water between the reeds', colour: '#6e7a5c' },
  { name: 'sports ground', shows: 'a hard court, green or red', colour: '#7f7a5e' },
  { name: 'water', shows: 'open water with the strokes of the wind', colour: '#3f6a70' },
  { name: 'pool', shows: 'a pool of clear water', colour: '#6cb2bf' },
  { name: 'pier', shows: 'planks over water', colour: '#9a876e' },
  { name: 'rails', shows: 'railway lines on their bed of stones', colour: '#81786c' },
  { name: 'bridge', shows: 'the deck of a bridge', colour: '#8a8680' },
  { name: 'ice', shows: 'snow and ice', colour: '#e6ebee' },
] as const satisfies readonly { name: string; shows: string; colour: Colour }[];

export type NameOfGround = (typeof GROUNDS)[number]['name'];

/** The number of a sort of cover. A name that is not on the list is drawn as one even colour. */
export function numberOfGround(name: string): number {
  return Math.max(
    0,
    GROUNDS.findIndex((ground) => ground.name === name),
  );
}
