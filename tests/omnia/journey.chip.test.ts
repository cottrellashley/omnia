import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { PNG } from 'pngjs';
import { type PreviewServer, preview } from 'vite';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { cook } from '../../cook/command/cook.ts';
import type { CookRecord } from '../../cook/work/record.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { buildSite } from '../../tools/build/site.ts';
import { stageJourney } from '../../tools/build/snapshot.ts';
import { PATIENCE_AT_FIRST } from '../published.ts';
import { type TinyWorld, tinyWorld, WORLDS } from '../worlds/worlds.ts';

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 800, height: 600 };
const PATIENCE = 60_000;
const folder = mkdtempSync(join(tmpdir(), 'omnia-journey-'));
let server: PreviewServer;
let browser: PinnedBrowser;
let aerialPages: Set<string>;

/** A growing town, rows of roofs and a bridge over a strip of water, all made up. */
function aerial(root: string) {
  const { makings } = JSON.parse(readFileSync(join(root, 'record.json'), 'utf8')) as CookRecord;
  const pages = [...new Set(makings.filter((m) => m.sort === 'stays').flatMap((m) => m.pages))];
  if (!pages.length) throw new Error('World one needs building pages for the aerial view.');
  aerialPages = new Set(pages);
  const first = 1650,
    last = 2026,
    offset = 1800;
  const side = 256;
  function image(name: string, colour: (x: number, y: number) => [number, number, number]) {
    const tile = new PNG({ width: side, height: side });
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) tile.data.set([...colour(x, y), 255], 4 * (x + y * side));
    }
    writeFileSync(
      join(root, 'images', `${name}.png`),
      PNG.sync.write(tile, { colorType: name === 'spans' ? 0 : 2 }),
    );
  }
  image('growth', (x, y) => {
    const built = 1750 + Math.floor(Math.hypot(x - 128, y - 128));
    return [1 + Math.round((254 * (built - first)) / (last - first)), 220, 155];
  });
  image('roofs', (x, y) => {
    const built = 1810 + ((x + y) % 170);
    return x % 8 < 6 && y % 8 < 5 ? [built >> 8, built & 255, 140 + (x % 90)] : [0, 0, 0];
  });
  const grey = (n: number): [number, number, number] => [n, n, n];
  image('land', () => grey(255));
  image('harbour', (x) => grey(Math.abs(x - 116) < 5 ? 0 : 255));
  image(
    'rivers',
    (x) => [5, 10, 7].map((half) => (Math.abs(x - 116) < half ? 0 : 255)) as [number, number, number],
  );
  const harbour = {
    ports: [
      { from: [-1180, -300], to: [-1180, 300], out: [1, 0], since: 1860, until: 2040, length: 150, count: 4 },
    ],
    routes: [
      {
        line: [
          [-850, -1400],
          [-850, 1400],
        ],
        since: 1820,
        density: 3,
      },
    ],
  };
  image('avenues', (x, y) => grey(x % 16 === 0 || y % 16 === 0 ? 255 : 0));
  image('spans', (x, y) => {
    const code = Math.abs(y - 128) < 2 && Math.abs(x - 116) < 8 ? 1910 - offset : 0;
    return [code, code, code];
  });
  const region = { span: 46000, credit: 'Made-up town history' };
  return {
    land: region,
    avenues: region,
    aerial: { ...region, pages, roofSpan: 10000, riverSpan: 18000, harbour, offset, first, last },
  };
}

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
  const levels = [1e8, name === 'one' ? 46000 : 2e3].map((span, i) => {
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
      ...(name === 'one' && aerial(root)),
    }),
  );
}

beforeAll(async () => {
  await buildSite(REPOSITORY, folder);
  for (const name of WORLDS) {
    // cookWorlds removes the record. The local journey needs it to build its page index.
    const said: string[] = [];
    const made = await cook([join(REPOSITORY, 'tests/worlds', name)], join(folder, 'worlds'), (line) =>
      said.push(line),
    );
    if (!made) throw new Error(said.join('\n'));
    survey(name);
    stageJourney(join(folder, 'worlds', name), folder);
  }
  rmSync(join(folder, 'worlds'), { recursive: true });
  server = await preview({
    configFile: false,
    appType: 'mpa',
    publicDir: false,
    build: { outDir: folder },
    // Vite's port 0 probe can abandon startup when several test servers start together.
    preview: { host: '127.0.0.1', strictPort: false, cors: false },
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
        ? { past: 1200, pastCount: 1, now: 10, year: 2027, width: 438 }
        : { past: 850, pastCount: 6, now: 0, year: 1066, width: 350.4 };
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
      await expect
        .poll(async () => Number(await page.textContent('#meshes')), { timeout: 15000 })
        .toBeGreaterThan(0);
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

test('a chosen temple keeps its place through the aerial view, a later town and a material', {
  timeout: 2 * PATIENCE,
}, async () => {
  const { page, faults } = await browser.open('omnia/?journey=one#width=28&year=1200', WINDOW);
  const delivery = Promise.withResolvers<void>();
  const selected = () => new URLSearchParams(new URL(page.url()).hash.slice(1)).get('building');
  const year = async (n: number) => {
    await page.fill('#when', String(n));
    await page.press('#when', 'Enter');
  };
  try {
    await at(page, 28, 1200);
    await expect.poll(() => page.textContent('#eligible'), { timeout: PATIENCE }).toBe('1');
    await expect.poll(() => page.textContent('#what'), { timeout: PATIENCE }).toMatch(/^(Roof|Façade)/);
    // The only roof in this year is at the centre. Click to choose it explicitly.
    await page.mouse.click(WINDOW.width / 2, WINDOW.height / 2);
    await expect.poll(selected, { timeout: PATIENCE }).toMatch(/^stay\|/);
    const key = selected();
    const point = await page.textContent('#coordinates');
    await page.click('[data-stop="5"]');
    await at(page, 5600, 1200);
    expect(await page.textContent('#held')).toBe('0');
    expect(selected()).toBe(key);
    await year(1700);
    await at(page, 5600, 1700);
    // Hold just the building pages. The link must not report a historical
    // absence before a row supporting it reaches the picture.
    let waiting = false;
    await page.route('**/pages/*', async (route) => {
      const name = new URL(route.request().url()).pathname.split('/').at(-1);
      if (name && aerialPages.has(name)) {
        waiting = true;
        await delivery.promise;
      }
      await route.continue();
    });
    await page.reload();
    await expect.poll(() => waiting, { timeout: PATIENCE }).toBe(true);
    expect(await page.isVisible('#explain')).toBe(false);
    await page.click('[data-stop="3"]');
    await expect.poll(() => page.textContent('#scale'), { timeout: PATIENCE }).toBe('28 m');
    expect(await page.textContent('#explain')).toBe('Loading building records…');
    expect(await page.textContent('#asset')).toBe('Outside range · 0 loaded');
    expect(selected()).toBe(key);
    delivery.resolve();
    await at(page, 28, 1700);
    await expect.poll(() => page.textContent('#eligible'), { timeout: PATIENCE }).toBe('7');
    await expect
      .poll(() => page.textContent('#explain'), { timeout: PATIENCE })
      .toBe('Selected building unavailable in 1700');
    expect(await page.textContent('#asset')).toBe('Outside range · 0 loaded');
    expect(await page.textContent('#coordinates')).toBe(point);
    expect(selected()).toBe(key);
    await year(1200);
    await at(page, 28, 1200);
    await expect.poll(() => page.textContent('#what'), { timeout: PATIENCE }).toMatch(/^(Roof|Façade)/);
    const surface = await page.textContent('#what');
    await page.click('[data-stop="4"]');
    await at(page, 0.045, 1200);
    await expect.poll(() => page.textContent('#what'), { timeout: PATIENCE }).toBe('Illustrative material');
    await page.click('[data-stop="3"]');
    await at(page, 28, 1200);
    expect(await page.textContent('#what')).toBe(surface);
    expect(await page.textContent('#coordinates')).toBe(point);
    expect(selected()).toBe(key);
    // Changing width keeps the choice. Dragging the map aims somewhere new.
    await page.click('[data-stop="2"]');
    await at(page, 438, 1200);
    expect(selected()).toBe(key);
    await page.mouse.move(400, 300);
    await page.mouse.down();
    await page.mouse.move(430, 300);
    await page.mouse.up();
    await expect.poll(selected, { timeout: PATIENCE }).toBeNull();
    checkFaults(faults);
  } finally {
    delivery.resolve();
    await page.close();
  }
});

// The town with Settings closed, clear of the header, zoom buttons and calendar.
const town = { x: 200, y: 212, width: 400, height: 176 };
async function picture(page: Page) {
  return PNG.sync.read(await page.screenshot({ clip: town })).data;
}

/** The survey fades in after the last tile arrives. Wait for consecutive equal pictures. */
async function settledPicture(page: Page) {
  let frame = await picture(page);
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
  return frame;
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

test.for([34000, 5600])(
  'the aerial record at %i metres returns to the same year without building meshes',
  {
    timeout: PATIENCE,
  },
  async (width) => {
    const { page, faults } = await browser.open(
      `omnia/?journey=one#width=${width}&year=1700&style=sunbeam`,
      WINDOW,
    );
    async function check(year: number, count: number) {
      await at(page, width, year);
      await expect.poll(() => page.textContent('#era'), { timeout: 15000 }).toBe('Ready');
      await expect
        .poll(() => page.textContent('#plans'), { timeout: 15000 })
        .toBe(`${aerialPages.size} of ${aerialPages.size} pages · ${count} footprints`);
      expect(await page.textContent('#meshes')).toBe('0');
      expect(await page.textContent('#traffic')).toBe(
        year === 1700 ? '0 piers · 0 boats' : '4 piers · 3 boats',
      );
      expect(await page.textContent('#asset')).toMatch(/ · 0 loaded$/);
    }
    async function select(year: number, count: number) {
      await page.fill('#when', String(year));
      await page.press('#when', 'Enter');
      await check(year, count);
    }
    try {
      // A chapel, four houses and a needle of two parts stand in 1700. A house is replaced and three towers stand in 2025.
      await check(1700, 7);
      const early = await settledPicture(page);
      await select(2025, 10);
      const late = await settledPicture(page);
      expect(visiblyDifferent(early, late)).toBeGreaterThan(0.05);
      await select(1700, 7);
      await expect.poll(async () => early.equals(await picture(page)), { timeout: 15000 }).toBe(true);
      expect(await page.isVisible('#failure')).toBe(false);
      checkFaults(faults);
    } finally {
      await page.close();
    }
  },
);

test('Settings changes and remembers the theme while keeping the dated town and camera', {
  timeout: 2 * PATIENCE,
}, async () => {
  const view = { width: '438', year: '1900', lon: '12.4801', lat: '41.8901' };
  const { page, faults } = await browser.open(`omnia/?journey=one#${new URLSearchParams(view)}`, WINDOW);
  const report = () => page.locator('#report dd, #coordinates, #scale, #what').allTextContents();
  const link = () => Object.fromEntries(new URLSearchParams(new URL(page.url()).hash.slice(1)));
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const settings = button('Settings');
  try {
    await at(page, 438, 1900);
    await expect.poll(() => page.textContent('#imagery'), { timeout: PATIENCE }).toBe('2 of 2');
    await expect.poll(() => page.textContent('#eligible'), { timeout: PATIENCE }).toBe('9');
    await expect.poll(() => page.textContent('#era'), { timeout: 15000 }).toBe('Ready');
    expect(Number(await page.textContent('#drawn'))).toBeGreaterThan(0);
    const original = await report();
    const pictures = new Map<string, Buffer>();
    async function theme(title: string, style: string, useEscape = false) {
      expect(await settings.getAttribute('aria-expanded')).toBe('false');
      expect(await button(title).isVisible()).toBe(false);
      await settings.click();
      await button(title).click();
      await expect.poll(link, { timeout: PATIENCE }).toEqual({ ...view, style });
      expect(await settings.getAttribute('aria-expanded')).toBe('true');
      expect(await button(title).getAttribute('aria-pressed')).toBe('true');
      expect(await button('Compare').count()).toBe(0);
      if (useEscape) await page.keyboard.press('Escape');
      else await settings.click();
      expect(await settings.getAttribute('aria-expanded')).toBe('false');
      expect(await button(title).isVisible()).toBe(false);
      expect(await report()).toEqual(original);
      const frame = await settledPicture(page);
      for (const [other, prior] of pictures)
        expect(visiblyDifferent(frame, prior), `${title} and ${other}`).toBeGreaterThan(0.1);
      expect(link()).toEqual({ ...view, style });
      pictures.set(title, frame);
      return frame;
    }
    await theme('Survey', 'survey');
    const ink = await theme('Ink & wash', 'ink', true);
    await theme('Sunbeam', 'sunbeam');
    await theme('Diorama', 'diorama');
    const night = await theme('Nocturne', 'nocturne');
    async function revisit(path: string, title: string, style: string, expected: Buffer) {
      await page.goto(new URL(path, page.url()).href);
      await at(page, 438, 1900);
      await expect.poll(link, { timeout: PATIENCE }).toEqual({ ...view, style });
      await expect.poll(() => page.textContent('#era'), { timeout: 15000 }).toBe('Ready');
      await expect.poll(async () => expected.equals(await picture(page)), { timeout: PATIENCE }).toBe(true);
      expect(await report()).toEqual(original);
      await settings.click();
      expect(await button(title).getAttribute('aria-pressed')).toBe('true');
      expect(await button('Compare').count()).toBe(0);
      expect(await page.isVisible('#failure')).toBe(false);
    }
    // Alternate explicit and implicit index paths to start fresh documents on the same origin.
    const address = `?journey=one#${new URLSearchParams(view)}`;
    await revisit(`index.html${address}`, 'Nocturne', 'nocturne', night);
    await revisit(`./${address}&style=ink&against=survey&split=0.650`, 'Ink & wash', 'ink', ink);
    checkFaults(faults);
  } finally {
    await page.close();
  }
});
