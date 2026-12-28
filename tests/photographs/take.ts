import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import type { Listed } from './list.ts';
import type { Picture } from './pixels.ts';

/** Draws one view of the list in the pinned Chrome, and brings back the pixels that the engine drew. */
export async function takePhotograph(
  browser: PinnedBrowser,
  { page: path, told }: Pick<Listed, 'page' | 'told'>,
): Promise<Picture> {
  const { across, down } = told.window;
  const { page, faults } = await browser.open(path, { width: across, height: down });
  try {
    const picture = await page.evaluate((told) => globalThis.photograph?.(told), told);
    if (picture !== undefined && faults.length === 0) return picture;
    const said = picture
      ? 'drew a picture, and complained'
      : 'offers no picture, for it sets no globalThis.photograph';
    throw new Error([`${path} ${said}.`, ...faults].join('\n'));
  } finally {
    await page.close();
  }
}
