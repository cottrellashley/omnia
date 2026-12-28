import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FaultInFile } from '../../contract/fit/records.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../cannot.ts';
import { looksInTheKit } from '../looks.ts';
import { faultsIn } from '../prove.ts';
import { cookWorld } from '../release.ts';
import { type Shelf, shelfIn, writeWhole } from '../shelf.ts';
import { thisCook } from '../version.ts';
import { bytesInWords, inShort } from '../words.ts';
import { gatherCrew } from '../work/crew.ts';
import { type CookRecord, changesSince, reachedFrom } from '../work/record.ts';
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
 * A look that the kit does not have is told, and does not stop it. The recipes and the kit are written side by side, and
 * a world with some grey ground is better than no world.
 */
export async function cook(given: readonly string[], cooked: string, say: Say): Promise<boolean> {
  const strange: FaultInFile[] = [];
  const asked = worldAsked('cook', given, (records) => {
    strange.push(...looksInTheKit(records));
    return [];
  });
  if ('fault' in asked) {
    say(asked.fault);
    return false;
  }
  const { world, folder } = asked;
  say(`The recipes in ${folder} are sound. ${describedBy(world)}\n`);
  if (strange.length > 0) {
    const names = strange.length === 1 ? 'one look' : `${strange.length} looks`;
    say(`They name ${names} that the kit does not have. They are cooked all the same.\n\n${told(strange)}\n`);
  }
  const own = join(cooked, world.release.name);
  const [shelf, path] = [shelfIn(join(own, 'pages')), join(own, 'record.json')];
  const before = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as CookRecord) : undefined;

  const start = performance.now();
  const record = await pagesFor(world, shelf, before, say);
  if (!record) return false;
  const proving = performance.now();
  const faults = await faultsIn(world, shelf);
  say(timed('Prove the release', (performance.now() - proving) / 1000));
  say(timed('All of it, on this machine', (performance.now() - start) / 1000));
  if (faults.length > 0) {
    say(
      '\nThese pages are not fit to be shown. Where a tile is too heavy, simpler recipes mend that. For anything',
    );
    say(`else the cook is to blame, and not the recipes.\n\n${inShort(faults)}`);
    return false;
  }
  writeWhole(path, JSON.stringify(record));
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

async function pagesFor(world: World, shelf: Shelf, before: CookRecord | undefined, say: Say) {
  const crew = gatherCrew();
  try {
    const tell = (stage: string, seconds: number) => say(timed(stage, seconds));
    return await cookWorld(world, { shelf, crew, cook: thisCook(), before, tell });
  } catch (error) {
    if (!(error instanceof CannotCook)) throw error;
    say(`\nNothing can be cooked from these recipes as they stand.\n\n${error.message}`);
    return undefined;
  } finally {
    await crew.dismiss();
  }
}

function timed(stage: string, seconds: number): string {
  return `  ${stage.padEnd(40)}${`${seconds.toFixed(1)} s`.padStart(8)}`;
}

const SORTS: Readonly<Record<CookRecord['makings'][number]['sort'], string>> = {
  tile: 'Tiles of maps',
  heights: 'Tiles of heights',
  years: 'Tiles of what is built up',
  outsides: 'What a thing holds of those in it',
  looks: 'Coarse looks of maps, on earlier dates',
  outlines: 'Outlines of maps, whole',
  stays: 'What stands on the ground',
  specimen: 'Specimens',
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
