import type { Browser } from 'playwright-core';
import type { Drawn } from './in-page.ts';

/** How many pictures stand side by side on a sheet, and how many there are on one. */
const [ACROSS, ON_A_SHEET] = [6, 48];

/** All pictures of a film on sheets, each with its width, its light and how far it is from the one before. */
export async function sheetsOf(browser: Browser, film: readonly Drawn[]): Promise<Buffer[]> {
  // A sheet is as high as its rows ask for.
  const context = await browser.newContext({ viewport: { width: 1500, height: 100 } });
  try {
    const page = await context.newPage();
    const sheets: Buffer[] = [];
    const kept = film.filter(({ picture }) => picture !== undefined);
    for (let first = 0; first < kept.length; first += ON_A_SHEET) {
      const cells = kept.slice(first, first + ON_A_SHEET).map((shown, at) => {
        const { label, light, step, picture } = shown;
        const words = [`${first + at}`, label, `light ${light.toFixed(0)}`];
        if (step !== undefined) words.push(`step ${step.toFixed(1)}`);
        if (shown.at !== undefined) words.push(`after ${shown.at.toFixed(0)} s`);
        return `<figure><figcaption>${words.join(' &nbsp; ')}</figcaption><img src="${picture}"></figure>`;
      });
      await page.setContent(
        `<style>
          body { margin: 4px; background: #222; color: #eee; font: 12px sans-serif;
            display: grid; grid-template-columns: repeat(${ACROSS}, 1fr); align-content: start; gap: 4px; }
          figure { margin: 0; } img { width: 100%; display: block; }
        </style>${cells.join('')}`,
      );
      sheets.push(await page.screenshot({ type: 'jpeg', quality: 85, fullPage: true }));
    }
    return sheets;
  } finally {
    await context.close();
  }
}
