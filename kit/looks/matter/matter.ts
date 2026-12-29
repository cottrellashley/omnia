import bedsCode from './beds.wgsl?raw';
import builtCode from './built.wgsl?raw';
import clothCode from './cloth.wgsl?raw';
import crystalCode from './crystal.wgsl?raw';
import dropCode from './drop.wgsl?raw';
import earthCode from './earth.wgsl?raw';
import glassCode from './glass.wgsl?raw';
import grainsCode from './grains.wgsl?raw';
import hairCode from './hair.wgsl?raw';
import hollowCode from './hollow.wgsl?raw';
import leafCode from './leaf.wgsl?raw';
import livingCode from './living.wgsl?raw';
import luminousCode from './luminous.wgsl?raw';
import matterCode from './matter.wgsl?raw';
import metalCode from './metal.wgsl?raw';
import rockCode from './rock.wgsl?raw';
import sandCode from './sand.wgsl?raw';
import sheetsCode from './sheets.wgsl?raw';
import skinCode from './skin.wgsl?raw';
import stonesCode from './stones.wgsl?raw';
import strandsCode from './strands.wgsl?raw';
import strewnCode from './strewn.wgsl?raw';
import woodCode from './wood.wgsl?raw';

/*
 * How the outside of matter looks from close by: the patterns that a recipe can name for a surface of a specimen, under
 * the names that it gives them. Each is a function of the same name in one of the files beside this one.
 */

/** The names, each in the place of the number that a shader knows it by. The first stands in for what the kit lacks. */
const LOOKS = [
  'plain',
  'glassy',
  'milky',
  'flaky',
  'hollow',
  'soft',
  'ribbed',
  'beaded',
  'wound',
  'rimmed',
  'netted',
  'celled',
  'luminous',
  'downy',
  'fired',
  'painted',
  'bare',
  'rusted',
  'weathered',
  'glass',
  'wooden',
  'earthy',
  'rooty',
  'stony',
  'leafy',
  'dewy',
  'frosted',
  'rocky',
  'tarred',
  'withered',
  'veined',
  'woven',
  'spun',
  'stranded',
  'furrowed',
  'wrinkled',
  'scaly',
  'banded',
  'gravelly',
  'sandy',
  'grassy',
  'poured',
  'paved',
  'hewn',
] as const;

/** The number that shaders know a look by. One that the kit does not have shows as the plain one. */
export function numberOfMatter(name = 'plain'): number {
  return Math.max(0, (LOOKS as readonly string[]).indexOf(name));
}

/** A pipeline is told in these which looks it has to know, one bit for each. */
const KNOWS = ['knows_first', 'knows_rest'] as const;
const BITS = 32;

/**
 * What a pipeline is given, so that it knows no looks but these. A chip takes many times longer to build one that knows
 * them all, and some chips then work out all of them at each pixel, whichever of them it asks for.
 */
export function knowsOnly(names: Iterable<string | undefined>): Readonly<Record<string, number>> {
  const numbers = new Set([...names].map(numberOfMatter));
  return Object.fromEntries(
    KNOWS.map((name, nth) => {
      const own = [...numbers].filter((number) => Math.floor(number / BITS) === nth);
      return [name, own.reduce((all, number) => all + 2 ** (number % BITS), 0)];
    }),
  );
}

/**
 * The files of all these looks, and the function that asks the right one. A shader that uses them says what a `Stuff` is,
 * and binds the rows of the specimen, because a grain is found among them.
 */
export function piecesOfMatter(): readonly { readonly file: string; readonly code: string }[] {
  const patterns = LOOKS.slice(1).map((name, nth) => {
    const number = nth + 1;
    const isKnown = `(${KNOWS[Math.floor(number / BITS)]} & ${2 ** (number % BITS)}u) != 0`;
    return `    case ${name.toUpperCase()}: { if (${isKnown}) { return ${name}(speck, plainly); } }`;
  });
  const code = `
${LOOKS.map((name, number) => `const ${name.toUpperCase()} = ${number}u;`).join('\n')}

${KNOWS.map((name) => `override ${name} = 0xffffffffu;`).join('\n')}

fn look_of(speck: Speck, plainly: Looked) -> Looked {
  switch speck.stuff.look {
${patterns.join('\n')}
    default: {}
  }
  return plainly;
}
`;
  return [
    { file: 'kit/looks/matter/matter.wgsl', code: matterCode },
    { file: 'kit/looks/matter/built.wgsl', code: builtCode },
    { file: 'kit/looks/matter/crystal.wgsl', code: crystalCode },
    { file: 'kit/looks/matter/glass.wgsl', code: glassCode },
    { file: 'kit/looks/matter/grains.wgsl', code: grainsCode },
    { file: 'kit/looks/matter/hollow.wgsl', code: hollowCode },
    { file: 'kit/looks/matter/living.wgsl', code: livingCode },
    { file: 'kit/looks/matter/luminous.wgsl', code: luminousCode },
    { file: 'kit/looks/matter/metal.wgsl', code: metalCode },
    { file: 'kit/looks/matter/wood.wgsl', code: woodCode },
    { file: 'kit/looks/matter/earth.wgsl', code: earthCode },
    { file: 'kit/looks/matter/strewn.wgsl', code: strewnCode },
    { file: 'kit/looks/matter/sand.wgsl', code: sandCode },
    { file: 'kit/looks/matter/rock.wgsl', code: rockCode },
    { file: 'kit/looks/matter/stones.wgsl', code: stonesCode },
    { file: 'kit/looks/matter/sheets.wgsl', code: sheetsCode },
    { file: 'kit/looks/matter/leaf.wgsl', code: leafCode },
    { file: 'kit/looks/matter/cloth.wgsl', code: clothCode },
    { file: 'kit/looks/matter/strands.wgsl', code: strandsCode },
    { file: 'kit/looks/matter/skin.wgsl', code: skinCode },
    { file: 'kit/looks/matter/hair.wgsl', code: hairCode },
    { file: 'kit/looks/matter/drop.wgsl', code: dropCode },
    { file: 'kit/looks/matter/beds.wgsl', code: bedsCode },
    { file: 'kit/looks/matter/matter.ts', code },
  ];
}
