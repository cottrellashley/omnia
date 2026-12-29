import type { Page } from 'playwright-core';

/*
 * A screen that waits for the film. While time runs, a slow chip takes a second for a picture and more, and by the clock
 * on the wall most of the way would go by unseen. So the screen that the engine draws for shows its next picture only when
 * the film asks for it. Between two pictures there is always the same time, however long it took to draw them.
 */

/** What the film and the screen say to each other goes over a channel of this name. */
export const LINE = 'the screen of a film';

/** Has the engine of a page draw for a screen that waits. It has to be said before the page is opened. */
export async function holdScreen(page: Page): Promise<void> {
  const held = `(${waitForFilm.toString()})(${JSON.stringify(LINE)});\n`;
  await page.route(/\/assets\/[^/]*worker[^/]*\.js$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: held + (await response.text()) });
  });
}

/**
 * Runs in a worker before anything of ours does. The screen goes by itself until the film sends the first number, which
 * says how many milliseconds have gone by since the picture before. From then on it shows a picture for each number, and
 * says so once that is drawn. A worker that draws nothing never answers.
 */
function waitForFilm(line: string): void {
  type Turn = (now: number) => void;
  const own = globalThis.requestAnimationFrame?.bind(globalThis);
  if (!own) return;
  const film = new BroadcastChannel(line);
  let turns = new Map<number, Turn>();
  let [last, asked, isHeld] = [0, 0, false];
  const show = (now: number) => {
    const due = turns;
    turns = new Map();
    last = now;
    for (const turn of due.values()) turn(now);
  };
  globalThis.requestAnimationFrame = (turn) => {
    asked += 1;
    turns.set(asked, turn);
    if (!isHeld && turns.size === 1) own((now) => isHeld || show(now));
    return asked;
  };
  globalThis.cancelAnimationFrame = (which) => turns.delete(which);
  film.onmessage = ({ data }: MessageEvent<number>) => {
    if (asked === 0) return;
    isHeld = true;
    own(() => {
      show(last + data);
      film.postMessage('drawn');
    });
  };
}
