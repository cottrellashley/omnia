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
  console.log('Reordering, undo, prerequisites, saved notes, progress, reload and path navigation passed.');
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
    await firstIdeas(page);
    await geometry(page);
    await followPath(page);
    page.setDefaultTimeout(45000);
    await live(page, server.address);
    assert.deepEqual(faults, []);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
