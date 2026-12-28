import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { journeysIn, judgeJourney, judgeLoss, judgeTrials, whyNoMeasure } from '../../apps/rig/judge.ts';
import { type Numbers, nameOf, readNumbers } from '../../apps/rig/numbers.ts';
import { TRIALS } from '../../apps/rig/trials/trial.ts';
import type { Thread } from '../../engine/act/threads.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { buildSite, commitOf, serveSite } from '../../tools/build/site.ts';

/*
 * The rig as it is published: built, served with the headers of vercel.json, and run to its end in the pinned Chrome.
 * A tiny run draws little and measures nothing.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
/** Whether to open the pages where they are published. The workflow says so. Anywhere else they are built and served here. */
const PUBLISHED = process.env.OMNIA_PUBLISHED === 'yes';
const WINDOW = { width: 640, height: 400 };
const LAPTOP = 'A machine with no chip';
const PLAIN = 'over the plain field';
const THREADS = ['worker', 'page'] as const satisfies readonly Thread[];
/** How long a tiny run may take on a busy machine, in milliseconds. */
const PATIENCE = 60_000;
/** How long the host may take to publish a commit, in milliseconds. */
const PATIENCE_WITH_THE_HOST = 300_000;
/** How long until there are pages and a browser. The workflow waits for the host, and has the browser still to fetch. */
const PATIENCE_AT_FIRST = PUBLISHED ? 2 * PATIENCE_WITH_THE_HOST : PATIENCE;

const started: { close(): Promise<void> | void }[] = [];
let address: string;
let browser: PinnedBrowser;
/** What the pages are built from. It is read once, because somebody may commit something while the tests run. */
let commit: string;
beforeAll(async () => {
  commit = commitOf(REPOSITORY);
  address = PUBLISHED ? await sitePublished() : await serveHere();
  browser = await startBrowser(address);
  started.push(browser);
}, PATIENCE_AT_FIRST);
afterAll(async () => {
  for (const one of started.reverse()) await one.close();
});

async function serveHere(): Promise<string> {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-site-'));
  started.push({ close: () => rmSync(folder, { recursive: true, force: true }) });
  await buildSite(REPOSITORY, folder);
  const site = await serveSite(REPOSITORY, folder);
  started.push(site);
  return site.address;
}

/** The site behind the link that the owner is given, as soon as it gives the pages of this very commit. */
async function sitePublished(): Promise<string> {
  const steps = readFileSync(join(REPOSITORY, 'docs/measurements/README.md'), 'utf8');
  const link = /https?:\/\/\S+?\/rig\//.exec(steps)?.[0] ?? '';
  const until = Date.now() + PATIENCE_WITH_THE_HOST;
  let there = '';
  while (Date.now() < until) {
    const answer = await fetch(link);
    const engine = /name="engine" content="([^"]*)"/.exec(await answer.text())?.[1];
    if (engine === commit) return new URL('/', link).href;
    there = engine ?? `${answer.status} from ${answer.url}`;
    await new Promise((later) => setTimeout(later, 5000));
  }
  throw new Error(
    `${link} should give the engine of commit ${commit}, and gives "${there}". See at the host whether the commit was published.`,
  );
}

interface Ended extends OpenPage {
  readonly text: string;
  readonly numbers: Numbers;
}

/** Stands between a page and its host, and is asked for each file. */
type Line = NonNullable<Parameters<OpenPage['page']['route']>[1]>;
type Request = Parameters<Line>[1];

/**
 * Does what a person does, from opening the page to the file at the end. `first` runs in the page before ours does.
 * `line` stands between the page and its host from the start of the run on.
 */
async function runRig(asked: string, first?: () => void, line?: Line): Promise<Ended> {
  const opened = await browser.open(`rig/?size=tiny${asked}`, WINDOW, first);
  const { page } = opened;
  if (line) await page.route('**/*', line);
  await page.fill('#laptop', LAPTOP);
  await page.click('#start button');
  await page.waitForSelector('#after:not([hidden])', { timeout: PATIENCE });
  const text = await page.inputValue('#numbers');
  const { value, faults = [] } = readNumbers(text);
  if (value) return { ...opened, text, numbers: value };
  throw new Error(`${faults.map(({ line, said }) => `Line ${line}: ${said}`).join('\n')}\n\n${text}`);
}

/** What a trial has read, with the chip driven from one of the threads. */
function read({ trials }: Numbers, trial: (typeof TRIALS)[number], thread: Thread) {
  return trials.find((one) => one.trial === trial && one.thread === thread);
}

describe('a whole run', () => {
  let ended: Ended;
  beforeAll(async () => {
    ended = await runRig('');
  }, PATIENCE);

  test('ends in a file of numbers, with nothing gone wrong on the way', () => {
    const { numbers, faults } = ended;
    expect(numbers).toMatchObject({ laptop: LAPTOP, size: 'tiny', engine: commit });
    expect(numbers.troubles).toEqual([]);
    expect(faults).toEqual([]);
  });

  test.for(THREADS)('has a number for each of the trials, drawn from the %s', (thread) => {
    const { trials } = ended.numbers;
    const own = trials.filter((one) => one.thread === thread);
    expect(own.map(({ trial }) => trial)).toEqual(TRIALS);
    for (const { trial, ms } of own) expect(ms?.most, trial).toBeGreaterThan(0);
  });

  test('plays a journey from each thread, and times each pass of it', () => {
    const journeys = ended.numbers.journeys.filter(({ journey }) => journey === PLAIN);
    expect(journeys.map(({ thread }) => thread)).toEqual(THREADS);
    for (const { pictures, passes, doings, answer, chip, needed } of journeys) {
      expect(pictures).toBeGreaterThan(2);
      expect(Object.keys(passes)).toEqual(['surfaces', 'gas', 'ink and the last picture']);
      expect(Object.keys(doings)).toEqual([
        'answering inputs',
        'finding the view',
        'sending tiles',
        'drawing',
      ]);
      expect(answer?.middle).toBeGreaterThan(0);
      expect(chip?.middle).toBeGreaterThan(Math.max(...Object.values(passes).map(({ middle }) => middle)));
      // Two loads at each of two views along the way, and the ones that still waited then.
      expect(needed?.count).toBeGreaterThanOrEqual(4);
      expect(needed?.middle).toBeGreaterThan(0);
    }
  });

  test('plays each film of the look once, from the worker, and times each pass of it', () => {
    const films = ended.numbers.journeys.filter(({ journey }) => journey !== PLAIN);
    const inked = ['shadow', 'surfaces', 'light', 'ink and paper'];
    expect(films.map(({ thread, journey, passes }) => [thread, journey, Object.keys(passes)])).toEqual([
      ['worker', 'through the town, with its ink at the size of the screen', inked],
      ['worker', 'through the town, drawn small and enlarged', [...inked, 'enlarged']],
      ['worker', 'through the cloud of the Sun', ['ink and paper']],
    ]);
    for (const { pictures, needed, parts, shares, strokes, journey } of films) {
      expect(pictures, journey).toBeGreaterThan(2);
      expect(needed?.count, journey).toBeGreaterThanOrEqual(2);
      expect(parts?.length, journey).toBe(1);
      expect(shares !== undefined, journey).toBe(journey.includes('town'));
      expect(strokes !== undefined, journey).toBe(journey.includes('size of the screen'));
    }
  });

  test('gets its picture back in both threads after the chip was lost', () => {
    const { lost } = ended.numbers;
    expect(lost.map(({ thread }) => thread)).toEqual(THREADS);
    for (const { ms } of lost) expect(ms).toBeLessThan(1000 * limits.time.lostDevice.withinSeconds);
  });

  test('draws on from the worker while the page is held, and not from the page', () => {
    const { numbers } = ended;
    const [worker, page] = THREADS.map((thread) => read(numbers, 'held', thread));
    const held = page?.also?.['ms that the page was held for'] ?? 0;
    expect(held).toBeGreaterThanOrEqual(300);
    // The last picture before the page was held is seen a little after that, and the next one a little after its end.
    expect(page?.ms?.most).toBeGreaterThan(held - 2 * numbers.screen.refresh);
    expect(worker?.ms?.most).toBeLessThan(held / 2);
  });

  test('is kept apart from every other page, so that its clock is a fine one', () => {
    const { isolated, clock } = ended.numbers.browser;
    expect(isolated).toBe(true);
    expect(clock).toBeLessThan(0.05);
  });

  test('can never pass for a measure of a laptop', () => {
    const { numbers } = ended;
    expect(whyNoMeasure(numbers)).toContain(
      'This ran on a software chip, so its numbers say nothing of any laptop.',
    );
    const { journeys } = numbers;
    const said = [...judgeTrials(numbers), judgeLoss(numbers)].map(({ what, from }) => ({ what, from }));
    for (const { what, from } of [...said, ...judgeJourney(numbers, PLAIN)]) {
      expect([from.worker.said, from.page.said], what).toEqual(['does not count', 'does not count']);
    }
    for (const film of journeysIn(numbers).filter((name) => name !== PLAIN)) {
      expect(journeys.filter(({ journey }) => journey === film)).toHaveLength(1);
      for (const { what, from } of judgeJourney(numbers, film))
        expect(from.worker.said, what).toBe('does not count');
    }
  });

  test('says beforehand what is wrong with the laptop, and gives the same file to save and to copy', async () => {
    const { page, text, numbers } = ended;
    expect(await page.textContent('#sights')).toContain('This is a software chip');
    expect(await page.textContent('#reasons')).toContain('This ran on a software chip');
    expect(await page.locator('#trials tr').count()).toBe(TRIALS.length);
    const saved = await page.evaluate(async () => {
      const { href, download } = document.querySelector('#save') as HTMLAnchorElement;
      return { download, text: await (await fetch(href)).text() };
    });
    expect(saved).toEqual({ download: nameOf(numbers), text });
  });
});

test('a step that fails is told in plain words, and stops no other', { timeout: PATIENCE }, async () => {
  const { numbers } = await runRig('&only=filling,held,first,journey,lost', () => {
    // This runs in the page and in its frames, and never in a worker.
    GPU.prototype.requestAdapter = async () => null;
  });
  const { trials, journeys, lost, troubles } = numbers;
  expect(trials.map(({ trial, thread }) => [trial, thread])).toEqual([
    ['filling', 'worker'],
    ['held', 'worker'],
    ['first', 'worker'],
  ]);
  for (const ends of [journeys, lost]) expect(ends.map(({ thread }) => thread)).toEqual(['worker']);
  const why = 'This browser offers WebGPU, and found no graphics chip to run it on.';
  expect(troubles).toEqual([
    `Filling pixels, drawn from the page: ${why}`,
    `Drawing while the page is held, drawn from the page: ${why}`,
    `A first picture from cold, drawn from the page: ${why}`,
    `A journey over a plain field, drawn from the page: ${why}`,
    `Losing the chip, and getting it back, drawn from the page: ${why}`,
  ]);
});

test('a browser that gets other heights out of a page than it holds has no number for that', {
  timeout: PATIENCE,
}, async () => {
  const { numbers } = await runRig('&only=ground', () => {
    // This runs in the page, and not in the worker that draws. One height of each page is a step too tall.
    const { addEventListener } = Worker.prototype;
    Worker.prototype.addEventListener = function (this: Worker, kind: string, heard: EventListener) {
      const changed: EventListener = (event) => {
        const { ground } = (event as MessageEvent).data ?? {};
        if (ground) ground.heights[70] += 1;
        heard(event);
      };
      addEventListener.call(this, kind, changed);
    } as typeof addEventListener;
  });
  expect(read(numbers, 'ground', 'worker')).toHaveProperty('ms');
  expect(read(numbers, 'ground', 'page')).toBeUndefined();
  expect(numbers.troubles).toHaveLength(1);
  expect(numbers.troubles[0]).toMatch(
    /^Unpacking the ground of a picture, drawn from the page: This browser unpacks a page of ground into other heights/,
  );
});

test('a browser with no timer, and none that draws from a worker, still gives what it can', {
  timeout: PATIENCE,
}, async () => {
  const { numbers } = await runRig('&only=filling,sending,journey', () => {
    GPUSupportedFeatures.prototype.has = () => false;
    HTMLCanvasElement.prototype.transferControlToOffscreen = () => {
      throw new Error('This canvas stays in the page.');
    };
  });
  expect(numbers.chip.timer).toBe(false);
  expect(numbers.troubles).toHaveLength(3);
  for (const trouble of numbers.troubles) {
    expect(trouble).toMatch(/, drawn from a worker: This canvas stays in the page\.$/);
  }
  expect(read(numbers, 'filling', 'page')).not.toHaveProperty('ms');
  expect(read(numbers, 'sending', 'page')).toHaveProperty('ms');
  const [filling, , , , sending] = judgeTrials(numbers).map(({ from }) => from.page.said);
  expect([filling, sending]).toEqual(['not offered', 'does not count']);
  expect(numbers.journeys).toMatchObject([{ thread: 'page', passes: {} }]);
  for (const timed of ['chip', 'needed']) expect(numbers.journeys[0]).not.toHaveProperty(timed);
});

test('a journey whose chip cannot be timed at the end keeps what it has told, and says why', {
  timeout: PATIENCE,
}, async () => {
  const { numbers } = await runRig('&only=journey', () => {
    // The page asks for a timer once for the journey itself. After that there is none to be had.
    const { createQuerySet } = GPUDevice.prototype;
    let asked = 0;
    GPUDevice.prototype.createQuerySet = function (of) {
      asked += 1;
      if (asked > 1) throw new Error('The chip has no more timers.');
      return createQuerySet.call(this, of);
    };
  });
  const [worker, page] = numbers.journeys;
  expect(worker).toHaveProperty('needed');
  expect(page).toMatchObject({ thread: 'page', chip: { count: expect.any(Number) } });
  expect(page).not.toHaveProperty('needed');
  expect(numbers.troubles).toEqual([
    'A journey over a plain field, drawn from the page: The chip has no more timers.',
  ]);
});

/** Whether a file is asked for by a page in a frame, and not by the rig itself. */
const isOfFrame = (request: Request) => request.frame().parentFrame() !== null;

test('a slow line makes a first picture no slower, because its time is taken out', {
  timeout: PATIENCE,
}, async () => {
  /** Each file of the page of a first picture comes so much later, in milliseconds. */
  const LATER = 700;
  const { numbers } = await runRig('&only=first', undefined, async (route, request) => {
    if (isOfFrame(request)) await new Promise((later) => setTimeout(later, LATER));
    await route.continue();
  });
  expect(numbers.troubles).toEqual([]);
  for (const thread of THREADS) {
    const { ms, also } = read(numbers, 'first', thread) ?? {};
    const whole = also?.['ms with the time of the line, for 95%'] ?? 0;
    // The page asks for its code, and only then can that ask for more. How long the rest takes is up to the machine.
    expect(whole - (ms?.p95 ?? whole), thread).toBeGreaterThan(2 * LATER);
  }
});

test('a first picture that the chip refuses gives no number', { timeout: PATIENCE }, async () => {
  const { numbers } = await runRig('&only=first', () => {
    // This runs in the page and in its frames, and never in a worker. Without a pipeline the chip refuses the picture.
    GPURenderPassEncoder.prototype.setPipeline = () => {};
  });
  expect(read(numbers, 'first', 'worker')).toHaveProperty('ms');
  expect(read(numbers, 'first', 'page')).toBeUndefined();
  expect(numbers.troubles).toHaveLength(1);
  expect(numbers.troubles[0]).toMatch(
    /^A first picture from cold, drawn from the page: The chip was asked for something wrong\. /,
  );
});

test('a newer version that is published meanwhile costs a run its first pictures, and nothing else', {
  timeout: PATIENCE,
}, async () => {
  // The host has the files of the newer version alone, so the rig has to do without.
  const missed: string[] = [];
  const { numbers } = await runRig('&only=unpacking,first,journey', undefined, async (route, request) => {
    if (!isOfFrame(request)) {
      missed.push(request.url());
      return route.fulfill({ status: 404 });
    }
    const response = await route.fetch();
    const body = (await response.text()).replace(commit, 'the commit of the newer one');
    await route.fulfill({ response, body });
  });
  expect(missed).toEqual([]);
  const why =
    'A newer version of this page was published while this one ran. This part would come from the newer one, so no number is given.';
  expect(numbers.troubles).toEqual([
    `A first picture from cold, drawn from a worker: ${why}`,
    `A first picture from cold, drawn from the page: ${why}`,
  ]);
  for (const thread of THREADS) expect(read(numbers, 'unpacking', thread)).toHaveProperty('ms');
  expect(numbers.journeys.map(({ thread }) => thread)).toEqual(THREADS);
});

describe('the site', () => {
  test('sends its first address on to the rig', async () => {
    const answer = await fetch(address, { redirect: 'manual' });
    expect(answer.status).toBe(307);
    expect(new URL(answer.headers.get('location') ?? '', address).href).toBe(new URL('rig/', address).href);
  });

  test('keeps its pages apart from others, and nobody keeps an old copy of one', async () => {
    const page = await fetch(new URL('rig/', address));
    const code = /src="(\/assets\/[^"]+)"/.exec(await page.text())?.[1] ?? '';
    for (const { headers, status, url } of [page, await fetch(new URL(code, address))]) {
      expect(status, url).toBe(200);
      expect(headers.get('cross-origin-opener-policy'), url).toBe('same-origin');
      expect(headers.get('cross-origin-embedder-policy'), url).toBe('require-corp');
      expect(headers.get('cache-control'), url).toBe('no-store');
    }
  });

  test('draws the look at an address of its own, where the owner judges it', {
    timeout: PATIENCE,
  }, async () => {
    const { page, faults } = await browser.open('look/?size=tiny&show=cloud', WINDOW);
    await page.waitForSelector('body[data-shown]', { state: 'attached', timeout: PATIENCE });
    expect(await page.textContent('#said')).toBe('');
    expect(faults).toEqual([]);
  });
});
