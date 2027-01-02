// Exercise the assembled reader's map adapter with a tiny live drawing.
// This checks the contract without loading any part of the supplied book.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { pinnedChrome } from '../browser/chrome.ts';

const source = (name: string) =>
  readFileSync(resolve(import.meta.dirname, '../../apps/omnia/study', name), 'utf8');
const browser = await chromium.launch({
  executablePath: process.env.OMNIA_CHROMIUM || (await pinnedChrome()),
  args: ['--disable-gpu'],
});
try {
  const page = await browser.newPage({ offline: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.setContent(`<!doctype html><div class="om-body">
    <main class="om-overview"></main><section class="om-local">Local map</section>
    </div><aside></aside>`);
  await page.addStyleTag({ content: source('locator.css') });
  await page.addScriptTag({ content: stripTypeScriptTypes(source('book-map.ts')) });
  const name = 'Physics & "motion" <em>one</em>';
  const hooks = await page.evaluate((label) => {
    const esc = (s: string) =>
      s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    const fields = [
      { key: 'logic', name: 'Logic', hero: 'proof', at: [] },
      { key: 'earth', name: 'Earth', hero: 'stone', at: [0.25, 0.5] },
      { key: 'physics', name: label, hero: 'wave', at: [0.75, 0.25] },
    ];
    const live = new Set<HTMLElement>();
    const map = window.omniaBookMap({
      fields,
      miniature(at) {
        if (!Array.isArray(at)) throw new Error('Expected a field position');
        const el = document.createElement('canvas');
        live.add(el);
        document.body.dataset.live = String(live.size);
        return {
          el,
          spot: at.length ? [at[0], at[1]] : null,
          fit() {
            if (!live.has(el) || !el.isConnected) throw new Error('Drawing was fitted outside its lifetime');
            el.dataset.width = String(el.parentElement?.offsetWidth);
          },
          destroy() {
            if (!live.delete(el)) throw new Error('Drawing destroyed twice');
            document.body.dataset.live = String(live.size);
          },
        };
      },
      esc,
      link: (to, text = to) => `<a href="#${esc(to)}">${esc(text)}</a>`,
      intro: () => ({
        id: 'kinetic-energy--brakes',
        title: label,
        field: 'physics',
        back: true,
        question: label,
      }),
      first: (key) => (key === 'physics' ? { id: 'first-light', title: label } : undefined),
      path: () => ['earth', 'physics'],
      visited: () => ['earth', 'physics'],
      total: 2,
      embedded: false,
    });
    const parts = ['front', 'back'];
    const intro = map.intro((hero, size, leads) => `${hero} ${size} ${leads}`);
    const leaf = map.leaf({ kind: 'plate', field: 'physics' }, parts);
    const aside = document.querySelector('aside');
    const host = document.querySelector('main');
    if (!aside || !host) throw new Error('Missing map fixture');
    aside.innerHTML = intro.join('') + leaf.join('') + map.compact('physics');
    host.innerHTML = map.picture('physics', false);
    return {
      intro: map.start().id,
      hero: intro[0]?.startsWith('wave big true'),
      parts,
      untouched: map.leaf({ kind: 'unknown' }, parts),
      compact: map.compact('unknown'),
      earth: map.leaf({ kind: 'sheet', id: 'earth' }, ['example']).join(''),
      mini: map.picture('physics', true),
    };
  }, name);
  assert.equal(hooks.intro, 'kinetic-energy--brakes');
  assert.equal(hooks.hero, true);
  assert.deepEqual(hooks.parts, ['front', 'back']);
  assert.deepEqual(hooks.untouched, hooks.parts);
  assert.equal(hooks.compact, '');
  assert.match(hooks.earth, /href="#collision"/);
  assert.equal(await page.locator('aside em').count(), 0);
  assert.equal(await page.locator('aside h2 a[href="#kinetic-energy--brakes"]').textContent(), name);
  assert.equal(await page.locator('aside .tell').textContent(), name);
  for (const area of ['.lr-leaf', '.lr-compact']) {
    for (const id of ['first-light', 'region-physics', 'collision'])
      assert.equal(await page.locator(`${area} a[href="#${id}"]`).count(), 1);
  }
  const field = page.getByRole('link', { name, exact: true }).and(page.locator('main .ka-land'));
  const earth = page.locator('main [data-field="earth"]');
  assert.equal(await field.getAttribute('title'), name);
  assert.equal(await field.getAttribute('aria-current'), 'location');
  assert.equal(await field.getAttribute('data-visited'), null);
  assert.equal(await earth.getAttribute('data-visited'), 'true');
  assert.equal(await page.locator('main .ka-journey').getAttribute('d'), 'M250 305L750 152.5');
  const inset = page.locator('main omnia-inset');
  const drawing = page.locator('main canvas[data-width]');
  const marker = field.locator('.om-pin');
  async function registration() {
    await drawing.waitFor({ state: 'attached' });
    const art = await drawing.boundingBox();
    const pin = await marker.boundingBox();
    const hitArea = await field.boundingBox();
    const missing = await page.locator('main .om-unplaced a[href="#region-logic"]').boundingBox();
    assert.ok(hitArea && hitArea.width >= 24 && hitArea.height >= 24);
    const local = await page.locator('.om-local').boundingBox();
    assert.ok(art && pin && local && art.width > 0 && art.height > 0);
    assert.equal(await drawing.getAttribute('data-width'), String(Math.round(art.width)));
    assert.deepEqual(await inset.boundingBox(), art);
    assert.ok(missing && missing.width > 0 && missing.y >= art.y + art.height);
    assert.deepEqual(await inset.locator('svg').boundingBox(), art);
    assert.ok(art.x + art.width <= local.x || art.y + art.height <= local.y);
    assert.ok(Math.abs(pin.x + pin.width / 2 - art.x - art.width * 0.75) < 1);
    assert.ok(Math.abs(pin.y + pin.height / 2 - art.y - art.height * 0.25) < 1);
    assert.equal(
      await marker.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return hit?.closest('a')?.dataset.field;
      }),
      'physics',
    );
  }
  await registration();
  await earth.focus();
  await page.keyboard.press('Tab');
  assert.equal(await field.evaluate((el) => el === document.activeElement), true);
  assert.ok(await marker.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth) >= 2));
  await page.keyboard.press('Enter');
  await page.waitForURL((url) => url.hash === '#region-physics');

  assert.equal(await page.locator('body').getAttribute('data-live'), '1');
  await page.setViewportSize({ width: 360, height: 680 });
  await page.waitForFunction(() => {
    const image = document.querySelector('canvas');
    return image && image.offsetWidth <= 360 && Number(image.dataset.width) === image.offsetWidth;
  });
  await registration();
  await page.locator('main').evaluate((el, html) => {
    el.innerHTML = `<button class="om-dock"><span class="om-world">${html}</span></button>`;
  }, hooks.mini);
  await drawing.waitFor({ state: 'attached' });
  assert.equal(await page.locator('main a').count(), 0);
  assert.equal(await page.locator('main .om-pin[aria-current="location"]').textContent(), '2');
  assert.equal(await page.locator('main .om-pin[data-visited]').textContent(), '1');
  const dock = await page.locator('.om-dock').boundingBox();
  const thumb = await drawing.boundingBox();
  assert.ok(thumb && dock && thumb.height > 0 && thumb.height <= dock.height && thumb.width < dock.width);
  assert.deepEqual(await inset.boundingBox(), thumb);
  assert.deepEqual(await inset.locator('svg').boundingBox(), thumb);
  await inset.evaluate((el) => el.remove());
  assert.equal(await page.locator('body').getAttribute('data-live'), '0');
  assert.equal(errors.length, 0, errors.join('\n'));
  // Mount the same reader as the assembled edition without the sample renderer.
  const readerPage = await browser.newPage({ offline: true });
  readerPage.on('pageerror', (e) => errors.push(e.message));
  await readerPage.setContent('<!doctype html><span id="path-count"></span><main></main>');
  for (const file of ['domains', 'field', 'book-map', 'reader'])
    await readerPage.addScriptTag({ content: stripTypeScriptTypes(source(`${file}.ts`)) });
  const directories = await readerPage.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) throw new Error('Missing reader');
    type Model = Parameters<typeof window.omniaReader>[0];
    const diagram: Model['diagram'] = { sheets: [], things: {}, points: {}, fields: {} };
    const fields = window.omniaCore.map(({ field, subject }, i) => {
      const key =
        field === 'The arts' ? 'arts' : field === 'Logic and reason' ? 'logic' : field.toLowerCase();
      diagram.fields[key] = { hero: key, name: field, say: '' };
      const plates = (key === 'physics' ? [subject, 'mechanics', 'statmech'] : [subject]).map((id) => ({
        id,
        in: key,
        needs: {},
        at: [(i + 1) / 16, 0.5],
        name: id,
      }));
      return { name: field, plates };
    });
    const reader = window.omniaReader({
      main,
      fields,
      diagram,
      byId: new Map(fields.flatMap((f) => f.plates.map((p) => [p.id, p] as const))),
      maps: [],
      nodes: new Map(),
      routes: [],
      esc: (s) => s,
      go() {},
      navOn() {},
      store: { last: () => null, state: () => '', setStatus() {} },
      notes: () => document.createElement('p'),
      find: { isOpen: false, open() {}, close() {} },
      miniature(at) {
        if (!Array.isArray(at)) throw new Error('Miniature lost its anchor');
        return { el: document.createElement('canvas'), spot: [at[0], at[1]], fit() {}, destroy() {} };
      },
    });
    if (!reader.bookMap || reader.handles('map') || reader.handles('region-unknown'))
      throw new Error('Invalid ownership of the book map');
    const start = reader.bookMap.start().id;
    for (const key of Object.keys(diagram.fields)) {
      const id = reader.bookMap.region(key);
      if (!reader.handles(id)) throw new Error(id);
      reader.arrive(id);
      reader.draw(id);
      if (!main.querySelector('.kf-first') || !main.querySelector('omnia-inset canvas'))
        throw new Error('Incomplete directory ' + key);
      if (key === 'physics' && !main.querySelector('.kf-experiment[href="#kinetic-energy"]'))
        throw new Error('No kinetic energy experiment');
    }
    reader.arrive('kinetic-energy', 'brakes');
    reader.enhance('kinetic-energy');
    return { start, resume: reader.bookMap.start().id, count: fields.length };
  });
  assert.deepEqual(directories, { start: 'collision', resume: 'kinetic-energy--brakes', count: 14 });
  assert.deepEqual(errors, []);
  console.log(`Book map adapter passed in Chromium ${browser.version()} with an offline miniature stub.`);
} finally {
  await browser.close();
}
