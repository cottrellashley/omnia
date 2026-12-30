import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { FaultInFile } from '../../contract/fit/records.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../cannot.ts';
import type { Stands } from '../lives/standing.ts';
import { ownCheck } from '../own-check.ts';
import { type Pack, recipesOfPacks, standsWith } from '../pack/pack.ts';
import { faultsIn } from '../prove.ts';
import { cookWorld, type Kitchen } from '../release.ts';
import { type Shelf, shelfIn, writeWhole } from '../shelf.ts';
import { thisCook } from '../version.ts';
import { bytesInWords, inShort } from '../words.ts';
import { readRecord, writeRecord } from '../work/cache.ts';
import { gatherCrew } from '../work/crew.ts';
import { type CookRecord, changesSince, type Memory, reachedFrom, rememberedBy } from '../work/record.ts';
import { told, worldAsked } from './recipes.ts';
import { counted, describedBy, inColumns, notCooked, notMadeYet } from './summary.ts';

/** How many of the pictures that nobody has made yet are named one by one. */
const MOST_DEBTS = 12;

/** Says a line to whoever runs a command. */
export type Say = (line: string) => void;

/**
 * Cooks the recipes of a world into pages, proves them, and leaves them in the folder of the release. Whatever an
 * earlier cook has left there is used again where it still holds. It answers whether all went well.
 *
 * What stands on a ground may have been cooked before, and come in a pack. The light recipe in that takes the place of what
 * the world tells of the ground.
 *
 * A look or a part that the kit does not have is told, and so is what leads nowhere. Neither stops it. The recipes and the
 * kit are written side by side, and a world with some grey ground is better than no world.
 */
export async function cook(
  given: readonly string[],
  cooked: string,
  say: Say,
  packs: readonly Pack[] = [],
  /** Publishing discards incremental build metadata. Do not materialise it on that path. */
  output: 'incremental' | 'publish' = 'incremental',
): Promise<boolean> {
  const strange: FaultInFile[] = [];
  const asked = worldAsked('cook', given, {
    check: (records) => {
      strange.push(...ownCheck(records));
      return [];
    },
    others: recipesOfPacks(packs),
  });
  if ('fault' in asked) {
    say(asked.fault);
    return false;
  }
  const { world, folder } = asked;
  say(`The recipes in ${folder} are sound. ${describedBy(world)}\n`);
  if (strange.length > 0) {
    const things = strange.length === 1 ? 'One thing in them is' : `${strange.length} things in them are`;
    say(`${things} not right yet. They are cooked all the same.\n\n${told(strange)}\n`);
  }
  const own = join(cooked, world.release.name);
  const [shelf, path] = [shelfIn(join(own, 'pages')), join(own, 'record.json')];
  const before = output === 'incremental' && existsSync(path) ? await readRecord(path) : undefined;

  const start = performance.now();
  const crew = gatherCrew();
  const cook = thisCook();
  const memory = rememberedBy(crew, shelf, before?.cook === cook ? before : undefined);
  const kitchen = { shelf, crew, cook, memory, packs, stands: standsWith(packs) };
  const came = await cookedAndProved(world, kitchen, say).finally(() => crew.dismiss());
  if (!came) return false;
  const { record, faults } = came;
  say(timed('All of it, on this machine', (performance.now() - start) / 1000));
  if (faults.length > 0) {
    say(
      '\nThese pages are not fit to be shown. Where a tile is too heavy, simpler recipes mend that. For anything',
    );
    say(`else the cook is to blame, and not the recipes.\n\n${inShort(faults)}`);
    return false;
  }
  if (output === 'incremental') await writeRecord(path, record);
  // A page names whoever made what it shows. Most of them ask for that.
  writeWhole(join(own, 'sources.json'), JSON.stringify(world.sources));
  for (const line of ['', ...pagesOf(record, shelf)]) say(line);
  if (before) say(`\n${sinceLast(before, record)}`);
  say(
    '\nOn every date and at every width there is a true picture, a labelled diagram, a plain "nothing here", or a plain "not made yet".',
  );
  for (const line of notMadeYet(world, MOST_DEBTS)) say(line);
  say(`\nNo page holds these yet: ${notCooked(world).join('; ')}.`);
  say(`The pages lie in ${join(own, 'pages')}.`);
  return true;
}

/** Cooks a world, and lets the same crew and the same memory prove it, or says why nothing can be cooked. */
async function cookedAndProved(
  world: World,
  kitchen: Kitchen & { readonly memory: Memory; readonly stands: Stands },
  say: Say,
) {
  const record = await pagesFor(world, kitchen, say);
  if (!record) return undefined;
  const proving = performance.now();
  const faults = await faultsIn(world, kitchen.shelf, kitchen.stands, kitchen.memory);
  say(timed('Prove the release', (performance.now() - proving) / 1000));
  return { record, faults };
}

async function pagesFor(world: World, kitchen: Kitchen, say: Say) {
  try {
    return await cookWorld(world, {
      ...kitchen,
      tell: (stage, seconds) => say(timed(stage, seconds)),
    });
  } catch (error) {
    if (!(error instanceof CannotCook)) throw error;
    say(`\nNothing can be cooked from these recipes as they stand.\n\n${error.message}`);
    return undefined;
  }
}

function timed(stage: string, seconds: number): string {
  return `  ${stage.padEnd(40)}${`${seconds.toFixed(1)} s`.padStart(8)}`;
}

const SORTS: Readonly<Record<CookRecord['makings'][number]['sort'], string>> = {
  tile: 'Tiles of maps',
  heights: 'Tiles of heights',
  picture: 'Tiles of pictures',
  outsides: 'What a thing holds of those in it',
  looks: 'Coarse looks of maps, on earlier dates',
  outlines: 'Outlines of maps, whole',
  climate: 'Climates of globes',
  'known ground': 'Known ground of globes',
  stays: 'What stands on the ground',
  specimen: 'Specimens',
  catalogue: 'Lights of catalogues',
  typical: 'Rules for ground that nobody has described',
  root: 'The directory: its root',
  thing: 'The directory: things',
  tiles: 'The directory: tiles',
  lives: 'The directory: what stands on the ground',
  cover: 'The directory: what the zoom shows',
  material: 'Ways down into materials',
  times: 'The directory: times',
  names: 'The directory: names',
};

/** How many pages there are of each sort, and how much comes over the line for them. */
function pagesOf({ makings }: CookRecord, shelf: Shelf): string[] {
  const bySort = Map.groupBy(makings, ({ sort }) => sort);
  const rows = Object.entries(SORTS).map(([sort, words]) => {
    const making = bySort.get(sort as keyof typeof SORTS) ?? [];
    const names = [...new Set(making.flatMap(({ pages }) => pages))];
    return { words, count: names.length, bytes: names.reduce((sum, name) => sum + shelf.bytes(name), 0) };
  });
  const sum = (of: 'count' | 'bytes') => rows.reduce((sum, row) => sum + row[of], 0);
  return inColumns([
    ['Pages', 'How many', 'Over the line'],
    ...[...rows, { words: 'All of them', count: sum('count'), bytes: sum('bytes') }].map((row) => {
      return [row.words, row.count.toLocaleString('en'), bytesInWords(row.bytes)];
    }),
  ]);
}

function sinceLast(before: CookRecord, now: CookRecord): string {
  if (before.cook !== now.cook)
    return 'The cook itself has changed since the last time, so everything was made anew.';
  const changed = changesSince(before, now);
  if (changed.length === 0) return 'No recipe has changed since the last cook.';
  const old = new Set(before.makings.flatMap(({ pages }) => pages));
  const pages = [...new Set(now.makings.flatMap(({ pages }) => pages))];
  const added = pages.filter((name) => !old.has(name)).length;
  const reached = reachedFrom(now, changed).size;
  const first = changed.slice(0, 3).map((piece) => `\n  ${piece}`);
  return [
    `Since the last cook, ${counted(changed.length, 'piece')} of the recipes changed:${first.join('')}`,
    ...(changed.length > 3 ? [`  and ${changed.length - 3} more`] : []),
    `That can reach ${counted(reached, 'page')} of ${counted(pages.length, 'page')}, and ${added} have a new name.`,
  ].join('\n');
}
