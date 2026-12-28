import { afterAll, beforeAll, test } from 'vitest';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { howItDiffers, sideBySide } from './compare.ts';
import { pathOfBoth, pathOfLast, REPOSITORY, readPicture, STACK, writePicture } from './last.ts';
import { LIST } from './list.ts';
import { takePhotograph } from './take.ts';

/*
 * Draws every view on the list, and holds it against its last picture. This file is a check of its own in the one
 * command, which counts and times the photographs by it, so nothing else belongs in it.
 */

/** How long the software chip may take over one view on a busy machine, in milliseconds. */
const PATIENCE = 60_000;

let browser: PinnedBrowser;
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
});
afterAll(() => browser?.close());

test.for(LIST)('$name is the same as its last picture', { timeout: PATIENCE }, async (listed) => {
  const { name, why } = listed;
  const last = readPicture(pathOfLast(name));
  if (last === undefined) {
    throw new Error(
      `There is no last picture of ${name} for this stack, ${STACK}, so nothing was compared. ` +
        'Run `npm run approve`, which makes one, and look at it before you commit it.',
    );
  }
  const now = await takePhotograph(browser, listed);
  const differs = howItDiffers(last, now);
  if (differs === undefined) return;
  const both = pathOfBoth(name);
  writePicture(both, sideBySide(last, now));
  throw new Error(
    [
      `${name} is not the same as its last picture. ${differs}`,
      `${both} shows the last picture, the new one, and where they differ.`,
      `The view is on the list for this reason: ${why}`,
      'If the change is meant, run `npm run approve`, and say in the pull request why the picture changed.',
      'If it is not, find what changed it, and put it right.',
    ].join('\n'),
  );
});
