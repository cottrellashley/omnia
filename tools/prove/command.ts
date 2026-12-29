import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { calendarOf } from '../../contract/time/calendar.ts';
import { cook, type Say } from '../../cook/command/cook.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { shelfIn } from '../../cook/shelf.ts';
import { crossedIn, faultsOf, type Proved, provedCrossings } from './crossings.ts';
import { remembering } from './memory.ts';
import { openRelease } from './release.ts';
import { openScreen, type Screen } from './screen.ts';

/**
 * Cooks a world, and proves every crossing in it on the software chip: that of each body with a ground, and of each piece of
 * ground that is seen from close by, or of one of them that is named. A picture that was drawn before is not drawn again. It
 * answers whether everything keeps to its pass mark.
 */
export async function prove(given: readonly string[], repository: string, say: Say): Promise<boolean> {
  const [folder, only, ...more] = given;
  const asked = worldAsked('prove', folder === undefined || more.length > 0 ? [] : [folder]);
  if ('fault' in asked) {
    say(asked.fault);
    return false;
  }
  const cooked = join(repository, 'cooked');
  const said: string[] = [];
  if (!(await cook([asked.folder], cooked, (line) => said.push(line)))) {
    say(said.join('\n'));
    return false;
  }
  const { name } = asked.world.release;
  const own = join(cooked, name);
  const [shelf, pictures] = [shelfIn(join(own, 'pages')), join(own, 'jumps')];
  rmSync(pictures, { recursive: true, force: true });
  const release = await openRelease(shelf, name);
  const { value: calendar, fault } = calendarOf(release.known.release.calendar);
  if (!calendar) throw new Error(fault);

  const start = performance.now();
  const drawn = await openScreen(repository, shelf);
  const { screen, forget, count } = remembering(drawn, join(own, 'compared.json'), repository);
  const telling = tellingWhere(screen, say);
  let [crossed, faults] = [0, 0];
  try {
    for await (const thing of crossedIn(release)) {
      if (only !== undefined && thing.id !== only) continue;
      crossed += 1;
      say(`\n${thing.id}`);
      for await (const proved of provedCrossings(release, telling, thing, (date) => calendar.inWords(date))) {
        say(`  ${inWords(proved)}`);
        for (const { step, said } of faultsOf(proved)) {
          faults += 1;
          const path = join(pictures, `${faults}.png`);
          mkdirSync(pictures, { recursive: true });
          writeFileSync(path, await screen.show(step));
          say(`    ${said}\n    ${path}`);
        }
      }
    }
    if (only === undefined) forget();
  } finally {
    await screen.close();
  }
  if (crossed === 0) {
    say(
      only
        ? `Nothing in this world with a ground is named "${only}".`
        : 'Nothing in this world has a ground.',
    );
    return false;
  }
  const seconds = Math.round((performance.now() - start) / 1000);
  say(
    `\n${count.drawn} steps were drawn, and ${count.known} were known from before. That took ${seconds} s.`,
  );
  if (faults === 0) say('Every one of them keeps to its pass mark.');
  else {
    say(
      `${faults} of them do not keep to their pass marks. Each picture shows such a step from the left to the right:`,
    );
    say('before it, after it, and eight times the difference.');
  }
  return faults === 0;
}

/** The way down to a city takes an hour. So once a minute the proof says where it is. */
function tellingWhere(screen: Screen, say: Say): Screen {
  let told = performance.now();
  return {
    ...screen,
    compare(step) {
      if (performance.now() - told > 60_000) {
        told = performance.now();
        say(`    … ${step.where}`);
      }
      return screen.compare(step);
    },
  };
}

function inWords({ what, steps }: Proved): string {
  const jump = Math.max(0, ...steps.map(({ compared }) => compared.jump.pixels));
  return `${what}: ${steps.length} steps, and nothing jumps by more than ${jump.toFixed(2)} pixel`;
}
