import type { Colour } from '../../contract/buildings.ts';
import { PRINTED } from '../shaders/pieces.ts';
import { EDGES_OF_GROUNDS, GROUNDS } from './grounds.ts';
import groundsCode from './grounds.wgsl?raw';
import wildsCode from './wilds.wgsl?raw';

/*
 * How the cover of the ground is drawn. `grounds.wgsl` draws the sorts on the list of `grounds.ts` that people made or
 * tend, and `wilds.wgsl` those that nobody has built on.
 */

/** What else is painted or built on these grounds. */
const PAINTS = {
  DARK_WOOD: '#54483c',
  STEEL: '#9d9a95',
  WHITE_PAINT: '#d9d8d2',
  YELLOW_PAINT: '#c9a53a',
} as const satisfies Record<string, Colour>;

const COURTS = ['#6d7f77', '#7d6a5c', '#5a6f63', '#8a6f62'] as const satisfies readonly Colour[];

/** What every shader that draws grounds knows. Every sort has its number under its own name there, written large. */
const LIST = [
  ...GROUNDS.map(({ name }, at) => `const ${name.toUpperCase().replaceAll(' ', '_')} = ${at}u;`),
  `const GROUND_SORTS = ${GROUNDS.length}u;`,
  listOf(
    'GROUND_COLOURS',
    GROUNDS.map(({ colour }) => colour),
  ),
  listOf('COURTS', COURTS),
  listOf(
    'EDGES',
    EDGES_OF_GROUNDS.map((edge) => edge?.colour ?? '#000000'),
  ),
  `const EDGES_WIDE = array<f32, ${EDGES_OF_GROUNDS.length}>(${EDGES_OF_GROUNDS.map((edge) => edge?.wide ?? 0).join(', ')});`,
  ...Object.entries(PAINTS).map(([name, colour]) => `const ${name} = ${thrownBack(colour)};`),
].join('\n');

/**
 * The looks of these grounds, as a part of a shader. It needs `NOISE` and `STRIPES` as well, and draws a sort by the
 * name `look_at`. A sort that is wild is one even colour here.
 */
export const LOOKS_OF_GROUNDS = {
  file: 'kit/looks/grounds.wgsl',
  code: [
    groundsCode,
    'fn look_at(look: u32, spot: Spot) -> Ground { return ground_at(look, spot); }',
    LIST,
  ].join('\n'),
};

/**
 * The same for the sorts that are wild. They take a shader of their own, which is built once such a ground comes near. It
 * needs the two pictures of prints as well, as `PRINTED` has them.
 */
export const LOOKS_OF_WILDS = {
  file: 'kit/looks/wilds.wgsl',
  code: [
    groundsCode,
    PRINTED.code,
    wildsCode,
    'fn look_at(look: u32, spot: Spot) -> Ground { return wild_at(look, spot); }',
    LIST,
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
