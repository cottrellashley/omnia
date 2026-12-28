import * as pinned from '../../tools/browser/browser.ts';

/*
 * One browser for every file of tests in this folder. The one command runs the files that draw one after another in one
 * process, and the software chip takes about 20 s to build all that draws. So the page that draws stays open, and goes
 * from one file to the next.
 */

const DRAWS = 'tests/draw/page/index.html';

let started: Promise<pinned.PinnedBrowser> | undefined;
/** The pages that draw and that nobody has right now. */
const idle: pinned.OpenPage[] = [];

/**
 * Gives the browser that has been started, or starts it. Whoever closes it leaves its pages to the next file, and the
 * browser itself ends with this process.
 */
export async function startBrowser(pages: string): Promise<pinned.PinnedBrowser> {
  started ??= pinned.startBrowser(pages);
  const browser = await started;
  const taken: pinned.OpenPage[] = [];
  return {
    ...browser,
    async open(path, window, first) {
      if (path !== DRAWS || first) return browser.open(path, window, first);
      const kept = idle.pop();
      await kept?.page.setViewportSize(window);
      const open = kept ?? (await browser.open(path, window));
      taken.push(open);
      return open;
    },
    async close() {
      for (const open of taken.splice(0)) {
        await open.page.unrouteAll();
        // What went wrong on a page belongs to the file that it happened in, and to none after it.
        if (open.faults.length > 0) await open.page.close();
        else idle.push(open);
      }
    },
  };
}
