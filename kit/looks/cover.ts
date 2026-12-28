import type { Colour } from '../../contract/buildings.ts';
import { EDGES_OF_GROUNDS, GROUNDS } from './grounds.ts';
import groundsCode from './grounds.wgsl?raw';

/* How the cover of the ground is drawn. `grounds.wgsl` draws each sort that stands in the list of `grounds.ts`. */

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
    oneOf(
      'colour_of_ground',
      'vec3f',
      GROUNDS.map(({ colour }) => thrownBack(colour)),
    ),
    oneOf('colour_of_court', 'vec3f', COURTS.map(thrownBack)),
    oneOf(
      'colour_of_edge',
      'vec3f',
      EDGES_OF_GROUNDS.map((edge) => thrownBack(edge?.colour ?? '#000000')),
    ),
    oneOf(
      'width_of_edge',
      'f32',
      EDGES_OF_GROUNDS.map((edge) => `${edge?.wide ?? 0}`),
    ),
    ...Object.entries(PAINTS).map(([name, colour]) => `const ${name} = ${thrownBack(colour)};`),
  ].join('\n'),
};

/**
 * A function of a shader that gives one of these for its number. Some chips make a list of their own for each pixel that
 * reads one by a changing number, and that takes them longer than all else that the pixel needs.
 */
function oneOf(name: string, type: 'f32' | 'vec3f', all: readonly string[]): string {
  const cases = all.map((one, at) => `case ${at}u: { return ${one}; }`);
  return `fn ${name}(which: u32) -> ${type} {\n  switch which {\n    ${cases.join('\n    ')}\n    default: { return ${type}(0); }\n  }\n}`;
}

/** How much light of each sort something throws back that has this colour on a screen. */
function thrownBack(colour: Colour): string {
  const shares = [1, 3, 5].map((at) => {
    const share = Number.parseInt(colour.slice(at, at + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return `vec3f(${shares.map((share) => share.toFixed(4)).join(', ')})`;
}
