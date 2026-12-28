import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { changed, inACopy, npmRun } from '../verify/repositories.ts';
import { howItDiffers, sideBySide } from './compare.ts';
import { pathOfBoth, pathOfLast, readPicture, STACK } from './last.ts';
import type { Picture } from './pixels.ts';

const LAST = pathOfLast('lit-ball');
const BOTH = pathOfBoth('lit-ball');

/** How long a copy of the repository and three runs of the command may take on a busy machine, in milliseconds. */
const timeout = 60_000;

test('`npm run approve` makes a missing picture, replaces an altered one, and leaves the old beside the new', {
  timeout,
}, async () => {
  await inACopy({}, async (copy) => {
    const pictureAt = (path: string) => readPicture(path, copy) as Picture;

    rmSync(join(copy, LAST), { force: true });
    expect(await npmRun(copy, 'approve')).toMatchObject({
      passed: true,
      said: expect.stringContaining(
        `lit-ball has its first picture for this stack, ${STACK}. Look at ${LAST}.`,
      ),
    });
    const old = pictureAt(LAST);

    const smaller = changed('engine/gpu/ball.ts', 'const RADIUS = 0.38;', 'const RADIUS = 0.3;');
    for (const [path, text] of Object.entries(smaller)) writeFileSync(join(copy, path), text);
    const { said } = await npmRun(copy, 'approve');
    const now = pictureAt(LAST);
    expect(said).toContain(`lit-ball is replaced. ${howItDiffers(old, now)}\nLook at ${BOTH},`);
    expect(howItDiffers(sideBySide(old, now), pictureAt(BOTH))).toBeUndefined();

    // What was replaced on purpose is the last picture from then on, so there is nothing left to show.
    expect((await npmRun(copy, 'approve')).said).toContain('lit-ball is the same as its last picture.');
    expect(pictureAt(BOTH)).toBeUndefined();
  });
});

test('`npm run approve` says in plain words that nothing can be drawn, and fails', { timeout }, async () => {
  const down = changed(
    'tools/browser/chrome.ts',
    'if (existsSync(path)) return path;',
    "throw new Error('The line is down.');",
  );
  expect(await inACopy(down, (copy) => npmRun(copy, 'approve'))).toEqual({
    passed: false,
    said:
      'NOTHING WAS DRAWN, because no software chip starts on this machine. So no picture was approved.\n' +
      'The line is down.\nCONTRIBUTING.md, "The software chip", says what it needs.\n',
  });
});
