import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { cook, type Say } from '../../cook/command/cook.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { type Pack, recipesOfPacks } from '../../cook/pack/pack.ts';
import { type Fetching, withPacks } from './packs.ts';

/**
 * The worlds that the plain page can open, by the folders that hold their recipes. The folder of each bears the name of
 * its release. The page opens the first of them that is there, unless somebody names another one.
 */
export const WORLDS: readonly string[] = ['content/cosmos', 'tests/worlds/one', 'tests/worlds/two'];

/** What the page is told of the worlds beside it. */
export interface Offered {
  /** The name of the world that opens where nobody names one. It is always there. */
  readonly first: string;
  /** All those that lie on the site, by their names, and the revision of each. */
  readonly there: ReadonlyMap<string, string>;
}

/**
 * Cooks worlds into a folder of the site, each into a folder under its own name. A world whose recipes are not there yet,
 * or cannot be cooked, does not keep the others from the site. It is said what is missing, and why. With `fetching` it
 * looks for the packs that a world can take, and uses those that it finds.
 *
 * Without the world that opens first, a visitor would find nothing. So where that one cannot be cooked there is no site at
 * all, and the host goes on with the last one that was whole.
 */
export async function cookWorlds(
  repository: string,
  into: string,
  worlds: readonly string[],
  say: Say,
  fetching?: Fetching,
): Promise<Offered> {
  const [first] = worlds.filter((world) => existsSync(join(repository, world)));
  const there = new Map<string, string>();
  for (const world of worlds) {
    const [name, recipes] = [basename(world), join(repository, world)];
    const { isFine, said, packs } = await cookedAnyway(recipes, into, say, fetching);
    if (isFine && existsSync(join(into, name))) {
      there.set(name, revisionOf(join(into, name, 'pages')));
      nameSources(recipes, packs, join(into, name));
    } else say(`The world in ${world} is not on the site.\n\n${isFine ? anotherName(name) : said}\n`);
  }
  if (first === undefined || there.size === 0) throw new Error('There is no world to put on the site.');
  if (!there.has(basename(first))) {
    throw new Error(
      `The world in ${first} is the one that opens first, and it is not on the site. What is wrong with it stands above. Mend that and build again. Until then no site is built, and the one that is online stays as it is.`,
    );
  }
  // What the cook remembers for the next time is of no use to a page.
  for (const world of readdirSync(into)) rmSync(join(into, world, 'record.json'), { force: true });
  return { first: basename(first), there };
}

/**
 * Cooks a world with the packs that fit it. If anything goes wrong with those, it is cooked once more without them, so that
 * a pack can never keep a world from the site.
 */
async function cookedAnyway(recipes: string, into: string, say: Say, fetching?: Fetching) {
  const cookedWith = async (packs: readonly Pack[]) => {
    const said: string[] = [];
    const isFine = await cook([recipes], into, (line) => said.push(line), packs);
    return { isFine, said: said.join('\n'), packs };
  };
  if (!fetching || !existsSync(recipes)) return cookedWith([]);
  return withPacks(recipes, fetching, say, async (packs) => {
    const cooking = cookedWith(packs);
    if (packs.length === 0) return cooking;
    const first = await cooking.catch((error) => ({ isFine: false, said: `${error}`, packs }));
    if (first.isFine) return first;
    const which = packs.map(({ of }) => `"${of}"`).join(' and ');
    say(
      `NO PACK. ${recipes} cannot be cooked with the pack of ${which}, so it is cooked without.\n\n${first.said}\n`,
    );
    return cookedWith([]);
  });
}

/**
 * A hash of all the pages of a cooked world. It is another one as soon as one of them holds something else, though the
 * pages of the directory keep their names. So a browser can tell this world from one that it has seen before (D-0197).
 */
export function revisionOf(pages: string): string {
  const hash = createHash('sha256');
  for (const name of readdirSync(pages).sort()) hash.update(name).update(readFileSync(join(pages, name)));
  return hash.digest('hex').slice(0, 16);
}

/** Writes the sources of a world into a file beside its pages, for the page to name them. Most of them ask for that. */
function nameSources(recipes: string, packs: readonly Pack[], folder: string): void {
  const asked = worldAsked('cook', [recipes], { others: recipesOfPacks(packs) });
  if ('world' in asked) writeFileSync(join(folder, 'sources.json'), JSON.stringify(asked.world.sources));
}

function anotherName(name: string): string {
  return `Its folder is called "${name}", and its release has another name. Give both the same one.`;
}
