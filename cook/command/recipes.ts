import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { withCommas } from '../../contract/checked.ts';
import type { FaultInFile } from '../../contract/fit/records.ts';
import {
  foldersSharedBy,
  type OwnCheck,
  type RecipeFile,
  readWorld,
  type World,
  type WorldReading,
} from '../../contract/world.ts';
import { inOrder } from '../block.ts';
import { distinctModules, expandedRecipes, ModuleFault } from '../modules/expand.ts';
import { withOthers } from '../pack/recipes.ts';
import { withChronologies } from './chronology.ts';

/** The top of the repository. The folders that worlds share are found from here. */
export const TOP = resolve(import.meta.dirname, '../..');

/** Every file of recipes in a folder and in the folders under it, in the order of their paths. */
export function recipesIn(folder: string): RecipeFile[] {
  return expandedRecipes(filesIn(folder, /\.(?:ya?ml|json)$/));
}

/** The files in a folder and in the folders under it whose names end in some way, in the order of their paths. */
export function filesIn(folder: string, ending: RegExp): RecipeFile[] {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((path) => ending.test(path))
    .map((path) => join(folder, path))
    .sort(inOrder)
    .map((path) => ({ path: path.split(sep).join('/'), text: readFileSync(path, 'utf8') }));
}

/** How many faults a command tells at once. A program that writes recipes can make the same slip in each building. */
const MOST_TOLD = 100;

/**
 * The recipes that a world shares with others, or what is wrong with the folders that its release names. A file that the
 * world holds already is not read twice.
 */
export function recipesSharedBy(own: readonly RecipeFile[], top = TOP): Shared {
  const held = new Set(own.map(({ path }) => resolve(path)));
  const files: RecipeFile[] = [];
  const faults: FaultInFile[] = [];
  for (const { folder, wrong } of foldersSharedBy(own)) {
    const whole = join(top, folder);
    if (!isFolder(whole)) {
      const said = `There is no folder "${folder}" in the repository. Give the way to it from the top, as in content/matter, or take it out.`;
      faults.push(wrong(said));
      continue;
    }
    const found = recipesIn(whole);
    if (found.length === 0) faults.push(wrong(`The folder "${folder}" ${HOLDS_NONE}`));
    for (const file of found) {
      const { path } = file;
      if (held.has(resolve(path))) continue;
      held.add(resolve(path));
      files.push({ ...file, path: relative(top, path).split(sep).join('/') });
    }
  }
  distinctModules([...own, ...files]);
  return { files, faults };
}

/** The files of the folders that a world shares, and what is wrong with how it names them. */
export interface Shared {
  readonly files: readonly RecipeFile[];
  readonly faults: readonly FaultInFile[];
}

const HOLDS_NONE = 'holds no recipes. They lie in files that end in ".yaml" or ".json".';

function isFolder(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

/** What a command was asked to do, and what it answers where that makes no sense. */
export type Asked = { readonly world: World; readonly folder: string } | { readonly fault: string };

/** What a command brings to the recipes of a world that it reads. */
export interface Brought {
  /** A command that knows more than the contract does has a check of its own. */
  readonly check?: OwnCheck;
  /** Recipes that take the place of those that are about the same. */
  readonly others?: readonly RecipeFile[];
}

/** Reads the world that a command names, or says what is wrong: with the command, or with the recipes. */
export function worldAsked(command: string, given: readonly string[], brought: Brought = {}): Asked {
  try {
    return askedFor(command, given, brought);
  } catch (error) {
    if (error instanceof ModuleFault) return { fault: error.message };
    throw error;
  }
}

function askedFor(command: string, given: readonly string[], { check, others = [] }: Brought = {}): Asked {
  const [folder, ...more] = given;
  if (folder === undefined || more.length > 0) {
    const example = `npm run ${command} -- tests/worlds/one`;
    return { fault: `Name the one folder that holds the recipes of a world, as in\n\n  ${example}` };
  }
  if (!isFolder(folder)) {
    return { fault: `There is no folder "${folder}". Give the way to it from ${process.cwd()}.` };
  }
  const own = recipesIn(folder);
  if (own.length === 0) return { fault: `The folder "${folder}" ${HOLDS_NONE}` };
  const shared = recipesSharedBy(own);
  // Without a folder that is not there, much else would seem to be missing. So that is told first, and alone.
  const { world, faults }: WorldReading =
    shared.faults.length > 0 ? { faults: shared.faults } : readWorld(filesFrom(own, shared, others), check);
  if (world) return { world, folder };
  const [count, them] =
    faults.length === 1 ? ['One thing is', 'it is'] : [`${withCommas(faults.length)} things are`, 'they are'];
  return {
    fault: `${count} wrong in the recipes. Nothing can be cooked until ${them} mended.\n\n${told(faults)}`,
  };
}

function filesFrom(
  own: readonly RecipeFile[],
  { files }: Shared,
  others: readonly RecipeFile[],
): readonly RecipeFile[] {
  const all = [...own, ...files];
  return withChronologies(others.length === 0 ? all : withOthers(all, others), TOP);
}

/** Faults in recipes, each under the file and the line where it lies. */
export function told(faults: readonly FaultInFile[]): string {
  const lines = faults
    .slice(0, MOST_TOLD)
    .map(({ path, line, said }) => `${path}:${line}\n  ${said.replaceAll('\n', '\n  ')}`);
  if (faults.length > MOST_TOLD) {
    const more = withCommas(faults.length - MOST_TOLD);
    lines.push(`And ${more} more. Mend these first, because one slip of a program is often behind them all.`);
  }
  return lines.join('\n\n');
}
