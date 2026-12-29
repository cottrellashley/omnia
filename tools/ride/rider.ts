import type { Browser, Page } from 'playwright-core';
import type { Window } from '../browser/browser.ts';
import { besideInPage, linkInPage, paceInPage, restInPage, writeInPage, zoomInPage } from './drive.ts';
import { type Built, CHANNEL, type Gathered, listenInPage, listenInWorker } from './listen.ts';
import { type Route, ZOOM } from './route.ts';
import { type Jump, jumpOf, type Told, toldOf, widthInWords } from './told.ts';
import { CATEGORIES } from './trace.ts';

/** How far one pixel of the wheel goes. It is `WHEEL` in `apps/omnia/hand.ts`. */
const A_PIXEL = 0.000477;
/** How long the ride waits for a picture to settle, in milliseconds. */
const PATIENCE = 10_000;
/** How long it waits for the page to open. A software chip builds its first shaders for many seconds. */
const PATIENCE_AT_FIRST = 60_000;

export interface Ridden {
  /** What the browser says of the chip. On a software chip no time means anything. */
  readonly chip: string;
  readonly isSoftware: boolean;
  /** The page from nothing: its first picture, and the first that is as fine as it gets. */
  readonly opening: Jump;
  /** The shaders that were built for it. */
  readonly built: readonly Built[];
  readonly legs: readonly Told[];
  readonly jumps: readonly Jump[];
  /** What went wrong on the way, in the words of the page and of the browser. */
  readonly faults: readonly string[];
}

/** How the ride goes. */
export interface Way {
  readonly route: Route;
  /** The size of the window. Without it, it is as large as the browser makes it. */
  readonly window?: Window | null;
  /**
   * A file into which Chrome writes what each of its threads did on one leg: the first whose name has these words in it. It
   * makes that leg slower.
   */
  readonly trace?: { readonly into: string; readonly during: string };
  /** Whether every shader is built anew, as on the first visit of somebody whose machine has never seen the page. */
  readonly isFirst?: boolean;
}

/** Opens the page at an address in a browser, and takes it along the whole route. */
export async function rideAlong(
  browser: Browser,
  address: string,
  { route, window = null, trace, isFirst = false }: Way,
  say: (line: string) => void,
): Promise<Ridden> {
  const context = await browser.newContext({ viewport: window });
  try {
    const page = await context.newPage();
    const faults: string[] = [];
    page.on('pageerror', (error) => faults.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') faults.push(message.text());
    });
    await page.addInitScript(listenInPage, CHANNEL);
    // The start of each worker is the only place from which its thread and its chip can be watched.
    const salt = isFirst ? `, ${1 + Math.floor(9999 * Math.random())}` : '';
    await beginWorkersWith(page, `(${listenInWorker})(${JSON.stringify(CHANNEL)}${salt});\n`);
    await page.goto(address, { waitUntil: 'commit' });
    await page.waitForFunction(() => 'ridden' in globalThis);
    const take = () =>
      page.evaluate(() => (globalThis as unknown as { ridden: { take(): Gathered } }).ridden.take());
    const rest = () => page.evaluate(restInPage, PATIENCE);
    await page.waitForFunction(
      () => (globalThis as unknown as { ridden: { last(): unknown } }).ridden.last() !== undefined,
      undefined,
      { timeout: PATIENCE_AT_FIRST },
    );
    await page.evaluate(restInPage, PATIENCE_AT_FIRST);
    const first = await take();
    const said = [...first.said];
    const chip = said.find((line) => line.startsWith('chip ')) ?? 'chip unknown';
    const opening = jumpOf('Opening the page', 0, first);
    say(
      `The first picture came after ${Math.round(opening.seen ?? Number.NaN)} ms, on a chip that is ${chip.slice(5)}.`,
    );

    const legs: Told[] = [];
    const jumps: Jump[] = [];
    let hasTraced = false;
    const ride = async (name: string, go: () => Promise<number>) => {
      say(name);
      await rest();
      said.push(...(await take()).said);
      const isTraced = trace !== undefined && !hasTraced && name.includes(trace.during);
      if (isTraced) await browser.startTracing(page, { path: trace.into, categories: CATEGORIES });
      const began = await go();
      if (isTraced) await browser.stopTracing();
      hasTraced ||= isTraced;
      const gathered = await take();
      said.push(...gathered.said);
      const told = toldOf(name, began, gathered);
      if (told) legs.push(told);
      else faults.push(`No picture came on the leg "${name}".`);
    };
    const jump = async (name: string, go: () => Promise<number>) => {
      say(name);
      await rest();
      await take();
      const at = await go();
      // A jump may show nothing new at once, so the ride waits a little before it asks whether all is still.
      await page.waitForTimeout(100);
      await rest();
      const gathered = await take();
      said.push(...gathered.said);
      jumps.push(jumpOf(name, at, gathered));
    };
    const zoom = (to: number) => page.evaluate(zoomInPage, { to, aSecond: ZOOM, aPixel: A_PIXEL });

    const start = first.heard.at(-1)?.width ?? 2.2e7;
    await ride(`Out to ${widthInWords(route.widest)}`, () => zoom(route.widest));
    await ride(`Back in to ${widthInWords(start)}`, () => zoom(start));
    const beside = await page.evaluate(besideInPage);
    await ride(`In to ${widthInWords(route.narrowest)}`, () => zoom(route.narrowest));
    await rest();
    const ended = await page.evaluate(besideInPage);
    if (ended !== beside) {
      faults.push(
        `The way in went beside what the view is about, so its numbers tell of another place: ${ended}.`,
      );
    }
    const { innermost } = route;
    if (innermost !== undefined) {
      await ride(`On in to ${widthInWords(innermost)}`, () => zoom(innermost));
      await ride(`Back out to ${widthInWords(route.narrowest)}`, () => zoom(route.narrowest));
    }
    await ride(`Back out to ${widthInWords(start)}`, () => zoom(start));
    for (const date of route.dates) {
      await jump(`To the date ${date}`, () => page.evaluate(writeInPage, ['when', date] as const));
    }
    for (const width of route.widths) {
      await jump(`To ${widthInWords(width)} by a link`, () =>
        page.evaluate(linkInPage, { width: `${width}` }),
      );
    }
    for (const { width, paces, from = route.runningFrom } of route.running) {
      await page.evaluate(linkInPage, { width: `${width}` });
      for (const pace of paces) {
        // Each starts from the same date, and far enough from the present that time does not run into it.
        await rest();
        await page.evaluate(writeInPage, ['when', from] as const);
        await rest();
        await ride(`${widthInWords(width)}, ${pace}`, async () => {
          const began = await page.evaluate(paceInPage, pace);
          await page.waitForTimeout(1000 * route.secondsOfRunning);
          return began;
        });
        await page.evaluate(paceInPage, 'It stands still');
      }
    }
    faults.push(...said.filter((line) => line.startsWith('fault ')));
    return {
      chip: chip.slice(5),
      isSoftware: !chip.startsWith('chip real'),
      opening,
      built: first.built,
      legs,
      jumps,
      faults: [...new Set(faults)],
    };
  } finally {
    await context.close();
  }
}

/**
 * Has each worker of the page run this code before its own. Playwright could do it with less, and then the browser would keep
 * no file at all, so that whatever the page asks for ahead would come twice.
 */
async function beginWorkersWith(page: Page, code: string): Promise<void> {
  const session = await page.context().newCDPSession(page);
  session.on('Fetch.requestPaused', async ({ requestId, responseHeaders = [] }) => {
    const { body, base64Encoded } = await session.send('Fetch.getResponseBody', { requestId });
    const own = Buffer.from(body, base64Encoded ? 'base64' : 'utf8');
    await session.send('Fetch.fulfillRequest', {
      requestId,
      responseCode: 200,
      // What comes has another length by now, and is packed no more.
      responseHeaders: responseHeaders.filter(({ name }) => !/^content-(length|encoding)$/i.test(name)),
      body: Buffer.concat([Buffer.from(code), own]).toString('base64'),
    });
  });
  await session.send('Fetch.enable', {
    patterns: [{ urlPattern: '*/assets/worker*.js', requestStage: 'Response' }],
  });
}
