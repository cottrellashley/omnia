import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { openOwnChrome } from '../browser/own.ts';
import { serveSite } from '../build/site.ts';

// The owner’s edition is optional. Test the assembled book over HTTP without an installed server,
// a saved reading history, external dependencies or a test hook in the reader.
const folder = process.argv[2];
if (!folder || !existsSync(join(folder, 'tile/index.html')))
  throw new Error('Give the folder of an assembled learning edition containing tile/index.html.');

// The supplied book draws Home and handles its own dates. Exercise its public
// links, including a cold start on a field. The sample's date controls have
// separate coverage in panel.ts.
async function openField(page: Page, key: string, reload = false) {
  await page.evaluate((field) => {
    location.hash = `map--${field}`;
  }, key);
  if (reload) await page.reload();
  const explore = page.locator(`:is(.lr-leaf, .lr-compact) a[href="#region-${key}"]:visible`).first();
  await explore.focus();
  await explore.press('Enter');
  await page.waitForURL((url) => url.hash === `#region-${key}`);
  await page.locator('.ka-stage .kf-node').first().waitFor();
  await page.locator(`.ka-inset omnia-inset[data-here="${key}"] .om-native-picture`).waitFor();
}

async function atlas(page: Page) {
  const chart = page.locator('.ka-stage');
  const intro = page.locator('a[href="#region-physics"]:visible').first();
  await intro.waitFor();
  await page.locator('a[href="#collision"]:visible').first().waitFor();
  await page.locator('[data-nav=ideas]').click();
  const fields = page.locator('.lr-entry a[href^="#map--"]');
  await fields.first().waitFor();
  const all = await fields.evaluateAll((items) => items.map((el) => el.getAttribute('href')?.slice(6) ?? ''));
  assert.equal(new Set(all).size, 14);
  const subjects = new Set<string>();
  for (const key of all) {
    await openField(page, key, key === 'mathematics');
    const links = await chart
      .locator('.kf-node:not(.kf-first,.kf-experiment)')
      .evaluateAll((nodes) => nodes.map((a) => a.getAttribute('href')));
    for (const href of links) {
      assert.ok(href && /^#(plates--|plate-)/.test(href));
      subjects.add(href);
    }
    await page.locator('.ka-caption a').click();
    await intro.waitFor();
  }
  assert.equal(subjects.size, 116);
  assert.ok(subjects.has('#plate-geometry') && subjects.has('#plate-integral'));
  await openField(page, 'mathematics');
  await chart.locator('.kf-first').click();
  const input = page.locator('#first-demo input[type=range]').first();
  await input.press('End');
  const radius = await input.inputValue();
  const note = page.locator('#note-first-winding');
  await note.fill('A thought in progress');
  const top = await page.evaluate(() => scrollY);
  const inspect = page.locator('.om-open:visible, .om-dock:visible').first();
  await inspect.click();
  const dialog = page.locator('dialog.om-locate[open]');
  await dialog.waitFor();
  await dialog.locator('.om-overview .om-native-picture').waitFor();
  assert.equal(await dialog.locator('.om-fields a').count(), 14);
  assert.equal(await dialog.locator('.ka-land[aria-current]').getAttribute('data-field'), 'mathematics');
  assert.equal(await dialog.locator('.om-stops [aria-current]').getAttribute('data-stop'), 'first-winding');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => scrollY), top);
  assert.equal(await input.inputValue(), radius);
  assert.equal(await note.inputValue(), 'A thought in progress');
  await inspect.click();
  await dialog.locator('[data-field="life"] .om-pin').click();
  await chart.locator('.kf-first[href="#first-ancestry"]').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await chart.locator('.kf-first').click();
  await page.locator('.om-dock').click();
  await dialog.locator('.om-fields summary').click();
  await dialog.locator('.om-fields a[href="#region-physics"]').click();
  await chart.locator('.kf-live').click();
  await page.locator('.pl-page').waitFor();
  assert.ok(page.url().endsWith('#plate-integral'));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1370, height: 880 });
  await page.locator('[data-nav=map]').click();
  await intro.waitFor();
  console.log(
    'Native Home, fourteen field maps, 116 subjects, desktop and phone locators, notes and experiment state passed.',
  );
}

async function checkLocator(page: Page, id: string) {
  const opener = page.locator('.om-open:visible,.om-dock:visible').first();
  await opener.click();
  const panel = page.locator('.om-locate[open]');
  assert.equal(await panel.locator('.om-stops [aria-current]').getAttribute('data-stop'), id);
  assert.equal(await panel.locator('.om-stops [data-stop]').count(), 26);
  assert.match(await panel.locator('.om-stops [aria-current] .om-saved').innerText(), /Step/);
  await panel.locator('.om-close').click();
  await panel.waitFor({ state: 'detached' });
}

async function firstIdeas(page: Page) {
  await page.locator('[data-nav="ideas"]').click();
  const entries = page.locator('.lr-entry a[href^="#first-"]');
  await entries.first().waitFor();
  const ids = await entries.evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
  assert.equal(new Set(ids).size, 14, 'The index must lead to distinct experiments in all fourteen fields');
  for (const hash of ids) {
    await page.evaluate((destination) => {
      location.hash = destination;
    }, hash);
    await page.locator(`[data-add="${hash.slice(1)}"]`).waitFor();
    const demo = page.locator('#first-demo');
    const related = await page
      .locator('.lr-door')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
    assert.ok(
      related.length > 0 && related.every((href) => href !== hash && ids.includes(href)),
      `${hash} has an unreachable connection`,
    );
    const moved = await demo.evaluate((root) => {
      const picture = root.querySelector('svg');
      if (!picture?.childElementCount || !root.querySelector('.omd-source a[href^="https://"]')) return false;
      const before = picture.outerHTML;
      const controls = root.querySelectorAll<HTMLInputElement | HTMLButtonElement>(
        '.omd-controls input, .omd-controls button[aria-pressed="false"]',
      );
      for (const option of controls) {
        if (option instanceof HTMLInputElement) {
          option.value = option.value === option.max ? option.min : option.max;
          option.dispatchEvent(new Event('input', { bubbles: true }));
        } else option.click();
        if (picture.outerHTML !== before) return true;
      }
      return false;
    });
    assert.ok(moved, `${hash} needs a source and an experiment that responds to its controls`);
    await demo.locator('.omd-check button').first().click();
    assert.ok(await demo.locator('.omd-reply').textContent(), `${hash} gave no feedback`);
  }
  console.log('All 14 first ideas have responsive figures, sources and question feedback.');
}

async function geometry(page: Page) {
  await page.locator('[data-nav=ideas]').click();
  await page.locator('.lr-entry a[href="#first-winding"]').click();
  await page.locator('[data-add=first-winding]').click();
  await page.locator('[data-learn=understood]').click();
  await page.locator('#note-first-winding').fill('Where is the hole?');
  await page.locator('.notes .saved').filter({ hasText: 'Saved in this browser.' }).waitFor();
  await page.locator('.lr-deep a[href="#plate-geometry"]').click();
  const nodes = page.locator('.pl-page .node[data-id]');
  await nodes.first().waitFor();
  const ids = await nodes.evaluateAll((all) => [
    ...new Set(all.map((node) => node.getAttribute('data-id') ?? '')),
  ]);
  assert.equal(ids.length, 26, 'Geometry & topology must offer 26 nodes');
  const choose = page.locator('[data-learn=choose]');
  await choose.click();
  const hit = nodes.filter({ hasText: 'Homology' }).first();
  await hit.click();
  assert.match(await page.locator('#lr-picked').innerText(), /Homology/);
  assert.equal(await page.locator('.pl-sheet .route-stop').count(), 1);
  await hit.press('Enter');
  assert.equal(await page.locator('.pl-sheet .route-stop').count(), 0);
  await choose.click();
  await page.locator('.pl-page .node[data-id="homology"]').first().click();
  await page.locator('[data-add=homology]').click();
  await checkLocator(page, 'homology');
  const added = new Set([
    'homology',
    'riemannian',
    'representations',
    'covering-groups',
    'root-systems',
    'index-theorem',
    'spin-structures',
  ]);
  for (const id of ids) {
    await page.evaluate((name) => {
      location.hash = name;
    }, id);
    await page.locator(`[data-add="${id}"]`).waitFor();
    const lesson = page.locator('article.lesson');
    assert.ok(await lesson.locator('.prose section').count(), `${id} has no sections`);
    assert.equal(await lesson.locator('.empty, .sim-error, .katex-error').count(), 0, `${id} did not render`);
    if (!added.delete(id)) continue;
    const figure = lesson.locator(`figure[data-sim="tile-${id}"]`);
    const drawing = figure.locator('svg[role=img]').first();
    const before = await drawing.innerHTML();
    assert.ok(before && (await lesson.locator(`#${id}--ex`).count()), `${id} needs a drawing and exercises`);
    const slider = figure.locator('input[type=range]').first();
    await slider.press('End');
    assert.notEqual(await drawing.innerHTML(), before, `${id} did not redraw`);
  }
  assert.equal(added.size, 0, 'The seven new lessons must be reachable from the map');
  console.log('All 26 Geometry lessons opened and the seven new diagrams responded.');
}

async function followPath(page: Page) {
  await page.locator('[data-nav=my-path]').click();
  const steps = () =>
    page.locator('[data-step]').evaluateAll((all) => all.map((item) => item.getAttribute('data-step')));
  await page.locator('[data-learn=fill]').click();
  const ordered = ['first-winding', 'topological-spaces', 'invariants', 'homology'];
  assert.deepEqual(await steps(), ordered);
  await page.locator('[data-step=homology] [data-learn=up]').click();
  assert.deepEqual(await steps(), [...ordered.slice(0, 2), 'homology', 'invariants']);
  await page.locator('[data-learn=undo]').click();
  await page.reload();
  await page.locator('[data-step=homology]').waitFor();
  assert.deepEqual(await steps(), ordered, 'The path should survive a reload');
  await page.locator('[data-step=first-winding] a').click();
  await page.locator('[data-learn=understood][aria-pressed=true]').waitFor();
  assert.equal(await page.locator('#note-first-winding').inputValue(), 'Where is the hole?');
  await page.locator('[data-steps] a[href="#topological-spaces"]').first().click();
  await page.locator('[data-add=topological-spaces]').waitFor();
  await page.keyboard.press(']');
  await page.locator('[data-add=invariants]').waitFor();
  await page.keyboard.press('[');
  await page.locator('[data-add=topological-spaces]').waitFor();
  // A personal path can cross fields. Editing its order should redraw the
  // projection without closing the reader's route or changing lesson state.
  await page.locator('[data-nav=my-path]').click();
  await page.locator('[data-learn=theme-1]').click();
  const compass = page.locator('.lr-compass');
  await compass.locator('summary').click();
  const journey = compass.locator('.ka-journey').first();
  const before = await journey.getAttribute('d');
  assert.ok(before);
  await page.locator('[data-step=first-perspective] [data-learn=up]').click();
  await journey.waitFor();
  assert.notEqual(await journey.getAttribute('d'), before);
  const route = await journey.getAttribute('d');
  await compass.locator('.om-native-picture').waitFor();
  await compass.locator('.ka-land[data-field=mathematics] .om-pin').click();
  assert.equal(await page.locator('.ka-inset .ka-journey').getAttribute('d'), route);
  await page.locator('.kf-node[href="#plates--algebra"]').click();
  await page.locator('.om-dock').waitFor();
  await page.keyboard.press('m');
  const position = page.locator('.om-locate[open]');
  assert.equal(await position.locator('.om-stops [aria-current]').getAttribute('data-stop'), 'algebra');
  await position.locator('.om-stops [data-stop=geometry]').click();
  await page.locator('.pl-page .node[data-id=homology]').first().click();
  await page.locator('[data-add=homology]').waitFor();
  await checkLocator(page, 'homology');
  console.log(
    'Reordered a path across fields and navigated from a subject outline through its locator to a lesson.',
  );
  console.log('Reordering, undo, prerequisites, saved notes, progress, reload and path navigation passed.');
}

async function directLesson(page: Page, address: string) {
  await page.setViewportSize({ width: 320, height: 720 });
  const idea = 'kinetic-energy--brakes';
  await page.goto(`${address}omnia/?page=learn&idea=${idea}`, { waitUntil: 'domcontentloaded' });
  const child = page.frameLocator('#learn iframe');
  await child.locator('.ke[data-entry=brakes]').waitFor();
  await page.locator('#world-play:enabled').waitFor({ state: 'attached' });
  await page.waitForURL((url) => !!url.hash);
  const world = new URL(page.url()).hash;
  assert.ok(world);
  await child.locator('.om-open:visible,.om-dock:visible').first().click();
  const back = page.locator('#return-page[title="Back within Theory Space"]');
  await back.click();
  await child.locator('.om-locate[open]').waitFor({ state: 'hidden' });
  await child.locator('.ke[data-entry=brakes]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('idea'), idea);
  await page.locator('#open-learn').click();
  const resume = child.locator(`a[href="#${idea}"]:visible`).first();
  await resume.waitFor();
  await page.waitForURL((url) => !url.searchParams.has('idea') && url.hash === world);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#world-play:enabled').waitFor({ state: 'attached' });
  await resume.click();
  await child.locator('.ke[data-entry=brakes]').waitFor();
  await page.waitForURL((url) => url.searchParams.get('idea') === idea);
  await back.click();
  await resume.waitFor();
  await page.waitForURL((url) => !url.searchParams.has('idea'));
  assert.equal(new URL(page.url()).hash, world);
  await page.setViewportSize({ width: 1370, height: 880 });
}

async function panelJourney(page: Page) {
  const child = page.frameLocator('#learn iframe');
  await page.locator('#open-learn').click();
  await child.locator('a[href="#region-physics"]:visible').first().click();
  await child.locator('.kf-experiment[href="#kinetic-energy"]').click();
  const joules = async () => Number(await child.locator('[data-ke-total]').getAttribute('data-joules'));
  const initial = await joules();
  assert.ok(initial > 0);
  await child.locator('[data-ke-double]').click();
  assert.equal(await joules(), initial * 4);
  const note = child.locator('#note-kinetic-energy');
  await note.fill('What happens to the other energy?');
  await child.locator('[data-ke-entry=brakes]').click();
  await page.waitForURL((url) => url.searchParams.get('idea') === 'kinetic-energy--brakes');
  assert.equal(await note.inputValue(), 'What happens to the other energy?');
  await page.locator('#open-views').click();
  await page.waitForURL((url) => !!url.hash);
  const world = new URL(page.url()).hash;
  await page.locator('[data-show=sunlight]').click();
  await page.locator('#lens-ink[data-lens=sunlight]').waitFor();
  await page.locator('[data-show=light-time]').click();
  await page.locator('#lens-ink[data-lens=light-time]').waitFor();
  assert.equal(await page.locator('#study-views [aria-pressed=true]').count(), 1);
  await page.locator('#return-world').click();
  await page.locator('#lens-ink').waitFor({ state: 'hidden' });
  await page.waitForURL((url) => url.hash === world);
  await page.locator('#return-page').click();
  await child.locator('.ke[data-entry=brakes]').waitFor();
  assert.equal(await note.inputValue(), 'What happens to the other energy?');
  console.log(
    'Both kinetic energy examples share a note. Views switch exclusively and return to the reading.',
  );
}

async function live(page: Page, address: string) {
  await page.goto(`${address}omnia/?page=learn`, { waitUntil: 'domcontentloaded' });
  const child = page.frameLocator('#learn iframe');
  await child.locator('#in-view').click();
  await child.locator('#lr-now').waitFor();
  assert.equal(
    await child.locator('#lr-subject').textContent(),
    await page.locator('#home-title').textContent(),
  );
  const date = await page.locator('#home-date').textContent();
  const width = await page.locator('#home-width').textContent();
  assert.equal(await child.locator('#lr-now').textContent(), `${date} · ${width} across`);
  const activity = child.locator('.lr-tools button[data-learn]');
  const target = await activity.getAttribute('data-learn');
  assert.ok(target === 'echo' || target === 'daylight');
  await activity.click();
  await page.locator(`#${target}`).waitFor();
  await page.locator('#return-page').click();
  await child.locator('#lr-now').waitFor();
  await page.locator('#return-page').click();
  await child.locator('.studies').waitFor({ state: 'attached' });
  await page.locator('#new-tab').click();
  const search = child.locator('#q');
  await search.fill('homology');
  await search.press('Enter');
  await child.locator('[data-add=homology][aria-pressed=true]').waitFor();
  console.log(
    'The live universe supplied its subject, date and width. Tile Back and Search found the saved lesson.',
  );
}

const server = await serveSite(resolve(import.meta.dirname, '../..'), resolve(folder));
try {
  const browser = await openOwnChrome(true);
  try {
    const page = await browser.newPage({
      viewport: { width: 1370, height: 880 },
      reducedMotion: 'reduce',
      colorScheme: 'light',
    });
    const faults: string[] = [];
    page.on('pageerror', (error) => faults.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') faults.push(message.text());
    });
    page.setDefaultTimeout(12000);
    await page.goto(`${server.address}tile/index.html`);
    await atlas(page);
    await firstIdeas(page);
    await geometry(page);
    await followPath(page);
    page.setDefaultTimeout(45000);
    await directLesson(page, server.address);
    await live(page, server.address);
    await panelJourney(page);
    assert.deepEqual(faults, []);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
