import { type Browser, chromium } from 'playwright-core';
import { FLAGS } from './browser.ts';
import { pinnedChrome } from './chrome.ts';

/**
 * The Chrome of this machine in a window of its own, with a clean profile, so that a page is drawn on the real chip. With
 * `isSoftware` it is the pinned one on its software chip, for a machine without another. `more` are flags besides.
 */
export async function openOwnChrome(isSoftware = false, more: readonly string[] = []): Promise<Browser> {
  if (isSoftware) {
    return chromium.launch({ executablePath: await pinnedChrome(), args: [...FLAGS, ...more] });
  }
  // The window may lie behind others meanwhile, and Chrome would then give it fewer pictures.
  const flags = [
    '--start-maximized',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    ...more,
  ];
  return chromium.launch({ channel: 'chrome', headless: false, args: flags });
}
