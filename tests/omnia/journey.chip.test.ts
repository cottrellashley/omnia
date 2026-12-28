import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { PNG } from 'pngjs';
import { type PreviewServer, preview } from 'vite';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { buildSite } from '../../tools/build/site.ts';
import { stageJourney } from '../../tools/build/snapshot.ts';
import { cookWorlds } from '../../tools/build/worlds.ts';
import { PATIENCE_AT_FIRST } from '../published.ts';
import { type TinyWorld, tinyWorld, WORLDS } from '../worlds/worlds.ts';

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 800, height: 600 };
const PATIENCE = 60_000;
const folder = mkdtempSync(join(tmpdir(), 'omnia-journey-'));
let server: PreviewServer;
let browser: PinnedBrowser;

/** Add made-up survey colours and a material library beside each real set of cooked pages. */
function survey(name: TinyWorld) {
  const { parts, things, release, sources } = tinyWorld(name);
  const ground = parts.find((p) => p.kind === 'ground');
  const town = things.find((t) => t.id === ground?.of);
  const body = parts.find((p) => p.kind === 'body' && p.of === town?.parent);
  if (!ground || !town?.place || !('ground' in town.place) || body?.kind !== 'body' || !body.phases[0])
    throw new Error('This world needs a town.');
  const root = join(folder, 'worlds', name);
  const surfaces: Record<string, string> = {};
  for (const style of ground.styles) {
    surfaces[`wall/${style.walls}`] = 'brick';
    surfaces[`roof/${style.roof.look}`] = 'gravel';
  }
  mkdirSync(join(root, 'matter'));
  mkdirSync(join(root, 'images'));
  for (const file of ['brick.json', 'gravel.json'])
    copyFileSync(join(REPOSITORY, 'apps/omnia/matter', file), join(root, 'matter', file));
  const levels = [1e8, 2e3].map((span, i) => {
    const file = `images/level-${i}.png`;
    const tile = new PNG({ width: 32, height: 16 });
    for (let k = 0; k < tile.data.length; k += 4) tile.data.set([i * 100 + 40, 80 + (k % 128), 170, 255], k);
    writeFileSync(join(root, file), PNG.sync.write(tile));
    return { file, span, west: -180, south: -90, east: 180, north: 90, credit: `Survey ${i}` };
  });
  writeFileSync(
    join(root, 'journey.json'),
    JSON.stringify({
      body: body.of,
      name,
      center: town.place.ground,
      radius: body.phases[0].radius,
      calendar: release.calendar,
      first: town.life.start.date,
      present: release.present,
      across: ground.across,
      sources,
      surfaces,
      levels,
    }),
  );
}

beforeAll(async () => {
  await buildSite(REPOSITORY, folder);
  await cookWorlds(
    REPOSITORY,
    folder,
    WORLDS.map((name) => `tests/worlds/${name}`),
  );
  for (const name of WORLDS) {
    survey(name);
    stageJourney(join(folder, 'worlds', name), folder);
  }
  rmSync(join(folder, 'worlds'), { recursive: true });
  server = await preview({
    configFile: false,
    appType: 'mpa',
    publicDir: false,
    build: { outDir: folder },
    preview: { host: '127.0.0.1', port: 0, cors: false },
  });
  const address = server.resolvedUrls?.local[0];
  if (!address) throw new Error('The local release needs a host.');
  browser = await startBrowser(address);
}, PATIENCE_AT_FIRST);
afterAll(async () => {
  await browser?.close();
  await server?.close();
  rmSync(folder, { recursive: true, force: true });
});

async function at(page: Page, width: number, year: number) {
  await page.waitForFunction(
    ([width, year]) => {
      const view = new URLSearchParams(location.hash.slice(1));
      return (
        Number(view.get('width')) === width &&
        Number(view.get('year')) === year &&
        document.querySelector('#state')?.textContent === 'yes'
      );
    },
    [width, year],
    { timeout: PATIENCE },
  );
}

/** A loaded material has to draw detail, even at the centre where no controls could supply it. */
async function colours(page: Page) {
  const { data } = PNG.sync.read(
    await page.screenshot({ clip: { x: 336, y: 236, width: 128, height: 128 } }),
  );
  const seen = new Set<number>();
  for (let i = 0; i < data.length; i += 4) seen.add(data.readUInt32BE(i));
  return seen.size;
}

function checkFaults(faults: readonly string[]) {
  // Pinned Chrome can report the software compositor reading the WebGL canvas.
  const readback =
    /^\[\.WebGL-0x[\da-f]+\]GL Driver Message \(OpenGL, Performance, GL_CLOSE_PATH_NV, High\): GPU stall due to ReadPixels( \(this message will no longer repeat\))?$/i;
  if (faults.some((f) => readback.test(f)))
    console.warn('The software compositor reported a GPU stall due to ReadPixels.');
  expect(faults.filter((f) => !readback.test(f))).toEqual([]);
}

test.for(WORLDS)(
  'the real worker takes world %s from its globe to a dated building and a material',
  { timeout: 2 * PATIENCE },
  async (name) => {
    const { page, faults } = await browser.open(`omnia/?journey=${name}`, WINDOW);
    const { past, pastCount, now, year, width } =
      name === 'one'
        ? { past: 1200, pastCount: 1, now: 8, year: 2027, width: 438 }
        : { past: 850, pastCount: 5, now: 0, year: 1066, width: 350.4 };
    try {
      await page.waitForSelector('#pin', { timeout: PATIENCE });
      await expect.poll(() => page.textContent('#imagery'), { timeout: PATIENCE }).toBe('1 of 2');
      await expect.poll(() => colours(page), { timeout: PATIENCE }).toBeGreaterThan(8);
      expect(await page.textContent('#fetched')).toBe('0');
      await page.fill('#when', String(past));
      await page.press('#when', 'Enter');
      await page.click('[data-stop="2"]');
      await at(page, width, past);
      await expect.poll(() => page.textContent('#eligible'), { timeout: PATIENCE }).toBe(String(pastCount));
      expect(Number(await page.textContent('#drawn'))).toBeGreaterThan(0);
      expect(await page.textContent('#asset')).toContain('0 loaded');
      await expect.poll(() => page.textContent('#credit'), { timeout: PATIENCE }).toBe('Survey 1');
      await page.click('#today');
      await at(page, width, year);
      await expect.poll(() => page.textContent('#eligible'), { timeout: PATIENCE }).toBe(String(now));
      // World two loses its entire town in 1021. Both towns must come back exactly on going back.
      await page.fill('#when', String(past));
      await page.press('#when', 'Enter');
      await at(page, width, past);
      await expect.poll(() => page.textContent('#eligible'), { timeout: PATIENCE }).toBe(String(pastCount));
      await page.click('[data-stop="4"]');
      await at(page, 0.045, past);
      await expect.poll(() => page.textContent('#what'), { timeout: PATIENCE }).toBe('Illustrative material');
      const asset = await page.textContent('#asset');
      expect(asset).toMatch(/^(Fired brick|Roof gravel) · 1 loaded$/);
      await expect.poll(() => colours(page), { timeout: PATIENCE }).toBeGreaterThan(8);
      await page.reload();
      await at(page, 0.045, past);
      await expect.poll(() => page.textContent('#what'), { timeout: PATIENCE }).toBe('Illustrative material');
      expect(await page.textContent('#asset')).toBe(asset);
      expect(await page.isVisible('#failure')).toBe(false);
      checkFaults(faults);
    } catch (error) {
      console.log(page.url(), await page.locator('body').textContent(), faults);
      throw error;
    } finally {
      await page.close();
    }
  },
);

// Inside the town, clear of the header, captions, zoom buttons and calendar.
const town = { x: 200, y: 212, width: 400, height: 176 };
async function picture(page: Page) {
  // Hide just the handle, line and their shadows during capture. The split itself is on the canvas.
  return PNG.sync.read(
    await page.screenshot({ clip: town, style: '.divide { visibility: hidden !important }' }),
  ).data;
}

function visiblyDifferent(a: Buffer, b: Buffer) {
  let different = 0;
  for (let i = 0; i < a.length; i += 4) {
    for (let channel = i; channel < i + 3; channel++) {
      if (Math.abs(a.readUInt8(channel) - b.readUInt8(channel)) > 16) {
        different++;
        break;
      }
    }
  }
  return different / (town.width * town.height);
}

/** Stitch the two independent solo views, including the exact pixels on either side of the cut. */
function joined(left: Buffer, right: Buffer, percent: number) {
  const boundary = (WINDOW.width * percent) / 100 - town.x;
  const expected = Buffer.from(right);
  for (let row = 0; row < town.height; row++) {
    const start = row * town.width * 4;
    left.copy(expected, start, start, start + boundary * 4);
  }
  return expected;
}

test('five styles and a movable split share one dated town and camera', {
  timeout: 2 * PATIENCE,
}, async () => {
  const view = { width: '438', year: '1900', lon: '12.4801', lat: '41.8901' };
  const { page, faults } = await browser.open(`omnia/?journey=one#${new URLSearchParams(view)}`, WINDOW);
  const report = () => page.locator('#report dd, #coordinates, #scale, #what').allTextContents();
  const link = () => Object.fromEntries(new URLSearchParams(new URL(page.url()).hash.slice(1)));
  try {
    await at(page, 438, 1900);
    await expect.poll(() => page.textContent('#imagery'), { timeout: PATIENCE }).toBe('2 of 2');
    await expect.poll(() => page.textContent('#eligible'), { timeout: PATIENCE }).toBe('7');
    expect(Number(await page.textContent('#drawn'))).toBeGreaterThan(0);
    const original = await report();
    const pictures = new Map<string, Buffer>();
    async function solo(title: string, style: string) {
      const button = page.getByRole('button', { name: title, exact: true });
      await button.click();
      await expect.poll(link).toEqual({ ...view, style });
      expect(await button.getAttribute('aria-pressed')).toBe('true');
      expect(await report()).toEqual(original);
      let frame = await picture(page);
      // The survey fades in after the last tile arrives. Wait for consecutive equal pictures.
      await expect
        .poll(
          async () => {
            const previous = frame;
            frame = await picture(page);
            return previous.equals(frame);
          },
          { timeout: PATIENCE },
        )
        .toBe(true);
      for (const [other, prior] of pictures)
        expect(visiblyDifferent(frame, prior), `${title} and ${other}`).toBeGreaterThan(0.1);
      pictures.set(title, frame);
      return frame;
    }
    await solo('Survey', 'survey');
    await solo('Ink & wash', 'ink');
    await solo('Sunbeam', 'sunbeam');
    const left = await solo('Diorama', 'diorama');
    const right = await solo('Nocturne', 'nocturne');
    const compare = page.getByRole('button', { name: 'Compare', exact: true });
    const divider = page.getByRole('slider', { name: 'Comparison divider' });
    async function split(percent: number) {
      await expect.poll(link).toEqual({
        ...view,
        style: 'nocturne',
        against: 'diorama',
        split: (percent / 100).toFixed(3),
      });
      expect(await compare.getAttribute('aria-pressed')).toBe('true');
      expect(await divider.getAttribute('aria-valuenow')).toBe(String(percent));
      const handle = await divider.boundingBox();
      if (!handle) throw new Error('The comparison handle must be visible.');
      expect(Math.abs(handle.x + handle.width / 2 - (WINDOW.width * percent) / 100)).toBeLessThanOrEqual(1);
      const expected = joined(left, right, percent);
      await expect.poll(async () => expected.equals(await picture(page)), { timeout: 5000 }).toBe(true);
      expect(await report()).toEqual(original);
    }
    await compare.click();
    await split(50);
    for (let i = 0; i < 3; i++) await divider.press('ArrowRight');
    await split(65);
    await page.reload();
    await at(page, 438, 1900);
    await split(65);
    await compare.click();
    await expect.poll(link).toEqual({ ...view, style: 'nocturne' });
    expect(await divider.isVisible()).toBe(false);
    await expect.poll(async () => right.equals(await picture(page)), { timeout: PATIENCE }).toBe(true);
    expect(await report()).toEqual(original);
    expect(await page.isVisible('#failure')).toBe(false);
    checkFaults(faults);
  } finally {
    await page.close();
  }
});
