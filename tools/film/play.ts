import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { openOwnChrome } from '../browser/own.ts';
import { serveAsWritten } from './as-written.ts';
import { type Cell, layOut } from './sheet.ts';
import { pixelsTo, planOf } from './steps.ts';

/*
 * `node tools/film/play.ts <plan.json>`: does on the page what a visitor would do, and keeps pictures of it. A film opens
 * each of its views by a link. This one comes to a view as a hand does: by the wheel, a click, a key, or time that runs.
 * `steps.ts` says what a plan may hold, and tools/film/plans has two.
 */

const { values: asked, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    /** Pages that are served already, such as the public ones. Without it, those of this repository are served as written. */
    at: { type: 'string' },
    /** The pinned Chrome on its software chip, for a machine without another one. It is slow. */
    software: { type: 'boolean', default: false },
    /** The folder that the pictures go into. */
    into: { type: 'string', default: 'film/played' },
  },
});

/** How long one picture may take, in milliseconds. The software chip builds its shaders for long, and draws a town for minutes. */
const PATIENCE = asked.software ? 300_000 : 90_000;
/** The most that the wheel turns at once, in pixels, and how long it rests after that, in milliseconds. */
const [AT_ONCE, REST] = [3000, 60];

const plan = planOf(readFileSync(resolve(positionals[0] ?? ''), 'utf8'));
const into = resolve(asked.into);
mkdirSync(into, { recursive: true });
const served = asked.at ? undefined : await serveAsWritten(resolve(import.meta.dirname, '../..'));
/** Where the page of Omnia lies. In the repository it is among the apps. */
const omnia = served ? new URL('/apps/omnia/', served.address) : new URL('/omnia/', asked.at);
const browser = await openOwnChrome(asked.software);
try {
  const [width, height] = plan.window;
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (error) => console.log(`Went wrong: ${error.stack ?? error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(`Went wrong: ${message.text()} ${message.location().url}`);
  });
  await page.goto(new URL(plan.link, omnia).href);
  await page.mouse.move(width / 2, height / 2);
  await isWhole(page);
  const cells: Cell[] = [];
  for (const { point, click, tap, type, press, to, wait, ask, shot } of plan.steps) {
    if (point) await page.mouse.move(...point);
    if (click) await page.mouse.click(...click);
    if (tap) await tapOn(page, tap);
    if (type) await page.keyboard.type(type);
    if (press) await page.keyboard.press(press);
    if (to) await wheelTo(page, to);
    if (wait) await page.waitForTimeout(wait);
    if (ask) console.log(JSON.stringify(await page.evaluate(ask)));
    if (!shot) continue;
    const words = [shot, ...((await isWhole(page)) ? [] : ['not whole']), await said(page)];
    const picture = await page.screenshot({ type: 'jpeg', quality: 90, timeout: PATIENCE });
    writeFileSync(join(into, `${String(cells.length).padStart(2, '0')}-${shot}.jpg`), picture);
    cells.push({ words, picture: `data:image/jpeg;base64,${picture.toString('base64')}` });
    console.log(words.join(' | '), '|', await page.evaluate(() => location.hash));
  }
  for (const [at, sheet] of (await layOut(browser, cells)).entries()) {
    writeFileSync(join(into, `sheet-${at + 1}.jpg`), sheet);
  }
  console.log(`The pictures lie in ${into}.`);
} finally {
  await browser.close();
  await served?.close();
}

/** Clicks what a selector finds. A button that the page hides at that moment is out of reach of a hand. */
async function tapOn(page: Page, selector: string): Promise<void> {
  if (!(await page.isVisible(selector)))
    throw new Error(`The page does not show "${selector}" at that moment, so nobody can tap it.`);
  await page.click(selector);
}

/** Turns the wheel as a hand does, until the view that the link tells is so wide. The glide after that takes a second. */
async function wheelTo(page: Page, width: number): Promise<void> {
  const now = await page.evaluate(() => {
    return Number(new URLSearchParams(location.hash.slice(1)).get('width'));
  });
  if (!(now > 0))
    throw new Error('The link of the page tells no width yet, so nobody knows how far to turn.');
  for (let left = pixelsTo(now, width); Math.abs(left) > 1; ) {
    const turn = Math.sign(left) * Math.min(Math.abs(left), AT_ONCE);
    await page.mouse.wheel(0, turn);
    await page.waitForTimeout(REST);
    left -= turn;
  }
  await page.waitForTimeout(1500);
}

/** Waits until the picture has all that it needs. While time runs it never comes to rest, and is as whole as it gets. */
async function isWhole(page: Page): Promise<boolean> {
  try {
    await page.waitForFunction(
      () => ['yes', 'time runs'].includes(document.body.dataset['shown'] ?? ''),
      undefined,
      { timeout: PATIENCE, polling: 60 },
    );
    return true;
  } catch {
    return false;
  }
}

/** What the page says of its view: what it is about, when, and how wide. */
function said(page: Page): Promise<string> {
  return page.evaluate(() =>
    ['title', 'moment', 'scale-words']
      .map((id) => document.getElementById(id)?.textContent?.trim())
      .join(', '),
  );
}
