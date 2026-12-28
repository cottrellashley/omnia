import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { cook } from '../../cook/command/cook.ts';

/** The worlds that the plain page can open, by the folders that hold their recipes. */
const WORLDS = ['tests/worlds/one', 'tests/worlds/two'];

/**
 * Cooks the worlds of the plain page into a folder of the site. The page finds each of them at `/worlds/`, under the name
 * of its release.
 */
export async function cookWorlds(
  repository: string,
  site: string,
  worlds: readonly string[] = WORLDS,
): Promise<void> {
  const cooked = join(site, 'worlds');
  for (const world of worlds) {
    const said: string[] = [];
    const isFine = await cook([join(repository, world)], cooked, (line) => said.push(line));
    if (!isFine) throw new Error(`The world in ${world} cannot be cooked.\n\n${said.join('\n')}`);
  }
  // What the cook remembers for the next time is of no use to a page.
  for (const world of readdirSync(cooked)) rmSync(join(cooked, world, 'record.json'));
}
