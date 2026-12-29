import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { foldersSharedBy, type World } from '../../contract/world.ts';
import { CannotCook } from '../cannot.ts';
import { keyOf } from '../pack/key.ts';
import { lightRecipes, packOf, readmeOf } from '../pack/make.ts';
import { openPack, writePack } from '../pack/pack.ts';
import { type Pointer, pointerIn } from '../pack/pointer.ts';
import { fileOf, groundOf, laidUnder, recipesOf, subjectOf, type Told } from '../pack/recipes.ts';
import { shelfInMemory } from '../shelf.ts';
import { bytesInWords } from '../words.ts';
import { gatherCrew } from '../work/crew.ts';
import { keptIn } from '../work/kept.ts';
import { rememberedBy } from '../work/record.ts';
import { cook, type Say } from './cook.ts';
import { filesIn, recipesIn, TOP, worldAsked } from './recipes.ts';

/** A pack that fits a world: what it is of, its key, and the address of the folder that it lies in if anybody made it. */
export interface PackAsked extends Pick<Pointer, 'of' | 'address' | 'licence'> {
  readonly key: string;
}

/**
 * The packs that a world can take, with the key of the one that fits. Nobody has looked yet whether there is one. What is
 * wrong with a file that points to packs is told as a fault.
 */
export async function packsAsked(folder: string): Promise<(PackAsked | { readonly fault: string })[]> {
  const shared = foldersSharedBy(recipesIn(folder)).map(({ folder }) => join(TOP, folder));
  const folders = [folder, ...shared].filter((folder) => existsSync(folder));
  const pointers = folders.flatMap((folder) => filesIn(folder, /\.pack$/));
  return Promise.all(
    pointers.map(async (file) => {
      const pointer = pointerIn(file);
      if ('fault' in pointer) return pointer;
      const { of, address, licence, sample } = pointer;
      const laid = laidUnder(of, sample, folders.flatMap(recipesIn));
      const others = [fileOf(`the sample in ${file.path}.json`, [laid])];
      const asked = worldAsked('pack', [folder], { others });
      if ('fault' in asked) return asked;
      const memory = rememberedBy(gatherCrew(1), shelfInMemory(), undefined);
      return { of, address, licence, key: await keyOf(asked.world, of, memory) };
    }),
  );
}

/**
 * Cooks a pack out of the whole recipe of a ground, into a folder that bears its key, and proves the world with it. It
 * answers whether all went well.
 */
export async function pack(given: readonly string[], cooked: string, say: Say): Promise<boolean> {
  const [folder, ground, ...more] = given;
  if (folder === undefined || ground === undefined || more.length > 0) {
    say(
      'Name the folder of a world, and the folder with the whole recipe of the ground that is to go into a pack, as in\n\n  npm run pack -- content/cosmos ../new-york',
    );
    return false;
  }
  const missing = [folder, ground].find((folder) => !existsSync(folder));
  if (missing !== undefined) {
    say(`There is no folder "${missing}". Give the way to it from ${process.cwd()}.`);
    return false;
  }
  const brought = recipesIn(ground);
  const about = new Set(brought.flatMap((file) => recipesOf(file).map(subjectOf)));
  const all = await packsAsked(folder);
  const asked = all.find((one): one is PackAsked => 'of' in one && about.has(groundOf(one.of)));
  if (!asked) {
    const faults = all.flatMap((one) => ('fault' in one ? [one.fault] : []));
    say(
      [
        `Nothing in ${folder} points to packs of the ground that ${ground} describes. A file that ends in ".pack" does so, beside the recipes of that ground.`,
        ...faults,
      ].join('\n\n'),
    );
    return false;
  }
  const read = worldAsked('pack', [folder], { others: brought });
  if ('fault' in read) {
    say(read.fault);
    return false;
  }
  const { world } = read;
  return packed(folder, { world, recipes: lightRecipes(world, asked.of, brought) }, asked, cooked, say);
}

/** The world with the whole of the ground in it, and the light recipes that go into the pack. */
interface Whole {
  readonly world: World;
  readonly recipes: readonly Told[];
}

/** The whole recipe is let go of by now. That of a city takes more memory than all that is made from it. */
async function packed(
  folder: string,
  { world, recipes }: Whole,
  asked: PackAsked,
  cooked: string,
  say: Say,
): Promise<boolean> {
  const { of, address, licence, key } = asked;
  say(`The pack of ${groundOf(of)} that fits has the key ${key}.`);
  const into = join(cooked, 'packs', key);
  rmSync(into, { recursive: true, force: true });
  const crew = gatherCrew();
  try {
    const memory = keptIn(join(cooked, 'steps'), crew, rememberedBy(crew, shelfInMemory(), undefined));
    const made = await packOf(world, of, recipes, memory);
    memory.tidy();
    writePack(into, { ...made, key }, made.files, readmeOf(made, licence));
    const bytes = made.files.reduce((sum, { file }) => sum + file.length, 0);
    say(`It holds ${made.files.length} pages, which take ${bytesInWords(bytes)}.\n`);
  } catch (error) {
    if (!(error instanceof CannotCook)) throw error;
    say(`Nothing can be cooked from these recipes as they stand.\n\n${error.message}`);
    return false;
  } finally {
    await crew.dismiss();
  }
  const opened = await openPack(into, { of, key });
  if ('fault' in opened) {
    say(`The pack in ${into} cannot be used. ${opened.fault}`);
    return false;
  }
  say('Now the world is cooked and proved with it.\n');
  if (!(await cook([folder], cooked, say, [opened]))) return false;
  say(`\nThe pack lies in ${into}. A build looks for it at ${address}${key}.tar`);
  return true;
}
