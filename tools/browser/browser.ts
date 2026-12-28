import { type Browser, chromium, type Page } from 'playwright-core';
import { createServer, type ViteDevServer } from 'vite';
import { CHROME, pinnedChrome } from './chrome.ts';

/**
 * What puts WebGPU on a software chip, and lets a canvas show what was drawn there. Chrome calls the first unsafe,
 * because any page may then use the chip. This browser is shown no page but ours.
 */
export const FLAGS = [
  '--enable-unsafe-webgpu',
  '--use-webgpu-adapter=swiftshader',
  // The browser joins its own page and our canvas on the same software chip. Without these three the canvas stays empty.
  '--enable-features=Vulkan,SkiaGraphite',
  '--use-vulkan=swiftshader',
  '--use-angle=swiftshader',
];

/** The size of a window in pixels of the page. */
export interface Window {
  readonly width: number;
  readonly height: number;
  /** How many pixels of the screen lie along one of the page. With fewer, a software chip is done with a picture sooner. */
  readonly ratio?: number;
}

export interface OpenPage {
  readonly page: Page;
  /** What has gone wrong on the page so far, in the words of the browser. */
  readonly faults: readonly string[];
}

/** The pinned Chrome on its software chip, with our own pages to open in it. */
export interface PinnedBrowser {
  /** Opens a page by its path. `first` runs in the page before anything of ours does. */
  open(path: string, window: Window, first?: () => void): Promise<OpenPage>;
  /**
   * Ends the process of the browser that drives the chip, as a driver that breaks down does. After a second time in a row
   * Chrome gives no chip for a while, so a test that does this starts a browser of its own.
   */
  breakDown(): Promise<void>;
  close(): Promise<void>;
}

/**
 * Starts the browser on the pages of a repository, given by its folder, or on pages that are served already, given by
 * their address. Where no software chip starts on this machine, it says so in plain words.
 */
export async function startBrowser(pages: string): Promise<PinnedBrowser> {
  const started: { close(): Promise<void> }[] = [];
  const close = async () => {
    await Promise.all(started.map((each) => each.close()));
  };
  try {
    const browser = await startChrome();
    started.push(browser);
    let address = pages;
    if (!/^https?:/.test(pages)) {
      const server = await servePages(pages);
      started.push(server);
      address = server.resolvedUrls?.local[0] ?? '';
    }
    const chip = await chipOf(browser, address);
    if (chip === 'swiftshader') {
      return { open: pagesOf(browser, address), breakDown: () => breakDown(browser), close };
    }
    throw new Error(
      `Chrome ${CHROME} started, and offered ${chip ?? 'no chip'} in place of its software chip.`,
    );
  } catch (error) {
    // Whatever is left open would keep this process from ever ending.
    await close();
    throw error;
  }
}

function pagesOf(browser: Browser, address: string): PinnedBrowser['open'] {
  return async (path, { ratio = 1, ...viewport }, first) => {
    const page = await browser.newPage({ viewport, deviceScaleFactor: ratio });
    const faults: string[] = [];
    page.on('pageerror', (error) => faults.push(error.stack ?? error.message));
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) faults.push(message.text());
    });
    if (first) await page.addInitScript(first);
    await page.goto(new URL(path, address).href);
    return { page, faults };
  };
}

async function breakDown(browser: Browser): Promise<void> {
  const session = await browser.newBrowserCDPSession();
  await session.send('Browser.crashGpuProcess');
  await session.detach();
}

async function startChrome(): Promise<Browser> {
  const browser = await chromium.launch({ executablePath: await pinnedChrome(), args: FLAGS });
  if (browser.version() === CHROME) return browser;
  await browser.close();
  throw new Error(`Pictures are drawn by Chrome ${CHROME}, and ${browser.version()} started.`);
}

/** Serves the pages of the repository, with their TypeScript turned into JavaScript as each file is asked for. */
async function servePages(root: string): Promise<ViteDevServer> {
  const server = await createServer({
    root,
    configFile: false,
    appType: 'mpa',
    logLevel: 'error',
    // Several of these may run at once, so none of them keeps anything on the disk.
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  });
  return server.listen();
}

/** The name of the chip that a page of ours is offered. */
async function chipOf(browser: Browser, address: string): Promise<string | undefined> {
  const page = await browser.newPage();
  await page.goto(address);
  const chip = await page.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter();
    return adapter?.info.architecture;
  });
  await page.close();
  return chip;
}
