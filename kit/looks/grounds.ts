import type { Colour } from '../../contract/buildings.ts';

/*
 * The sorts of cover that this kit can draw on a ground close by. A layer of a ground gives one of these names for its
 * `look`. The cook reads this list too, so it holds no shader. `cover.ts` hands over how they are drawn.
 */

export interface SortOfGround {
  readonly name: string;
  /** What somebody sees of such a ground. */
  readonly shows: string;
  /** Its colour in white light. */
  readonly colour: Colour;
  /** The line round each piece of it, on its outer side: how wide it is, in metres, and its colour. */
  readonly edge?: { readonly wide: number; readonly colour: Colour };
  /** Whether the wind draws its strokes there. They move on the beat. */
  readonly isWet?: true;
  /** Whether nobody has built on it. Each of these has a shader of its own, in `wilds`, and shows more the closer one comes. */
  readonly isWild?: true;
  /**
   * Whether people work it, or it lies between what they work. A piece of it says which way its rows run. All of these share
   * one shader, `worked.wgsl`.
   */
  readonly isWorked?: true;
}

const KERB = { wide: 0.24, colour: '#c4bfb4' } as const;

/** The number of a sort is its place in this list, so add at the end. There is room for 256. */
export const GROUNDS = [
  { name: 'plain', shows: 'one even colour', colour: '#a39e92' },
  { name: 'paving', shows: 'slabs of stone or concrete, with their joints', colour: '#aca79d' },
  { name: 'asphalt', shows: 'a road, dark and mended here and there', colour: '#605f5e', edge: KERB },
  { name: 'soil', shows: 'bare earth', colour: '#977f63' },
  { name: 'sand', shows: 'sand, with faint ripples', colour: '#c4b18b' },
  { name: 'rock', shows: 'bare rock, with cracks', colour: '#8d887e' },
  { name: 'gravel', shows: 'small stones', colour: '#9b958a' },
  { name: 'grass', shows: 'a lawn or a meadow, worn in places', colour: '#5c6646' },
  { name: 'scrub', shows: 'low bushes with grass between them', colour: '#566046' },
  { name: 'wood', shows: 'the floor of a wood, under its trees', colour: '#465238' },
  { name: 'turf', shows: 'a pitch that is mown in stripes', colour: '#5f7f47' },
  { name: 'field', shows: 'a field with its rows', colour: '#8f8a66' },
  { name: 'marsh', shows: 'wet ground, with water between the reeds', colour: '#6a7050', isWet: true },
  { name: 'sports ground', shows: 'a hard court, green or red', colour: '#6d7f77' },
  {
    name: 'water',
    shows: 'open water with the strokes of the wind',
    // As dark as a satellite sees it. A theme that paints brings colours of its own for water.
    colour: '#1b334c',
    edge: { wide: 0.6, colour: '#8b8579' },
    isWet: true,
  },
  { name: 'pool', shows: 'a pool of clear water', colour: '#4f9fae', edge: { ...KERB, wide: 0.5 } },
  { name: 'pier', shows: 'planks over water', colour: '#9a8f80', edge: { wide: 0.35, colour: '#54483c' } },
  { name: 'rails', shows: 'railway lines on their bed of stones', colour: '#6f675e' },
  { name: 'bridge', shows: 'the deck of a bridge', colour: '#a5a097', edge: { ...KERB, wide: 0.45 } },
  { name: 'ice', shows: 'snow and ice', colour: '#9db1be', isWild: true },
  { name: 'zebra', shows: 'white bars where people cross a road', colour: '#d6d5cf' },
  {
    name: 'bare rock',
    shows: 'ledges and blocks of rock, with splits and lichen',
    colour: '#a99c8c',
    isWild: true,
  },
  {
    name: 'dunes',
    shows: 'a desert of sand, with dunes, ripples and grains',
    colour: '#b09779',
    isWild: true,
  },
  {
    name: 'stones',
    shows: 'a plain or a slope of stones, from blocks down to grit',
    colour: '#988a79',
    isWild: true,
  },
  {
    name: 'tundra',
    shows: 'moss, lichen and low shrubs over frozen ground',
    colour: '#6e6b4f',
    isWild: true,
  },
  {
    name: 'moss',
    shows: 'moss and lichen, before there was any other plant',
    colour: '#6e6b4f',
    isWild: true,
  },
  {
    name: 'forest floor',
    shows: 'old leaves with moss, ferns and twigs, and green crowns from afar',
    colour: '#343e24',
    isWild: true,
  },
  {
    name: 'needle floor',
    shows: 'old needles with moss, cones and twigs, and dark crowns from afar',
    colour: '#2e3829',
    isWild: true,
  },
  {
    name: 'fern floor',
    shows: 'ferns, before there was any leaf that falls, and green crowns from afar',
    colour: '#353f26',
    isWild: true,
  },
  { name: 'wild grass', shows: 'tufts of grass, green and gold', colour: '#878462', isWild: true },
  {
    name: 'mud',
    shows: 'mud, wet in its creeks and cracked where it is dry',
    colour: '#7b7064',
    isWild: true,
  },
  { name: 'bog', shows: 'pools with lilies between ridges of moss', colour: '#747050', isWild: true },
  {
    name: 'old bog',
    shows: 'pools between ridges of moss, before there were flowers',
    colour: '#747050',
    isWild: true,
  },
  { name: 'pack ice', shows: 'floes of ice, close beside each other', colour: '#9ea9b1', isWild: true },
  { name: 'ice floes', shows: 'floes of ice that drift in open water', colour: '#87919a', isWild: true },
  { name: 'green corn', shows: 'corn that is still green', colour: '#5b6a46', isWorked: true },
  { name: 'ripe corn', shows: 'corn that is ripe', colour: '#a3906a', isWorked: true },
  {
    name: 'green corn with tracks',
    shows: 'the same, with the tracks of a tractor',
    colour: '#5b6a46',
    isWorked: true,
  },
  {
    name: 'ripe corn with tracks',
    shows: 'the same, with the tracks of a tractor',
    colour: '#a3906a',
    isWorked: true,
  },
  { name: 'rape', shows: 'rape in flower', colour: '#a39448', isWorked: true },
  { name: 'ploughed', shows: 'turned earth in its furrows', colour: '#6f5c4a', isWorked: true },
  { name: 'hay', shows: 'mown grass, raked into heaps', colour: '#858360', isWorked: true },
  { name: 'stubble', shows: 'what is left of corn, with its straw', colour: '#9d9072', isWorked: true },
  { name: 'meadow', shows: 'grass that cattle graze, with flowers', colour: '#5d6948', isWorked: true },
  { name: 'fallow', shows: 'land at rest, with weeds and young bushes', colour: '#777056', isWorked: true },
  {
    name: 'winter strips',
    shows: 'strips of corn that was sown before the winter',
    colour: '#9b8d6a',
    isWorked: true,
  },
  {
    name: 'spring strips',
    shows: 'strips of corn and beans that were sown in spring',
    colour: '#666f4c',
    isWorked: true,
  },
  {
    name: 'fallow strips',
    shows: 'strips at rest, some of them ploughed',
    colour: '#736750',
    isWorked: true,
  },
  {
    name: 'narrow green',
    shows: 'long narrow fields, most of them green',
    colour: '#717350',
    isWorked: true,
  },
  { name: 'narrow ripe', shows: 'long narrow fields, most of them ripe', colour: '#938865', isWorked: true },
  { name: 'narrow soil', shows: 'long narrow fields, most of them bare', colour: '#6d654c', isWorked: true },
  { name: 'garden', shows: 'beds of vegetables, with paths between them', colour: '#536141', isWorked: true },
  { name: 'bare plot', shows: 'a plot in a clearing, hoed into mounds', colour: '#7d614a', isWorked: true },
  { name: 'paddy', shows: 'rice in its small wet fields', colour: '#626f4b', isWorked: true },
  {
    name: 'wet paddy',
    shows: 'the same, just planted, with the water open',
    colour: '#506054',
    isWorked: true,
  },
  { name: 'vines', shows: 'rows of vines with earth between them', colour: '#7c7159', isWorked: true },
  { name: 'hedge', shows: 'bushes in a line between two fields', colour: '#3b4731', isWorked: true },
  { name: 'track', shows: 'a way for carts, with two ruts', colour: '#98866a', isWorked: true },
  {
    name: 'open sea',
    shows: 'waves with foam, far from any shore',
    colour: '#22495c',
    isWild: true,
    isWet: true,
  },
  {
    name: 'blown sand',
    shows: 'sand that the wind has laid down between stones',
    colour: '#b19f86',
    isWild: true,
  },
  {
    name: 'dry earth',
    shows: 'earth that has cracked as it dried, with rills in it',
    colour: '#a18f7a',
    isWild: true,
  },
  { name: 'low bushes', shows: 'low bushes on dry earth', colour: '#7f7561', isWild: true },
  { name: 'beach', shows: 'dry sand by the sea, with weed and shells', colour: '#beae98', isWild: true },
  { name: 'wet sand', shows: 'sand that waves still run over', colour: '#8f8474', isWild: true },
] as const satisfies readonly SortOfGround[];

export type NameOfGround = (typeof GROUNDS)[number]['name'];

/** The number of a sort of cover. A name that is not on the list is drawn as one even colour. */
export function numberOfGround(name: string): number {
  return Math.max(
    0,
    GROUNDS.findIndex((ground) => ground.name === name),
  );
}

/** The sort that water is once it has frozen, by its number. */
export const FROZEN = numberOfGround('pack ice');

/** The lines round the pieces of each sort, by its number. */
export const EDGES_OF_GROUNDS = GROUNDS.map((ground: SortOfGround) => ground.edge);

/** Whether the strokes of the wind lie on a sort, by its number. */
export function isWet(look: number): boolean {
  const ground: SortOfGround | undefined = GROUNDS[look];
  return ground?.isWet === true;
}

/** Whether a sort is open water, by its number. That freezes over in winter. */
export function isOpenWater(look: number): boolean {
  return OPEN_WATER.has(look);
}
const OPEN_WATER = new Set(['water', 'open sea'].map(numberOfGround));

/** The sorts that nobody has built on, by their numbers. */
export const WILDS: ReadonlySet<number> = new Set(
  GROUNDS.flatMap((ground: SortOfGround, at) => (ground.isWild ? [at] : [])),
);

/** The sorts that people work, by their numbers. */
export const WORKED: ReadonlySet<number> = new Set(
  GROUNDS.flatMap((ground: SortOfGround, at) => (ground.isWorked ? [at] : [])),
);
const [FIRST_WORKED] = WORKED;

/**
 * The sort whose shader draws this one as well, by its number: itself for each of those that nobody has built on, and the
 * first of all that people work for any of those. There is none for a sort that the shader of the cover draws itself.
 */
export function drawnLikeLate(look: number): number | undefined {
  return WILDS.has(look) ? look : WORKED.has(look) ? FIRST_WORKED : undefined;
}

/** Whether a line goes round each piece of a sort. */
export function hasEdge(look: number): boolean {
  return EDGES_OF_GROUNDS[look] !== undefined;
}
