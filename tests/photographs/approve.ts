import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { startBrowser } from '../../tools/browser/browser.ts';
import { howItDiffers, sideBySide } from './compare.ts';
import { ALTERED, pathOfBoth, pathOfLast, REPOSITORY, readPicture, STACK, writePicture } from './last.ts';
import { LIST, type Listed } from './list.ts';
import { takePhotograph } from './take.ts';

/*
 * `npm run approve`. It draws every view on the list, and makes what it drew the last picture of this stack. Where that
 * replaces a picture, it leaves the old one and the new one side by side.
 */
const browser = await startBrowser(REPOSITORY).catch((error: Error) => {
  console.error(
    'NOTHING WAS DRAWN, because no software chip starts on this machine. So no picture was approved.\n' +
      `${error.message}\nCONTRIBUTING.md, "The software chip", says what it needs.`,
  );
  process.exit(1);
});
rmSync(join(REPOSITORY, ALTERED), { recursive: true, force: true });
try {
  for (const listed of LIST) console.log(await approve(listed));
} finally {
  await browser.close();
}

/** Approves the picture of one view, and says what became of the last one. */
async function approve(listed: Listed): Promise<string> {
  const { name } = listed;
  const path = pathOfLast(name);
  const last = readPicture(path);
  const now = await takePhotograph(browser, listed);
  const differs = last && howItDiffers(last, now);
  if (last && !differs) return `${name} is the same as its last picture.`;
  writePicture(path, now);
  if (!last) return `${name} has its first picture for this stack, ${STACK}. Look at ${path}.`;
  const both = pathOfBoth(name);
  writePicture(both, sideBySide(last, now));
  return [
    `${name} is replaced. ${differs}`,
    `Look at ${both}, which shows the old picture, the new one, and where they differ.`,
    'Say in the pull request why the picture changed, and show the old one and the new one there.',
  ].join('\n');
}
