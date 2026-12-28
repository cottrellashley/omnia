import type { Colour } from '../../contract/buildings.ts';
import groundsCode from './grounds.wgsl?raw';

/*
 * The sorts of cover that this kit can draw on a ground close by. A layer of a ground gives one of these names for its
 * `look`. `grounds.wgsl` draws them.
 */

export interface SortOfGround {
  readonly name: string;
  /** What somebody sees of such a ground. */
  readonly shows: string;
  /** Its colour in white light. */
  readonly colour: Colour;
  /** The line round each piece of it, on its outer side: how wide it is, in metres, and its colour. */
  readonly edge?: { readonly wide: number; readonly colour: Colour };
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
  { name: 'grass', shows: 'a lawn or a meadow, worn in places', colour: '#647343' },
  { name: 'scrub', shows: 'low bushes with grass between them', colour: '#5c6a42' },
  { name: 'wood', shows: 'the floor of a wood, under its trees', colour: '#495a33' },
  { name: 'turf', shows: 'a pitch that is mown in stripes', colour: '#5f7f47' },
  { name: 'field', shows: 'a field with its rows', colour: '#9a9458' },
  { name: 'marsh', shows: 'wet ground, with water between the reeds', colour: '#6a7050' },
  { name: 'sports ground', shows: 'a hard court, green or red', colour: '#6d7f77' },
  {
    name: 'water',
    shows: 'open water with the strokes of the wind',
    colour: '#3f6a70',
    edge: { wide: 0.6, colour: '#8b8579' },
  },
  { name: 'pool', shows: 'a pool of clear water', colour: '#4f9fae', edge: { ...KERB, wide: 0.5 } },
  { name: 'pier', shows: 'planks over water', colour: '#9a8f80', edge: { wide: 0.35, colour: '#54483c' } },
  { name: 'rails', shows: 'railway lines on their bed of stones', colour: '#6f675e' },
  { name: 'bridge', shows: 'the deck of a bridge', colour: '#a5a097', edge: { ...KERB, wide: 0.45 } },
  { name: 'ice', shows: 'snow and ice', colour: '#e6ebee' },
  { name: 'zebra', shows: 'white bars where people cross a road', colour: '#d6d5cf' },
] as const satisfies readonly SortOfGround[];

export type NameOfGround = (typeof GROUNDS)[number]['name'];

/** The number of a sort of cover. A name that is not on the list is drawn as one even colour. */
export function numberOfGround(name: string): number {
  return Math.max(
    0,
    GROUNDS.findIndex((ground) => ground.name === name),
  );
}

const EDGES = GROUNDS.map((ground: SortOfGround) => ground.edge);

/** Whether a line goes round each piece of a sort. */
export function hasEdge(look: number): boolean {
  return EDGES[look] !== undefined;
}

/** What else is painted or built on these grounds. */
const PAINTS = {
  DARK_WOOD: '#54483c',
  STEEL: '#9d9a95',
  WHITE_PAINT: '#d9d8d2',
  YELLOW_PAINT: '#c9a53a',
} as const satisfies Record<string, Colour>;

const COURTS = ['#6d7f77', '#7d6a5c', '#5a6f63', '#8a6f62'] as const satisfies readonly Colour[];

/**
 * The looks of these grounds, as a part of a shader. It needs `NOISE` and `STRIPES` as well. Every sort has its number
 * under its own name there, written large.
 */
export const LOOKS_OF_GROUNDS = {
  file: 'kit/looks/grounds.wgsl',
  code: [
    groundsCode,
    ...GROUNDS.map(({ name }, at) => `const ${name.toUpperCase().replaceAll(' ', '_')} = ${at}u;`),
    `const GROUND_SORTS = ${GROUNDS.length}u;`,
    listOf(
      'GROUND_COLOURS',
      GROUNDS.map(({ colour }) => colour),
    ),
    listOf('COURTS', COURTS),
    listOf(
      'EDGES',
      EDGES.map((edge) => edge?.colour ?? '#000000'),
    ),
    `const EDGES_WIDE = array<f32, ${EDGES.length}>(${EDGES.map((edge) => edge?.wide ?? 0).join(', ')});`,
    ...Object.entries(PAINTS).map(([name, colour]) => `const ${name} = ${thrownBack(colour)};`),
  ].join('\n'),
};

function listOf(name: string, colours: readonly Colour[]): string {
  return `const ${name} = array<vec3f, ${colours.length}>(${colours.map(thrownBack).join(', ')});`;
}

/** How much light of each sort something throws back that has this colour on a screen. */
function thrownBack(colour: Colour): string {
  const shares = [1, 3, 5].map((at) => {
    const share = Number.parseInt(colour.slice(at, at + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return `vec3f(${shares.map((share) => share.toFixed(4)).join(', ')})`;
}
