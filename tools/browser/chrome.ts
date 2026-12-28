import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Browser, computeExecutablePath, install } from '@puppeteer/browsers';

/**
 * The one version of Chrome that draws pictures, on every machine. Another version may round a pixel another way, and
 * then no picture could be compared with the last one.
 */
export const CHROME = '159.0.8154.112';

/** Where the browser is kept, once for all the copies of the repository that a person has. */
const KEPT = join(homedir(), '.cache', 'omnia', 'chrome');

/** The path of the pinned Chrome. The first time, it is fetched from Google's public store, which is 130 MB. */
export async function pinnedChrome(): Promise<string> {
  const browser = Browser.CHROMEHEADLESSSHELL;
  const kept = join(KEPT, CHROME);
  const path = computeExecutablePath({ browser, buildId: CHROME, cacheDir: kept });
  if (existsSync(path)) return path;
  // Two runs may fetch it at once. Each unpacks into a folder of its own, and the first to finish puts it in place.
  const arriving = `${kept}-${randomUUID()}`;
  try {
    await install({ browser, buildId: CHROME, cacheDir: arriving });
    await rename(arriving, kept).catch((error) => {
      if (!existsSync(path)) throw error;
    });
  } finally {
    await rm(arriving, { recursive: true, force: true });
  }
  return path;
}
