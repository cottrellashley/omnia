import bricksCode from './bricks.wgsl?raw';
import bridgesCode from './bridges.wgsl?raw';
import groundsCloseCode from './grounds-close.wgsl?raw';
import rimsCode from './rims.wgsl?raw';
import { ROOFINGS } from './roofs.ts';
import roofsCode from './roofs.wgsl?raw';
import roofsCloseCode from './roofs-close.wgsl?raw';
import rowsCode from './rows.wgsl?raw';
import shopsCode from './shops.wgsl?raw';
import stairsCode from './stairs.wgsl?raw';
import { WALLS } from './walls.ts';
import wallsCode from './walls.wgsl?raw';
import closeCode from './walls-close.wgsl?raw';
import streetCode from './walls-street.wgsl?raw';
import windowsCode from './walls-windows.wgsl?raw';

/*
 * How the walls and the roofs of buildings are drawn. Each sort of wall in walls.ts has a function in walls.wgsl, and each
 * sort of roof in roofs.ts has one in roofs.wgsl: `punched` is drawn by `punched_wall`, and `gravel` by `gravel_roof`. So
 * a new sort is a line in a list and a function beside it. The parts of a bridge have a file of their own.
 */

/** The files that draw walls and roofs, and the functions that ask the right one. A shader that uses them needs the stripes and the noise as well. */
export function piecesOfBuildings(): readonly { readonly file: string; readonly code: string }[] {
  const sorts = [
    { given: 'on: OnWall', sorts: WALLS, kind: 'wall' },
    { given: 'on: OnRoof', sorts: ROOFINGS, kind: 'roof' },
  ].map(({ given, sorts, kind }) => {
    const names = sorts.map(({ name }) => name);
    const cases = names.map((name, number) => `    case ${number}: { return ${name}_${kind}(on); }`);
    return `
fn ${kind}_of(sort: u32, ${given}) -> Painted {
  switch sort {
${cases.slice(1).join('\n')}
    default: { return plain_${kind}(on); }
  }
}
`;
  });
  // The files ask for a sort of wall by its name.
  const numbers = WALLS.map(({ name }, number) => `const ${name.toUpperCase()} = ${number}u;`);
  return [
    { file: 'kit/looks/walls.wgsl', code: wallsCode },
    { file: 'kit/looks/walls-windows.wgsl', code: windowsCode },
    { file: 'kit/looks/walls-street.wgsl', code: streetCode },
    { file: 'kit/looks/walls-close.wgsl', code: closeCode },
    { file: 'kit/looks/shops.wgsl', code: shopsCode },
    { file: 'kit/looks/stairs.wgsl', code: stairsCode },
    { file: 'kit/looks/bricks.wgsl', code: bricksCode },
    { file: 'kit/looks/roofs.wgsl', code: roofsCode },
    { file: 'kit/looks/roofs-close.wgsl', code: roofsCloseCode },
    { file: 'kit/looks/grounds-close.wgsl', code: groundsCloseCode },
    { file: 'kit/looks/rims.wgsl', code: rimsCode },
    { file: 'kit/looks/rows.wgsl', code: rowsCode },
    { file: 'kit/looks/bridges.wgsl', code: bridgesCode },
    { file: 'kit/looks/buildings.ts', code: [...numbers, ...sorts].join('\n') },
  ];
}
