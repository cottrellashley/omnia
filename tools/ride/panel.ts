// Local interaction checks. This never approves or compares engine photographs.
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { type Browser, chromium, type Page } from 'playwright-core';
import { FLAGS } from '../browser/browser.ts';
import { pinnedChrome } from '../browser/chrome.ts';
import { serveSite } from '../build/site.ts';

const root = resolve(import.meta.dirname, '../..');
const folder = resolve(process.argv[2] ?? 'film/panel');
const server = await serveSite(root, folder);
try {
  const browser = await chromium.launch({
    executablePath: process.env.OMNIA_CHROMIUM || (await pinnedChrome()),
    args: process.argv.includes('--book-only') ? ['--disable-gpu'] : FLAGS,
  });
  try {
    console.log('Browser', browser.version());
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' });
    const faults: string[] = [];
    page.setDefaultTimeout(60000);
    page.on('pageerror', (e) => {
      console.error(e.message);
      faults.push(e.message);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') {
        console.error(m.location().url, m.text().slice(0, 240));
        faults.push(m.text().slice(0, 240));
      }
    });
    if (process.argv.includes('--panel-only') && process.argv.includes('--book-only'))
      throw new Error('Choose either the panel or the book, or omit both flags to run both checks.');
    if (!process.argv.includes('--panel-only')) {
      await book(page);
      await touch(browser);
    }
    if (!process.argv.includes('--book-only')) await panel(page);
    assert.deepEqual(faults, []);
    console.log('Panel checks passed.');
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}

async function shot(p: Page, name: string) {
  if (process.argv.includes('--capture')) await p.screenshot({ path: join(root, 'film', `${name}.png`) });
}
// Dates change membership in one drawing, including during a drag.
async function sheets(p: Page) {
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  const stage = p.locator('.ka-stage');
  const dial = p.locator('.ka-dates');
  const world = await stage.locator('.ka-world').elementHandle();
  const physics = await stage.locator('[data-field="physics"]').elementHandle();
  const box = await stage.boundingBox();
  const place = await physics.boundingBox();
  assert.ok(box && place);
  const check = async (era: number) => {
    await p.locator(`.ka-dates[data-current="${era}"]`).waitFor();
    assert.deepEqual(await world.boundingBox(), box);
    assert.deepEqual(await physics.boundingBox(), place);
    assert.equal(await stage.locator('.ka-world').count(), 1);
    assert.equal(await stage.locator('[data-impression]:visible').count(), 10 - era);
    assert.equal(
      await stage.evaluate((el, date) => {
        const layers = Array.from(el.querySelectorAll<SVGElement>('[data-since]'));
        return (
          layers.every((node) => node.getClientRects().length > 0 === Number(node.dataset.since) >= date) &&
          el.getAnimations({ subtree: true }).length === 0
        );
      }, era),
      true,
    );
    return stage
      .locator('.ka-land:visible')
      .evaluateAll((items) => items.map((i) => i.getAttribute('data-field')));
  };
  const ink = stage.locator('[data-impression]');
  assert.deepEqual(
    await ink.evaluateAll((items) => items.map((item) => item.getAttribute('data-impression'))),
    ['bang', 'atoms', 'stars', 'earth', 'cells', 'animals', 'dinosaurs', 'people', 'cities', 'today'],
  );
  assert.equal(await stage.locator('image').count(), 0);
  // A drawing must lead to the field it depicts, including on a touch screen.
  const checkHits = async () => {
    const missed = await stage.locator('.ka-land').evaluateAll((links) =>
      links
        .filter((link) => {
          const box = link.querySelector('.ka-hit')?.getBoundingClientRect();
          return (
            !box ||
            document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest('a') !== link
          );
        })
        .map((el) => el.getAttribute('data-field')),
    );
    assert.deepEqual(missed, []);
  };
  await checkHits();
  const x = box.x + 44,
    y = box.y + 50;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x, y + 64, { steps: 4 });
  await check(1);
  await p.mouse.move(x, y, { steps: 4 });
  await p.mouse.up();
  await check(0);
  await p.locator('[data-sheet="1"]').click();
  await check(1);
  await p.locator('.ka-now').click();
  await check(0);
  await p.locator('.ka-zoom').click();
  const enlarged = await world.boundingBox();
  assert.ok(enlarged && enlarged.width > box.width);
  await dial.press('ArrowLeft');
  assert.deepEqual(await world.boundingBox(), enlarged);
  await p.locator('.ka-zoom').click();
  await check(1);
  await p.mouse.move(x, y);
  let previous = await check(1);
  for (let i = 2; i <= 9; i++) {
    await p.mouse.wheel(0, -120);
    const fields = await check(i);
    assert.ok(fields.every((field) => previous.includes(field)));
    previous = fields;
  }
  assert.deepEqual(previous, ['physics']);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  for (let i = 8; i >= 0; i--) {
    await p.mouse.wheel(0, 120);
    const fields = await check(i);
    assert.ok(previous.every((field) => fields.includes(field)));
    previous = fields;
  }
  assert.equal(previous.length, 14);
  await p.locator('.ka-play').click();
  await p.locator('.ka-play[aria-label="Pause"]').waitFor();
  await dial.press('ArrowRight');
  await p.locator('.ka-play[aria-label="Play to today"]').waitFor();
  await dial.press('End');
  await dial.click();
  await p.locator('[data-jump="6"]').click();
  await check(6);
  await p.locator('.ka-aside [href="#collision"]').waitFor();
  await p.locator('.ka-later').click();
  await check(5);
  await p.locator('.ka-earlier').click();
  await check(6);
  await p.locator('.ka-now').click();
  await check(0);
  await p.setViewportSize({ width: 320, height: 720 });
  await checkHits();
  await p.locator('.ka-fauna').click();
  await p.locator('.ka-field .kf-first[href="#first-ancestry"]').waitFor();
  await p.locator('.ka-caption a').click();
  await p.setViewportSize({ width: 1280, height: 860 });
  await stage.locator('.ka-land').first().waitFor();
  console.log('Fixed landmarks, cumulative dates, drag reversal, zoom and playback interruption passed.');
}

async function book(p: Page) {
  const open = async (id: string) => {
    await p.goto(`${server.address}tile/#${id}`);
    await p.locator('main > :is(article,section)').first().waitFor();
  };
  await open('map');
  await sheets(p);
  assert.equal(await p.locator('.ka-stage [data-field]').count(), 14);
  const dial = p.locator('.ka-dates');
  await dial.press('Home');
  await p.locator('.ka-dates[data-current="9"]').waitFor();
  for (let i = 8; i >= 0; i--) {
    await dial.press('ArrowRight');
    await p.locator(`.ka-dates[data-current="${i}"]`).waitFor();
  }
  const stage = p.locator('.ka-stage');
  await stage.hover();
  await p.mouse.wheel(0, -120);
  await p.locator('.ka-dates[data-current="1"]').waitFor();
  const box = await stage.boundingBox();
  assert.ok(box);
  await p.mouse.move(box.x + 80, box.y + 160);
  await p.mouse.down();
  await p.mouse.move(box.x + 80, box.y + 48, { steps: 6 });
  await p.mouse.up();
  await p.locator('.ka-dates[data-current="0"]').waitFor();
  await p.locator('.ka-stage [data-field=physics]').press('Enter');
  await p.locator('.kf-experiment[href="#collision"]').waitFor();
  const contours = (parent: string) =>
    p.locator(`${parent} .kf-wide path`).evaluateAll((paths) => paths.map((path) => path.getAttribute('d')));
  const physics = await contours('.kf-map');
  assert.ok(physics.some((d) => d?.includes(' Q')));
  await p.locator('[data-sheet="1"]').click();
  await p.locator('.ka-stage [data-field=physics]').press('Enter');
  await p.locator('.kf-experiment[href="#collision"]').waitFor();
  assert.ok(await dial.evaluate((el) => document.activeElement === el));
  await p.locator('.kf-experiment[href="#collision"]').press('Enter');
  await p.locator('[data-add=collision]').click();
  const result = p.locator('.omd figcaption');
  assert.match(await result.innerText(), /3.00 m\/s.*9.00 J/);
  await p.getByLabel('Parked mass').press('End');
  assert.match(await result.innerText(), /1.00 m\/s.*15.00 J/);
  await p.locator('.omd-check button').first().click();
  await p.locator('.lr-door[href="#kinetic-energy"]').click();
  await p.locator('[data-add=kinetic-energy]').click();
  const note = p.locator('#note-kinetic-energy');
  await note.fill('Where did the energy go?');
  const joules = async (key: string) =>
    Number(await p.locator(`[data-ke-${key}]`).getAttribute('data-joules'));
  const before = await joules('total');
  assert.ok(before > 0);
  await p.locator('[data-ke-double]').click();
  assert.equal(await joules('total'), before * 4);
  for (const [key, share] of [
    ['End', 0.95],
    ['Home', 0.05],
    ['ArrowRight', 0.1],
  ] as const) {
    await p.locator('[name=heat]').press(key);
    const heat = await joules('thermal');
    assert.ok(Math.abs(heat / (before * 4) - share) < 1e-12);
    assert.ok(Math.abs((heat + (await joules('other'))) / (before * 4) - 1) < 1e-12);
  }
  await p.locator('[name=time]').press('End');
  await p.locator('.lr-door[href="#thermal-transfer"]').click();
  await p.locator('[data-add=thermal-transfer]').click();
  assert.match(await result.innerText(), /4000 J.*40.0 °C/);
  await p.getByLabel('Rim capacity').press('End');
  assert.match(await result.innerText(), /5000 J.*30.0 °C/);
  await p.locator('.omd-check button').last().click();
  await p.locator('[data-learn=understood]').click();
  await p.locator('.lr-door[href="#kinetic-energy"]').click();
  assert.equal(await joules('total'), before * 4);
  assert.equal(await p.locator('[name=heat]').inputValue(), '10');
  assert.equal(await p.locator('[name=time]').inputValue(), '1000');
  await p.locator('[data-ke-entry=brakes]').click();
  assert.equal(new URL(p.url()).hash, '#kinetic-energy--brakes');
  assert.equal(await note.inputValue(), 'Where did the energy go?');
  assert.equal(await joules('total'), 1000);
  await p.locator('[data-ke-double]').click();
  assert.equal(await joules('total'), 4000);
  await p.keyboard.press('m');
  await p.locator('.om-locate[open] .om-local .kf-trail.om-near').first().waitFor({ state: 'attached' });
  assert.deepEqual(await contours('.om-locate[open] .om-local'), physics);
  await p.locator('.om-locate[open] .om-stops [aria-current]').click();
  assert.equal(new URL(p.url()).hash, '#kinetic-energy--brakes');
  assert.equal(await joules('total'), 4000);
  await p.locator('[data-nav=map]').click();
  await p.locator('.ka-resume h2 a[href="#kinetic-energy--brakes"]').click();
  await p.locator('.ke[data-entry=brakes]').waitFor();
  assert.equal(await joules('total'), 4000);
  await p.locator('[data-nav=my-path]').click();
  for (const [id, state] of [
    ['collision', 'Attempted'],
    ['kinetic-energy', 'Visited'],
    ['thermal-transfer', 'Understood'],
  ] as const)
    assert.ok(
      (await p.locator(`[data-step="${id}"] small`).innerText()).toLowerCase().includes(state.toLowerCase()),
    );
  assert.equal(await p.locator('[data-step]').count(), 3);
  await p.locator('#find-open').click();
  await p.locator('#q').fill('thermal transfer');
  await p.locator('#q').press('Enter');
  await p.locator('[data-add=thermal-transfer]').waitFor();
  assert.match(await result.innerText(), /3600.0 J.*26.0 °C/);
  await p.keyboard.press('m');
  await p.locator('.om-locate[open] .om-stops [data-stop=kinetic-energy]').click();
  await note.waitFor();
  assert.equal(await joules('total'), 4 * before);
  await p.reload();
  assert.equal(await note.inputValue(), 'Where did the energy go?');
  await open('ideas');
  const first = await p
    .locator('.lr-entry a[href^="#first-"]')
    .evaluateAll((list) => list.map((a) => a.getAttribute('href')?.slice(1)));
  assert.equal(new Set(first).size, 14);
  for (const id of first) {
    assert.ok(id);
    await open(id);
    await p.locator('.omd figure svg').waitFor();
    assert.ok(await p.locator('.omd-source a').getAttribute('href'));
    assert.equal(await p.locator('.omd-check button').count(), 2);
  }
  for (const width of [320, 390, 560, 1280]) {
    await p.setViewportSize({ width, height: 840 });
    for (const id of [
      'map',
      'map--physics',
      'collision',
      'kinetic-energy',
      'thermal-transfer',
      'first-winding',
      'my-path',
    ]) {
      await open(id);
      await p.waitForFunction((id) => document.title.includes('Omnia') && location.hash === `#${id}`, id);
      await p.evaluate(
        () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} ${id}`);
    }
  }
  console.log(
    'Ten sheets, keyboard, Physics, trial retention, budget, search, path, notes and widths passed.',
  );
}

// Real touch input lets Chromium decide whether the fan or the document takes a swipe.
async function touch(browser: Browser) {
  const p = await browser.newPage({
    viewport: { width: 320, height: 560 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  try {
    await p.goto(`${server.address}tile/`);
    const input = await p.context().newCDPSession(p);
    const stage = p.locator('.ka-stage');
    await stage.waitFor();
    async function swipe(distance: number) {
      const box = await stage.boundingBox();
      assert.ok(box);
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 8; step++)
        await input.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x, y: y + (distance * step) / 8 }],
        });
      await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await swipe(110);
    await p.locator('.ka-dates[data-current="1"]').waitFor({ state: 'attached' });
    await swipe(-110);
    await p.locator('.ka-dates[data-current="0"]').waitFor();
    // A tap during inertial scrolling only stops the fling. Let the browser
    // finish moving the document before trying to open Dates.
    await p.evaluate(() => {
      document.addEventListener(
        'scrollend',
        () => {
          document.body.dataset.scrolled = 'yes';
        },
        { once: true },
      );
    });
    await swipe(-85);
    await p.waitForFunction(() => scrollY > 0 && document.body.dataset.scrolled === 'yes');
    await p.locator('.ka-dates').tap();
    await p.locator('.ka-index-dates [data-jump="5"]').tap();
    await p.locator('.ka-dates[data-current="5"]').waitFor();
    await p.locator('.ka-index-dates').waitFor({ state: 'hidden' });
    await p.locator('.ka-dates').press('Home');
    await p.locator('.ka-frame[data-edge=first]').waitFor();
    await p.evaluate(() => scrollTo(0, 90));
    await swipe(80);
    await p.waitForFunction(() => scrollY < 90);
    await p.locator('.ka-frame[data-edge=first]').waitFor();
    console.log('Touch turned the map and released scrolling at both ends.');
  } finally {
    await p.close();
  }
}

async function panel(p: Page) {
  await p.goto(`${server.address}omnia/`, { waitUntil: 'domcontentloaded' });
  console.log('Waiting for the world to settle.');
  await p.waitForURL((u) => !!u.hash, { timeout: 240000 });
  const world = new URL(p.url()).hash;
  assert.ok(await p.isVisible('#home-open'));
  console.log('First world address', world.slice(0, 70));
  await shot(p, 'earth');
  await p.click('#home-open');
  const child = p.frameLocator('#learn iframe');
  await child.locator('.ka-stage').waitFor();
  await p.click('#enlarge');
  await shot(p, 'overview');
  await child.locator('.ka-dates').click();
  await child.locator('.ka-index-dates [data-jump="6"]').click();
  await shot(p, 'formation');
  await child.locator('.ka-aside a[href="#collision"]').click();
  await child.locator('.lr-door[href="#kinetic-energy"]').click();
  await child.locator('[data-ke-entry=brakes]').click();
  await p.waitForURL((u) => u.searchParams.get('idea') === 'kinetic-energy--brakes');
  assert.equal(new URL(p.url()).hash, world);

  await p.reload();
  await child.locator('.ke[data-entry=brakes]').waitFor();
  await child.locator('.om-open:visible,.om-dock:visible').first().click();
  await p.locator('#return-page[title="Back within Theory Space"]').click();
  await child.locator('.om-locate[open]').waitFor({ state: 'hidden' });
  await child.locator('[data-ke-double]').click();
  await child.locator('.lr-door[href="#light-time"]').click();
  await child.locator('[data-request=light-time]').click();
  await p.waitForSelector('#lens-ink[data-lens=light-time]', { timeout: 180000 });
  await p.click('#open-views');
  await p.click('[data-show=sunlight]');
  await p.waitForSelector('#lens-ink[data-lens=sunlight]');
  await p.waitForURL((u) => u.hash !== world);
  await shot(p, 'sunlight');
  const sunlight = new URL(p.url()).hash;
  const when = await p.locator('#world-date').innerText();
  await p.locator('#panel-time').press('ArrowLeft');
  await p.waitForFunction((s) => document.querySelector('#world-date')?.textContent !== s, when);
  await p.waitForURL((u) => u.hash !== sunlight);
  console.log('Sunlight followed the changed world date.');
  await p.click('[data-show=light-time]');
  await p.waitForSelector('#lens-ink[data-lens=light-time]', { timeout: 180000 });
  assert.equal(await p.locator('[data-show][aria-pressed=true]').count(), 1);
  const scale = await p.locator('#world-width').textContent();
  await p.locator('#world-scale').press('ArrowLeft');
  await p.waitForFunction((s) => document.querySelector('#world-width')?.textContent !== s, scale);
  await p.click('#return-world');
  await p.waitForURL((u) => u.hash === world);
  await p.click('#return-page');
  await child.locator('[data-request=light-time]').waitFor();
  await p.click('#return-page');
  await child.locator('.ke[data-entry=brakes]').waitFor();
  assert.equal(await child.locator('[data-ke-total]').getAttribute('data-joules'), '4000');
  await p.click('#open-learn');
  await child.locator('.ka-stage').waitFor();
  await shot(p, 'atlas');
  await child.locator('.ka-stage [data-field=physics]').click();
  await child.locator('.kf-experiment[href="#collision"]').click();
  await child.locator('.omd').waitFor();
  await shot(p, 'collision');
  await p.setViewportSize({ width: 360, height: 780 });
  await child.locator('.om-dock').click();
  await child.locator('.om-locate[open]').waitFor();
  await shot(p, 'mobile-map');
  await p.keyboard.press('Escape');
  await child.locator('.lr-door[href="#kinetic-energy"]').click();
  await child.locator('.ke').waitFor();
  await shot(p, 'mobile-lesson');
  console.log('Pill, teaching time, direct lesson, locator, View switch, scale, Return and trial passed.');
}
