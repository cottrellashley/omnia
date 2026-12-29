import type { Browser } from 'playwright-core';
import type { Drawn } from './in-page.ts';

/** How many pictures stand side by side on a sheet, and how many there are on one. */
const [ACROSS, ON_A_SHEET] = [6, 48];

/** A picture as the address of its data, and what is written over it. */
export interface Cell {
  readonly words: readonly string[];
  readonly picture: string;
}

/** All pictures of a film on sheets, each with its width, its light and how far it is from the one before. */
export function sheetsOf(browser: Browser, film: readonly Drawn[]): Promise<Buffer[]> {
  const cells = film.flatMap(({ label, light, step, at, picture }): Cell[] => {
    if (picture === undefined) return [];
    const words = [label, `light ${light.toFixed(0)}`];
    if (step !== undefined) words.push(`step ${step.toFixed(1)}`);
    if (at !== undefined) words.push(`after ${at.toFixed(0)} s`);
    return [{ words, picture }];
  });
  return layOut(browser, cells);
}

/** Pictures on sheets, side by side, each with its number and its words. */
export async function layOut(browser: Browser, all: readonly Cell[]): Promise<Buffer[]> {
  // A sheet is as high as its rows ask for.
  const context = await browser.newContext({ viewport: { width: 1500, height: 100 } });
  try {
    const page = await context.newPage();
    const sheets: Buffer[] = [];
    for (let first = 0; first < all.length; first += ON_A_SHEET) {
      const cells = all.slice(first, first + ON_A_SHEET).map(({ words, picture }, at) => {
        const line = [`${first + at}`, ...words].join(' &nbsp; ');
        return `<figure><figcaption>${line}</figcaption><img src="${picture}"></figure>`;
      });
      await page.setContent(
        `<style>
          body { margin: 4px; background: #222; color: #eee; font: 12px sans-serif;
            display: grid; grid-template-columns: repeat(${ACROSS}, 1fr); align-content: start; gap: 4px; }
          figure { margin: 0; } img { width: 100%; display: block; }
        </style>${cells.join('')}`,
      );
      // The page that was filmed may still be drawing on the same processor.
      sheets.push(await page.screenshot({ type: 'jpeg', quality: 85, fullPage: true, timeout: 300_000 }));
    }
    return sheets;
  } finally {
    await context.close();
  }
}
