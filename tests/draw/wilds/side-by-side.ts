import type { Page } from 'playwright-core';

/** A picture with the words that stand in its corner. */
export interface Labelled {
  readonly label: string;
  readonly picture: Buffer;
}

/** Lays pictures of one size side by side, four to a row, and gives one picture of them all. `page` is any page of ours. */
export async function sideBySide(page: Page, cells: readonly Labelled[]): Promise<Buffer> {
  const sheet = await page
    .context()
    .browser()
    ?.newPage({ viewport: { width: 1920, height: 100 } });
  if (!sheet) throw new Error('The browser is closed.');
  try {
    const figures = cells.map(
      ({ label, picture }) =>
        `<figure><img src="data:image/png;base64,${picture.toString('base64')}"><figcaption>${label}</figcaption></figure>`,
    );
    await sheet.setContent(
      `<style>
        body { margin: 0; display: grid; grid-template-columns: repeat(4, 1fr); align-content: start; gap: 4px; }
        figure { margin: 0; position: relative; } img { width: 100%; display: block; }
        figcaption { position: absolute; top: 0; left: 0; padding: 4px; background: white; font: 14px sans-serif; }
      </style>${figures.join('')}`,
    );
    return await sheet.screenshot({ type: 'jpeg', quality: 88, fullPage: true });
  } finally {
    await sheet.close();
  }
}
