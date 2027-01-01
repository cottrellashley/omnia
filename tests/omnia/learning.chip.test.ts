import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { tinyWorld } from '../worlds/worlds.ts';

// The real Tile, with the tiny oracle world and a lesson that records the public messages.
const PLATE = `<!doctype html><title>Plate</title>
<input id="draft">
<button id="activity">Light echo</button><button id="library">Library</button>
<button id="next">Geometry</button><button id="stale">Old version</button>
<script>
  const tell = (type, rest = {}) => parent.postMessage({type:'omnia:'+type,version:1,...rest},location.origin);
  const page = canBack => tell('page', {title:canBack ? 'Geometry' : 'Map',canBack});
  onmessage = ({data}) => {
    const state = document.body.dataset;
    if (data.version!==1) return;
    if (data.type==='omnia:context') state.context=JSON.stringify(data);
    if (data.type==='omnia:back') page(false);
    if (data.type==='omnia:find') state.search='yes';
    if (data.type==='omnia:visibility') {
      state.visible = String(data.visible);
      state.size = data.textSize;
    }
  };
  document.querySelector('#activity').onclick=()=>tell('activity',{id:'echo'});
  document.querySelector('#library').onclick=()=>tell('library');
  document.querySelector('#next').onclick=()=>page(true);
  document.querySelector('#stale').onclick=()=>tell('library',{version:0});
  tell('ready');
  page(false);
</script>`;
const size = { width: 1280, height: 840 };
let browser: PinnedBrowser;
let address: string;
let opened: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const { page } = await browser.open('', size);
  address = new URL('apps/omnia/index.html?world=one', page.url()).href;
  await page.close();
});
beforeEach(async () => {
  opened = await browser.open('about:blank', size);
  const { page } = opened;
  await page.route('**/engine/run/worker.ts*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: "import '/tests/run/oracles/worker.ts';" }),
  );
  await page.route('**/worlds/*/sources.json', (route) => route.fulfill({ json: tinyWorld('one').sources }));
  await page.route('**/tile/index.html*', (route) =>
    route.fulfill({ contentType: 'text/html', body: PLATE }),
  );
});
afterEach(async () => {
  await opened.page.close();
  expect(opened.faults).toEqual([]);
});
afterAll(() => browser?.close());

async function withLessons(query = '', edition = '') {
  const { page } = opened;
  await page.addInitScript((version) => {
    document.addEventListener('readystatechange', () => {
      if (window.parent !== window || document.readyState !== 'interactive') return;
      const meta = document.createElement('meta');
      meta.name = 'omnia-tile';
      meta.content = version;
      document.head.append(meta);
    });
  }, edition);
  await page.goto(address + query);
  await page.waitForSelector('#open-learn');
  return page.frameLocator('#learn iframe');
}

test('a site without the book never offers a blank activity', async () => {
  const { page } = opened;
  await page.goto(address);
  await page.waitForSelector('#open-library');
  await page.click('#open-library');
  await page.waitForSelector('[data-activity="echo"]');
  expect(await page.isVisible('#open-learn')).toBe(false);
  expect(await page.locator('[data-activity="learn"], #learn iframe').count()).toBe(0);
});

test('the live lesson sees the Tile’s actual date, width and focus and keeps its draft across tasks', async () => {
  const { page } = opened;
  const lesson = await withLessons('&page=learn');
  const body = lesson.locator('body');
  await lesson.locator('body[data-context]').waitFor();
  expect(await page.getAttribute('#pages', 'data-mode')).toBe('full');
  expect(new URL(page.url()).searchParams.get('page')).toBe('learn');
  const initial = JSON.parse((await body.getAttribute('data-context')) ?? '{}');
  expect(initial).toMatchObject({
    type: 'omnia:context',
    version: 1,
    world: 'one',
    date: await page.textContent('#home-date'),
    scale: await page.textContent('#home-width'),
    subject: { name: await page.textContent('#home-title') },
    view: { width: tinyWorld('one').release.firstView.width },
  });
  await lesson.locator('#draft').fill('A question');
  await page.click('#new-tab');
  await expect.poll(() => body.getAttribute('data-search')).toBe('yes');
  await lesson.locator('#next').click();
  await expect.poll(() => page.getAttribute('#tab-learn', 'title')).toBe('Geometry');
  expect(await page.getAttribute('#return-page', 'title')).toBe('Back within Theory Space');
  await page.click('#return-page');
  await expect.poll(() => page.getAttribute('#tab-learn', 'title')).toBe('Map');
  expect(await page.getAttribute('#return-page', 'title')).toBe('Back to Home');
  await lesson.locator('#activity').click();
  await page.waitForSelector('#echo');
  await expect.poll(() => body.getAttribute('data-visible')).toBe('false');
  expect(new URL(page.url()).searchParams.has('page')).toBe(false);
  await page.click('#return-page');
  await expect.poll(() => body.getAttribute('data-visible')).toBe('true');
  expect(await lesson.locator('#draft').inputValue()).toBe('A question');
  await page.click('#view-menu');
  await page.click('[data-size="large"]');
  await page.click('#view-menu');
  await expect.poll(() => body.getAttribute('data-size')).toBe('large');
  await page.click('#enlarge');
  await page.mouse.move(560, 100);
  await page.mouse.wheel(0, -250);
  await expect
    .poll(async () => JSON.parse((await body.getAttribute('data-context')) ?? '{}').widthMetres)
    .toBeLessThan(initial.widthMetres);
  await page.click('#tasks');
  await page.click('[data-close=learn]');
  expect(await page.locator('#learn iframe').count()).toBe(0);
});

test('only the selected lesson can ask for a new task, using its own version of the protocol', async () => {
  const { page } = opened;
  const lesson = await withLessons();
  expect(await page.locator('#learn iframe').count()).toBe(0);
  await page.click('#tasks');
  await page.click('#open-library');
  await page.fill('#library-words', 'topology');
  await page.click('[data-activity=learn]');
  await lesson.locator('#stale').click();
  await page.evaluate(() => window.postMessage({ type: 'omnia:library', version: 1 }, location.origin));
  await lesson.locator('#next').click();
  await expect.poll(() => page.getAttribute('#tab-learn', 'title')).toBe('Geometry');
  expect(await page.isVisible('#learn')).toBe(true);
  await lesson.locator('#library').click();
  await page.waitForSelector('#library');
  await page.click('[data-activity=learn]');
  expect(await page.locator('#learn iframe').count()).toBe(1);
  expect(await page.getAttribute('#tab-learn', 'title')).toBe('Geometry');
});

test('the small Tile can expand, hide and resume a lesson without losing a draft', async () => {
  const { page } = opened;
  await page.setViewportSize({ width: 360, height: 780 });
  const lesson = await withLessons();
  await page.click('#open-learn');
  await lesson.locator('#draft').fill('Which path?');
  for (const width of [360, 320, 430]) {
    await page.setViewportSize({ width, height: 780 });
    expect(await page.locator('#page-handle').evaluate((bar) => bar.scrollWidth <= bar.clientWidth)).toBe(
      true,
    );
    expect(await page.isVisible('#enlarge')).toBe(true);
  }
  await page.click('#enlarge');
  expect(await page.getAttribute('#pages', 'data-mode')).toBe('full');
  await page.click('#page-close');
  await expect.poll(() => lesson.locator('body').getAttribute('data-visible')).toBe('false');
  await page.click('#home-open');
  await expect.poll(() => lesson.locator('body').getAttribute('data-visible')).toBe('true');
  expect(await lesson.locator('#draft').inputValue()).toBe('Which path?');
});

test('a direct lesson keeps its address under menus and during a narrow View visit', async () => {
  const { page } = opened;
  await page.setViewportSize({ width: 320, height: 680 });
  const idea = 'kinetic-energy--brakes';
  const lesson = await withLessons(`&page=learn&idea=${idea}`, '2');
  await lesson.locator('body[data-context]').waitFor();
  expect(await lesson.locator('body').evaluate(() => location.hash)).toBe(`#${idea}`);
  await lesson.locator('#draft').fill('Keep this question');
  for (const menu of ['#tasks', '#view-menu']) {
    await page.click(menu);
    await lesson.locator('body[data-visible=false]').waitFor({ state: 'attached' });
    expect(new URL(page.url()).searchParams.get('idea')).toBe(idea);
    await page.click(menu);
  }
  await page.click('#open-views');
  expect(new URL(page.url()).searchParams.has('idea')).toBe(false);
  await page.click('[data-show=light-time]');
  await page.waitForSelector('#world-visit');
  for (const selector of ['#page-handle', '#world-visit', '#world-knobs']) {
    const row = page.locator(selector);
    expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth), selector).toBe(true);
  }
  await page.waitForURL((url) => !!url.hash);
  const world = new URL(page.url()).hash;
  await page.locator('#world-scale').press('ArrowLeft');
  await page.waitForURL((url) => url.hash !== world);
  await page.click('#return-world');
  await page.waitForURL((url) => url.hash === world);
  await page.click('[data-show=light-time]');
  await page.locator('#world-scale').press('ArrowLeft');
  await page.waitForURL((url) => url.hash !== world);
  const changed = new URL(page.url()).hash;
  await page.click('#end-view');
  expect(await page.isVisible('#world-visit')).toBe(false);
  expect(new URL(page.url()).hash).toBe(changed);
  await page.click('#return-page');
  expect(await lesson.locator('#draft').inputValue()).toBe('Keep this question');
  expect(new URL(page.url()).searchParams.get('idea')).toBe(idea);
  await page.click('#tasks');
  await page.click('[data-close=learn]');
  expect(new URL(page.url()).searchParams.has('idea')).toBe(false);
});
