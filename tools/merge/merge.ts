import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { GitHub } from './github.ts';
import { hindranceOf } from './hindrance.ts';

/**
 * `npm run merge -- 105` merges a pull request into `main` when its turn has come, and otherwise says what it waits for.
 * With `--wait` it looks again and again, for as long as the checks of a pull request usually take. With `--look` it
 * only says whether the turn has come, and merges nothing.
 */
const LOOKS_AGAIN = 15_000;
const WAITS_AT_MOST = 9 * 60_000;

const [asked, ...how] = process.argv.slice(2);
const number = Number(asked);
if (!Number.isInteger(number) || number < 1 || how.some((one) => one !== '--wait' && one !== '--look')) {
  console.error('Say which pull request, as in: npm run merge -- 105. Add --wait to wait for its turn.');
  console.error('With --look instead, nothing is merged, and you are only told whether its turn has come.');
  process.exit(1);
}

const root = realpathSync(resolve(import.meta.dirname, '../..'));
const github = new GitHub(root);
const until = performance.now() + (how.includes('--wait') ? WAITS_AT_MOST : 0);
let last = '';
for (;;) {
  const own = github.pullRequest(number);
  if (own.isMerged) {
    console.log(`${number} is in main already.`);
    break;
  }
  const hindrance = hindranceOf(own, github, root);
  if (!hindrance) {
    if (how.includes('--look')) console.log(`The turn of ${number} has come: ${own.title}`);
    else {
      github.merge(number, own.commit);
      console.log(`${number} is in main: ${own.title}`);
    }
    break;
  }
  if (hindrance.said !== last) console.log(`${number} is not in yet. ${hindrance.said}`);
  last = hindrance.said;
  if (!hindrance.passes || performance.now() > until) {
    if (hindrance.passes) console.log('Run this again in a while, or with --wait.');
    process.exitCode = 1;
    break;
  }
  await sleep(LOOKS_AGAIN);
}
