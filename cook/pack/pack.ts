import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import type { Id } from '../../contract/names.ts';
import { hashOf as nameOf, type PageName } from '../../contract/pages.ts';
import type { RecipeFile } from '../../contract/world.ts';
import { type Block, ballUnder } from '../block.ts';
import type { Carried, Stands } from '../lives/standing.ts';
import { together } from '../lives/standing.ts';
import { standsOn } from '../lives/stands.ts';
import type { Made } from '../made.ts';
import { type Shelf, shelfIn, writeWhole } from '../shelf.ts';
import { inTurns } from '../work/turns.ts';
import type { PagesOfGround } from './key.ts';
import { fileOf, groundOf, type Told } from './recipes.ts';

/*
 * A pack: a piece of ground that was cooked at another time, and maybe on another machine.
 *
 * To cook a whole city takes minutes and much memory, and its recipe is hundreds of megabytes. Nearly all of both goes into
 * what stands there. So a pack holds the finished pages of that. Beside them it holds a light recipe of the ground, with no
 * more in it than the wide pictures are made from, and a list that tells the directory what each page is. A world takes the
 * light recipe in the place of its own, and is cooked as any other.
 *
 * It is a folder:
 *
 *   README.txt     what it is, whose work it is made from, and on what terms anybody may use it
 *   pack.json      what it is a pack of, its key, and the hashes of the next two
 *   recipes.json   the light recipe, and those of things that have to go with it
 *   lives.json     the list of the pages
 *   pages/         the pages, each under its name
 */

export interface Pack {
  readonly of: Id;
  readonly key: string;
  readonly recipes: readonly Told[];
  readonly lives: Omit<PagesOfGround, 'files'>;
  /** Where its pages lie. */
  readonly pages: Shelf;
}

/** What `pack.json` says. */
interface Head extends Pick<Pack, 'of' | 'key'> {
  readonly hashes: { readonly recipes: string; readonly lives: string };
}

const [README, HEAD, RECIPES, LIVES, PAGES] = [
  'README.txt',
  'pack.json',
  'recipes.json',
  'lives.json',
  'pages',
];

/** Writes a pack into an empty folder. */
export function writePack(
  folder: string,
  { of, key, recipes, lives }: Omit<Pack, 'pages'>,
  files: PagesOfGround['files'],
  readme: string,
): void {
  const shelf = shelfIn(join(folder, PAGES));
  for (const file of files) shelf.put(file);
  const [ofRecipes, ofLives] = [JSON.stringify(recipes), JSON.stringify(lives)];
  const head: Head = { of, key, hashes: { recipes: sha256(ofRecipes), lives: sha256(ofLives) } };
  writeWhole(join(folder, README), readme);
  writeWhole(join(folder, RECIPES), ofRecipes);
  writeWhole(join(folder, LIVES), ofLives);
  writeWhole(join(folder, HEAD), JSON.stringify(head));
}

/** Opens a pack, or says why nobody can use it. It is whole, and is the one that was asked for, or it is not opened. */
export async function openPack(
  folder: string,
  asked: Pick<Pack, 'of' | 'key'>,
): Promise<Pack | { readonly fault: string }> {
  const missing = [README, HEAD, RECIPES, LIVES, PAGES].filter((name) => !existsSync(join(folder, name)));
  if (missing.length > 0) return { fault: `It has no ${missing.join(' and no ')}.` };
  const [head, ofRecipes, ofLives] = [HEAD, RECIPES, LIVES].map((name) => {
    return readFileSync(join(folder, name), 'utf8');
  }) as [string, string, string];
  const { of, key, hashes } = JSON.parse(head) as Head;
  if (of !== asked.of) return { fault: `It is a pack of "${of}".` };
  if (key !== asked.key) return { fault: `Its key is ${key}, and ${asked.key} was asked for.` };
  if (sha256(ofRecipes) !== hashes.recipes) return { fault: `Its ${RECIPES} is not what was packed.` };
  if (sha256(ofLives) !== hashes.lives) return { fault: `Its ${LIVES} is not what was packed.` };
  const lives = JSON.parse(ofLives) as Pack['lives'];
  const pages = shelfIn(join(folder, PAGES));
  const fault = await wrongPageIn(pages, lives);
  if (fault !== undefined) return { fault };
  return { of, key, recipes: JSON.parse(ofRecipes) as Told[], lives, pages };
}

const AT_ONCE = 8;

/** A page is named by the hash of what it holds, so any that is missing or damaged is found by its name. */
async function wrongPageIn(shelf: Shelf, { list }: Pack['lives']): Promise<string | undefined> {
  const wrong = await inTurns(list.pages, AT_ONCE, async ({ entry: { page, bytes } }) => {
    const file = shelf.read(page);
    if (!file) return [`Its page ${page} is missing.`];
    return file.length === bytes && (await isNamed(file, page)) ? [] : [`Its page ${page} is damaged.`];
  });
  return wrong.flat()[0];
}

async function isNamed(file: Uint8Array, name: PageName): Promise<boolean> {
  try {
    return (await nameOf(new Uint8Array(inflateRawSync(file)))) === name;
  } catch {
    return false;
  }
}

/** The recipes that packs bring to a world, each in a file of its own. */
export function recipesOfPacks(packs: readonly Pack[]): RecipeFile[] {
  return packs.map(({ of, recipes }) => fileOf(`the pack of ${of}.json`, recipes));
}

/** What stands on the ground of a thing, where that of some grounds has come in packs. */
export function standsWith(packs: readonly Pack[]): Stands {
  if (packs.length === 0) return standsOn;
  const packed = new Set(packs.map(({ of }) => of));
  const others = new WeakMap<Block, Block>();
  return async (block, of, memory) => {
    // Whoever knows a kind asks for the grounds of a block again and again, and remembers them by the block.
    const rest = others.get(block) ?? {
      ...block,
      ground: (id: Id) => (packed.has(id) ? undefined : block.ground(id)),
    };
    others.set(block, rest);
    const here = packs.filter((pack) => ballUnder(block, pack.of)?.of === of);
    const all = [...(await standsOn(rest, of, memory)), ...here.map(carriedBy)];
    return [...Map.groupBy(all, ({ value }) => value.plate).values()].map(together);
  };
}

function carriedBy({ of, lives: { list, ...ball } }: Pack): Made<Carried> {
  return { value: { ...ball, standing: [], made: [list] }, from: [calledPack(of)] };
}

function calledPack(of: Id): string {
  return `the pack with ${groundOf(of)}`;
}

/** What the pages in some packs rest on, by names as those of the pieces of recipes: which pack it is. */
export function piecesOfPacks(packs: readonly Pack[]): Readonly<Record<string, string>> {
  return Object.fromEntries(packs.map(({ of, lives }) => [calledPack(of), sha256(JSON.stringify(lives))]));
}

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}
