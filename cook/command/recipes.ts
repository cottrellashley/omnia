import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { withCommas } from '../../contract/checked.ts';
import { type RecipeFile, readWorld, type World } from '../../contract/world.ts';
import { inOrder } from '../block.ts';
import { looksInTheKit } from '../looks.ts';

/** Every file of recipes in a folder and in the folders under it, in the order of their paths. */
export function recipesIn(folder: string): RecipeFile[] {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.(?:ya?ml|json)$/.test(path))
    .map((path) => join(folder, path))
    .sort(inOrder)
    .map((path) => ({ path: path.split(sep).join('/'), text: readFileSync(path, 'utf8') }));
}

/** How many faults a command tells at once. A program that writes recipes can make the same slip in each building. */
const MOST_TOLD = 100;

/** What a command was asked to do, and what it answers where that makes no sense. */
export type Asked = { readonly world: World; readonly folder: string } | { readonly fault: string };

/** Reads the world that a command names, or says what is wrong: with the command, or with the recipes. */
export function worldAsked(command: string, given: readonly string[]): Asked {
  const [folder, ...more] = given;
  if (folder === undefined || more.length > 0) {
    const example = `npm run ${command} -- tests/worlds/one`;
    return { fault: `Name the one folder that holds the recipes of a world, as in\n\n  ${example}` };
  }
  if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) {
    return { fault: `There is no folder "${folder}". Give the way to it from ${process.cwd()}.` };
  }
  const files = recipesIn(folder);
  if (files.length === 0) {
    return {
      fault: `The folder "${folder}" holds no recipes. They lie in files that end in ".yaml" or ".json".`,
    };
  }
  const { world, faults } = readWorld(files, looksInTheKit);
  if (world) return { world, folder };
  const lines = faults
    .slice(0, MOST_TOLD)
    .map(({ path, line, said }) => `${path}:${line}\n  ${said.replaceAll('\n', '\n  ')}`);
  if (faults.length > MOST_TOLD) {
    const more = withCommas(faults.length - MOST_TOLD);
    lines.push(`And ${more} more. Mend these first, because one slip of a program is often behind them all.`);
  }
  const [count, them] =
    faults.length === 1 ? ['One thing is', 'it is'] : [`${withCommas(faults.length)} things are`, 'they are'];
  return {
    fault: `${count} wrong in the recipes. Nothing can be cooked until ${them} mended.\n\n${lines.join('\n\n')}`,
  };
}
