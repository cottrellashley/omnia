import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { cook } from '../../cook/command/cook.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { shelfIn } from '../../cook/shelf.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { openRelease } from '../prove/release.ts';
import { openScreen } from '../prove/screen.ts';
import { stillsAsked } from './asked.ts';

/*
 * `npm run stills`: draws views of a world into pictures, on the software chip and without building the page. It is the
 * quickest way to see what a change of a recipe or of a stage does.
 *
 *   npm run stills -- content/cosmos "chosen=block:cosmos/milky-way&width=3e21" --into /tmp/stills
 *   npm run stills -- content/cosmos views.json --size 960x640
 */

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: 'string', default: '960x640' },
    /** The folder that the pictures go into. */
    into: { type: 'string', default: 'stills' },
  },
});
const [folder, ...given] = positionals;
const [across = 0, down = 0] = values.size.split('x').map(Number);
const asked = worldAsked('stills', folder === undefined ? [] : [folder]);
if ('fault' in asked || given.length === 0 || !(across > 0 && down > 0)) {
  console.error(
    'fault' in asked
      ? asked.fault
      : 'Give the folder of a world, and then at least one view, as in\n\n  npm run stills -- tests/worlds/one "width=1e9" --size 960x640',
  );
  process.exit(1);
}

const repository = resolve(import.meta.dirname, '../..');
const { name: release } = asked.world.release;
const said: string[] = [];
if (!(await cook([asked.folder], join(repository, 'cooked'), (line) => said.push(line)))) {
  console.error(said.join('\n'));
  process.exit(1);
}
const shelf = shelfIn(join(repository, 'cooked', release, 'pages'));
const { known, planned } = await openRelease(shelf, release);
const views = stillsAsked(given, { ...known.release.firstView, release });
const window = { across, down, quality: { across, down, pictures: 60 }, beat: 0 };
const screen = await openScreen(repository, shelf, {}, window);
mkdirSync(values.into, { recursive: true });
try {
  for (const { name, view } of views) {
    const plan = await planned(view, window);
    const path = join(values.into, `${name}.png`);
    writeFileSync(path, await screen.still(plan));
    console.log(`${path}\n  ${toldOf(plan)}`);
  }
} finally {
  await screen.close();
}

/** What a plan has in it, in a line. */
function toldOf({ things, strewn, points, exposure }: Plan): string {
  const cells = strewn.flatMap(({ swarms }) => swarms.map((swarm) => swarm.cells.length));
  return [
    `${things.length} things (${things.map(({ thing, drawn }) => `${thing} as ${drawn}`).join(', ')})`,
    `${points.length} points`,
    `${cells.reduce((all, some) => all + some, 0)} cells of ${cells.length} swarms`,
    `${strewn.reduce((all, { clouds }) => all + clouds.length, 0)} clouds`,
    `exposure ${exposure.toExponential(2)}`,
  ].join(', ');
}
