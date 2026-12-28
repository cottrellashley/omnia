import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { cook, type Say } from '../../cook/command/cook.ts';
import { worldAsked } from '../../cook/command/recipes.ts';

/**
 * The worlds that the plain page can open, by the folders that hold their recipes. The folder of each bears the name of
 * its release. The page opens the first of them that is there, unless somebody names another one.
 */
export const WORLDS: readonly string[] = ['content/cosmos', 'tests/worlds/one', 'tests/worlds/two'];

/** What the page is told of the worlds beside it. */
export interface Offered {
  /** The name of the world that opens where nobody names one. */
  readonly first: string;
  /** The names of all those that lie on the site. */
  readonly there: readonly string[];
}

/**
 * Cooks worlds into a folder of the site, each into a folder under its own name. A world whose recipes are not there yet,
 * or cannot be cooked, does not keep the others from the site. It is said what is missing, and why.
 */
export async function cookWorlds(
  repository: string,
  into: string,
  worlds: readonly string[],
  say: Say,
): Promise<Offered> {
  const [first] = worlds.filter((world) => existsSync(join(repository, world)));
  const there: string[] = [];
  for (const world of worlds) {
    const name = basename(world);
    const said: string[] = [];
    const isFine = await cook([join(repository, world)], into, (line) => said.push(line));
    if (isFine && existsSync(join(into, name))) {
      there.push(name);
      nameSources(join(repository, world), join(into, name));
    } else
      say(`The world in ${world} is not on the site.\n\n${isFine ? anotherName(name) : said.join('\n')}\n`);
  }
  if (first === undefined || there.length === 0) throw new Error('There is no world to put on the site.');
  // What the cook remembers for the next time is of no use to a page.
  for (const world of readdirSync(into)) rmSync(join(into, world, 'record.json'), { force: true });
  return { first: basename(first), there };
}

/** Writes the sources of a world into a file beside its pages, for the page to name them. Most of them ask for that. */
function nameSources(recipes: string, folder: string): void {
  const asked = worldAsked('cook', [recipes]);
  if ('world' in asked) writeFileSync(join(folder, 'sources.json'), JSON.stringify(asked.world.sources));
}

function anotherName(name: string): string {
  return `Its folder is called "${name}", and its release has another name. Give both the same one.`;
}
