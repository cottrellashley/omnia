import type { Browser } from 'playwright-core';
import { type Drawn, type Filmed, filmInPage, hearInPage, type Shot } from './in-page.ts';
import { holdScreen, LINE } from './screen.ts';

/** The window that is filmed, in pixels. */
const WINDOW = { width: 960, height: 720 };
/** How large each picture is kept. */
const KEPT = [480, 360] as const;
/** How long one picture may take, and the first of all, in milliseconds. A software chip builds its shaders for long. */
const [PATIENCE, PATIENCE_AT_FIRST] = [60_000, 120_000];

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
  readonly window?: { readonly width: number; readonly height: number };
  /** Whether each picture is kept as large as the window is. */
  readonly isWhole?: boolean;
}

/** Opens a page of Omnia, and films it. */
export async function filmOf(
  browser: Browser,
  address: string,
  { shots, runs = 0, isBack = false, aSecond, window = WINDOW, isWhole = false }: Way,
  say: (line: string) => void,
): Promise<Film> {
  const context = await browser.newContext({ viewport: window });
  try {
    const page = await context.newPage();
    const faults: string[] = [];
    page.on('pageerror', (error) => faults.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') faults.push(message.text());
    });
    await page.addInitScript(hearInPage);
    if (aSecond) await holdScreen(page);
    await page.goto(address, { waitUntil: 'commit' });
    await page.waitForFunction(() => document.body?.dataset.shown === 'yes', undefined, {
      timeout: PATIENCE_AT_FIRST,
    });
    const held = aSecond ? { aSecond, line: LINE } : undefined;
    const kept = isWhole ? ([window.width, window.height] as const) : KEPT;
    await page.evaluate(filmInPage, { shots, runs, isBack, held, kept, patience: PATIENCE });
    const drawn: Drawn[] = [];
    // The pictures are fetched as they come, so that a long film never stands in the page as a whole.
    for (let isOver = false; !isOver; ) {
      await page.waitForTimeout(500);
      const { more, over } = await page.evaluate(() => {
        const { omniaFilmed } = globalThis as unknown as { omniaFilmed: Filmed };
        return { more: omniaFilmed.drawn.splice(0), over: omniaFilmed.isOver };
      });
      const before = drawn.length;
      drawn.push(...more);
      const all = shots.length + 10 * runs;
      if (Math.floor(drawn.length / 50) > Math.floor(before / 50)) say(`${drawn.length} of ${all}`);
      isOver = over;
    }
    return { drawn, faults: [...new Set(faults)] };
  } finally {
    await context.close();
  }
}
