import type { Browser } from 'playwright-core';
import { type Drawn, type Filmed, filmInPage, hearInPage, type Shot } from './in-page.ts';
import { drawInTurn, holdScreen, LINE } from './screen.ts';

/** The window that is filmed, in pixels. */
const WINDOW = { width: 960, height: 720 };
/** How large each picture is kept. */
const KEPT = [480, 360] as const;
/** How long one picture may take, and the first of all, in milliseconds. A software chip builds its shaders for long. */
const [PATIENCE, PATIENCE_AT_FIRST] = [60_000, 120_000];
/** A film says how far it has come after so many milliseconds at the latest. */
const A_MINUTE = 60_000;

export interface Film {
  readonly drawn: readonly Drawn[];
  /** What went wrong on the way, in the words of the page. */
  readonly faults: readonly string[];
}

/** What is filmed: views one after the other, and then time for so many seconds over the last of them. */
export interface Way {
  readonly shots: readonly Shot[];
  readonly runs?: number;
  /** Whether that time runs back. */
  readonly isBack?: boolean;
  /**
   * How many pictures a second the screen shows while time runs. The screen then waits for each of them, so that a slow
   * chip leaves none out. Without it, time runs by the clock on the wall.
   */
  readonly aSecond?: number;
  /** Whether the chip is slower than any screen, as one in software is. Then it draws one picture after the other. */
  readonly isSlow?: boolean;
  readonly window?: { readonly width: number; readonly height: number };
  /** Whether each picture is kept as large as the window is. */
  readonly isWhole?: boolean;
}

/** Opens a page of Omnia, and films it. */
export async function filmOf(
  browser: Browser,
  address: string,
  { shots, runs = 0, isBack = false, aSecond, isSlow = false, window = WINDOW, isWhole = false }: Way,
  say: (line: string) => void,
): Promise<Film> {
  // Leaves and waves sway while a view stands, and ask for one picture after the other. A slow chip would draw them for a film
  // that waits for the next view. So nothing sways there, and each picture shows them in the same place.
  const reducedMotion = isSlow ? 'reduce' : 'no-preference';
  const context = await browser.newContext({ viewport: window, reducedMotion });
  try {
    const page = await context.newPage();
    const faults: string[] = [];
    page.on('pageerror', (error) => faults.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') faults.push(message.text());
    });
    await page.addInitScript(hearInPage);
    if (aSecond) await holdScreen(page);
    else if (isSlow) await drawInTurn(page);
    await page.goto(address, { waitUntil: 'commit' });
    await page.waitForFunction(() => document.body?.dataset.shown === 'yes', undefined, {
      timeout: PATIENCE_AT_FIRST,
    });
    const held = aSecond ? { aSecond, line: LINE } : undefined;
    const kept = isWhole ? ([window.width, window.height] as const) : KEPT;
    await page.evaluate(filmInPage, { shots, runs, isBack, held, kept, patience: PATIENCE });
    const drawn: Drawn[] = [];
    let said = { many: 0, at: performance.now() };
    // The pictures are fetched as they come, so that a long film never stands in the page as a whole.
    for (let isOver = false; !isOver; ) {
      await page.waitForTimeout(500);
      const { more, over } = await page.evaluate(() => {
        const { omniaFilmed } = globalThis as unknown as { omniaFilmed: Filmed };
        return { more: omniaFilmed.drawn.splice(0), over: omniaFilmed.isOver };
      });
      drawn.push(...more);
      const all = shots.length + 10 * runs;
      const [many, since] = [drawn.length - said.many, performance.now() - said.at];
      const last = drawn.at(-1);
      if (last && many > 0 && (many >= 50 || since > A_MINUTE)) {
        say(
          `${drawn.length} of ${all}, now at ${last.label}. ${(since / 1000 / many).toFixed(1)} s for each picture`,
        );
        said = { many: drawn.length, at: performance.now() };
      }
      isOver = over;
    }
    return { drawn, faults: [...new Set(faults)] };
  } finally {
    await context.close();
  }
}
