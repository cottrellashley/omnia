import type { Colour } from '../../contract/buildings.ts';
import { PRINTED } from '../shaders/pieces.ts';
import { EDGES_OF_GROUNDS, GROUNDS, type NameOfGround } from './grounds.ts';
import groundsCode from './grounds.wgsl?raw';
import closeCode from './grounds-close.wgsl?raw';
import rockCode from './wilds/bare-rock.wgsl?raw';
import bogCode from './wilds/bog.wgsl?raw';
import dunesCode from './wilds/dunes.wgsl?raw';
import floorCode from './wilds/forest-floor.wgsl?raw';
import iceCode from './wilds/ice.wgsl?raw';
import mudCode from './wilds/mud.wgsl?raw';
import packIceCode from './wilds/pack-ice.wgsl?raw';
import sharedCode from './wilds/shared.wgsl?raw';
import stonesCode from './wilds/stones.wgsl?raw';
import tundraCode from './wilds/tundra.wgsl?raw';
import grassCode from './wilds/wild-grass.wgsl?raw';

/*
 * How the cover of the ground is drawn. `grounds.wgsl` draws the sorts on the list of `grounds.ts` that people made or
 * tend. Each sort that nobody has built on has a file of its own in `wilds`.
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
    closeCode,
    'fn look_at(look: u32, spot: Spot) -> Ground { return ground_at(look, spot); }',
    LIST,
  ].join('\n'),
};

const WILD_CODES: { readonly [name in NameOfGround]?: readonly string[] } = {
  ice: [iceCode],
  'bare rock': [rockCode],
  dunes: [dunesCode],
  stones: [stonesCode],
  // Some share a file, and a line before it says how they differ.
  tundra: ['const HAS_SHRUBS = true;', tundraCode],
  moss: ['const HAS_SHRUBS = false;', tundraCode],
  'forest floor': ['const FALLS = LEAVES;', floorCode],
  'needle floor': ['const FALLS = NEEDLES;', floorCode],
  'fern floor': ['const FALLS = FRONDS;', floorCode],
  'wild grass': [grassCode],
  mud: [mudCode],
  bog: ['const HAS_FLOWERS = true;', bogCode],
  'old bog': ['const HAS_FLOWERS = false;', bogCode],
  'pack ice': ['const LOOSE = 0.0;', packIceCode],
  'ice floes': ['const LOOSE = 1.0;', packIceCode],
};

/**
 * The same for one of the sorts that are wild, by its number. Each takes a shader of its own, so that a picture waits for
 * no other ground than the one that it shows. It needs the two pictures of prints as well, as `PRINTED` has them.
 */
export function looksOfWild(look: number): { readonly file: string; readonly code: string } {
  const { name = '' } = GROUNDS[look] ?? {};
  const code = WILD_CODES[name as NameOfGround];
  if (code === undefined) throw new Error(`The ground "${name}" has no file in kit/looks/wilds.`);
  const drawn = 'fn look_at(look: u32, spot: Spot) -> Ground { return wild(spot); }';
  return {
    file: `kit/looks/wilds/${name.replaceAll(' ', '-')}.wgsl`,
    code: [groundsCode, closeCode, PRINTED.code, sharedCode, ...code, drawn, LIST].join('\n'),
  };
}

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
