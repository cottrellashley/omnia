import type { Page } from 'playwright-core';

/*
 * Two screens for a chip that is too slow for a real one.
 *
 * One waits for the film. While time runs, a slow chip takes a second for a picture and more, and by the clock on the wall
 * most of the way would go by unseen. So the screen that the engine draws for shows its next picture only when the film asks
 * for it. Between two pictures there is always the same time, however long it took to draw them.
 *
 * The other waits for the chip. A real screen has the engine begin a picture only when one before it is done. A browser
 * without a screen asks for sixty a second all the same. So a chip that takes a second for each has hundreds in line soon,
 * and the one that the film waits for comes minutes later.
 */

/** What the film and the screen say to each other goes over a channel of this name. */
export const LINE = 'the screen of a film';

/** Has the engine of a page draw for a screen that waits for the film. It has to be said before the page is opened. */
export function holdScreen(page: Page): Promise<void> {
  return runFirst(page, `(${waitForFilm.toString()})(${JSON.stringify(LINE)});\n`);
}

/** Has the engine of a page begin a picture only when the chip is done with the last one. It has to be said as early. */
export function drawInTurn(page: Page): Promise<void> {
  return runFirst(page, `(${waitForChip.toString()})(globalThis);\n`);
}

/** Has every worker of a page run something before anything of ours. */
async function runFirst(page: Page, script: string): Promise<void> {
  await page.route(/\/assets\/[^/]*worker[^/]*\.js$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: script + (await response.text()) });
  });
}

/** What of a worker has a hand in its pictures. */
export interface Drawing {
  requestAnimationFrame?: (turn: (now: number) => void) => number;
  cancelAnimationFrame?: (which: number) => void;
  readonly GPUQueue?: { readonly prototype: Pick<GPUQueue, 'submit' | 'onSubmittedWorkDone'> };
}

/** Runs in a worker before anything of ours does. A turn to draw comes once the chip has done all that it was given. */
export function waitForChip(worker: Drawing): void {
  const own = worker.requestAnimationFrame?.bind(worker);
  const queue = worker.GPUQueue?.prototype;
  if (!own || !queue) return;
  const { submit } = queue;
  let done: Promise<unknown> = Promise.resolve();
  queue.submit = function (this: GPUQueue, ...given) {
    submit.apply(this, given);
    // A chip that is lost is done as well. What becomes of it is for the engine to say.
    done = this.onSubmittedWorkDone().catch(() => undefined);
  };
  const due = new Set<number>();
  let asked = 0;
  worker.requestAnimationFrame = (turn) => {
    asked += 1;
    const which = asked;
    due.add(which);
    done.then(() => own((now) => due.delete(which) && turn(now)));
    return which;
  };
  worker.cancelAnimationFrame = (which) => due.delete(which);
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
