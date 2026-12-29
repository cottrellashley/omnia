import { afterEach, describe, expect, test, vi } from 'vitest';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import { type Faults, withFaults } from '../../engine/load/fetcher/faults.ts';
import { makeFetcher } from '../../engine/load/fetcher/fetcher.ts';
import { Kept } from '../../engine/load/fetcher/kept.ts';
import { filesUnder, type How, PageFailed, type Source } from '../../engine/load/fetcher/source.ts';
import type { Errand, Told } from '../../engine/load/fetching.ts';
import { contentPage, directoryPage, form, type MadeUp, type MadeUpPage } from './made-up-pages.ts';

const COAST: PageAddress = { release: 'pretend', holds: 'names', piece: 3 };
const content = await contentPage('a coast');
const other = await contentPage('another coast, which came before');
const directory = await directoryPage(COAST, 'the coast lies in a page');

/** A host that holds some pages, and remembers what it was asked. */
function hostOf(pages: readonly MadeUpPage[]) {
  const asked: { name: PageName; how: How }[] = [];
  const held = new Map(pages.map(({ name, bytes }) => [name, bytes]));
  const source: Source = {
    async get(name, how) {
      asked.push({ name, how });
      const bytes = held.get(name);
      if (!bytes) throw new PageFailed('not there', `There is no ${name}.`);
      return { bytes, here: 1_000, cameOverLine: true };
    },
  };
  return { source, asked, held };
}

/** A fetcher over a host, with all that it has told so far. */
function fetching(source: Source, keeps = 1_000) {
  const told: Told<MadeUp>[] = [];
  const fetcher = makeFetcher({ source, form, kept: new Kept(keeps), tell: (one) => told.push(one) });
  let errands = 0;
  const send = (get: Errand['get'], from: Errand['from'] = 'anywhere') => {
    errands += 1;
    fetcher.send({ errand: errands, get, from });
    return errands;
  };
  return {
    told,
    fetcher,
    send,
    /** Sends an errand, and waits for all that is told of it. */
    async run(get: Errand['get'], from?: Errand['from']): Promise<Told<MadeUp>[]> {
      const errand = send(get, from);
      const own = () => told.filter((one) => one.errand === errand);
      await vi.waitFor(() => expect(own().some((one) => !('here' in one))).toBe(true));
      return own();
    },
  };
}

const words = (told: readonly Told<MadeUp>[]) =>
  told.flatMap((one) => ('unpacked' in one ? one.unpacked.words : []));
const failures = (told: readonly Told<MadeUp>[]) =>
  told.flatMap((one) => ('failed' in one ? one.failed : []));

test('it tells that a page is here, and then what is in it', async () => {
  const { run } = fetching(hostOf([content]).source);
  const [here, unpacked, ...more] = await run({ page: content.name });
  expect(here).toEqual({ errand: 1, here: 1_000, cameOverLine: true });
  expect(unpacked).toMatchObject({ errand: 1, bytes: 7, unpacked: { words: 'a coast' } });
  expect(more).toEqual([]);
});

test('a page of the directory is found by its address alone', async () => {
  const { source, asked } = hostOf([directory]);
  const { run } = fetching(source);
  expect(words(await run({ address: COAST }))).toEqual(['the coast lies in a page']);
  expect(asked.map(({ name }) => name)).toEqual([directory.name]);
});

test('a page that it has kept comes without the line, unless it has to come from the host', async () => {
  const { source, asked } = hostOf([content, directory]);
  const { run } = fetching(source);
  for (const get of [{ page: content.name }, { address: COAST }]) {
    await run(get);
    const again = await run(get);
    expect(again[0]).toMatchObject({ cameOverLine: false });
    expect(words(again)).toHaveLength(1);
  }
  expect(asked).toHaveLength(2);
  await run({ page: content.name }, 'host');
  expect(asked.map(({ how }) => how.isAnew)).toEqual([false, false, true]);
});

test('what is only to come if it is kept never asks the host', async () => {
  const { source, asked } = hostOf([content, other]);
  const { run } = fetching(source);
  await run({ page: content.name });
  expect(words(await run({ page: content.name }, 'kept'))).toEqual(['a coast']);
  expect(failures(await run({ page: other.name }, 'kept'))).toEqual(['not kept']);
  expect(asked).toHaveLength(1);
});

describe('each fault is told of as what it is, and nothing wrong is kept', () => {
  const pages = [
    { sort: 'content', get: { page: content.name } },
    { sort: 'the directory', get: { address: COAST } },
  ];
  const faults: { name: string; fault: Faults; failure: string }[] = [
    { name: 'a changed answer', fault: { answers: 'changed' }, failure: 'wrong' },
    { name: 'an answer that is cut short', fault: { answers: 'cut short' }, failure: 'wrong' },
    { name: 'an answer that is out of date', fault: { answers: 'out of date' }, failure: 'wrong' },
    { name: 'a cut line', fault: { line: 'cut' }, failure: 'no answer' },
    {
      name: 'a page that never comes',
      fault: { missing: [content.name, directory.name] },
      failure: 'not there',
    },
  ];
  test.for(faults.flatMap((fault) => pages.map((page) => ({ ...fault, ...page }))))(
    '$name, for a page of $sort',
    async ({ fault, failure, get }) => {
      const source = withFaults(hostOf([content, directory, other]).source);
      const { run } = fetching(source);
      await run({ page: other.name });
      source.set(fault);
      const told = await run(get);
      expect(failures(told)).toEqual([failure]);
      expect(words(told)).toEqual([]);
      source.set({});
      const [here] = await run(get);
      expect(here).toMatchObject({ cameOverLine: true });
    },
  );

  test('a page of the directory from another release is wrong, however sound it is', async () => {
    const stale = await directoryPage({ ...COAST, release: 'an old one' }, 'the coast lay elsewhere');
    const { run } = fetching(hostOf([{ name: directory.name, bytes: stale.bytes }]).source);
    expect(failures(await run({ address: COAST }))).toEqual(['wrong']);
  });

  test('a fault can strike one answer in three', async () => {
    const many = await Promise.all(Array.from({ length: 9 }, (_, at) => contentPage(`page ${at}`)));
    const source = withFaults(hostOf(many).source);
    source.set({ answers: 'changed', oneIn: 3 });
    const { run } = fetching(source);
    const told: Told<MadeUp>[] = [];
    for (const { name } of many) told.push(...(await run({ page: name })));
    expect(failures(told)).toEqual(['wrong', 'wrong', 'wrong']);
    expect(words(told)).toHaveLength(6);
  });

  test('a silent line brings everything once it speaks again, and a late one brings it late', async () => {
    const source = withFaults(hostOf([content]).source);
    source.set({ line: 'silent' });
    const { told, send } = fetching(source);
    send({ page: content.name });
    await new Promise((go) => setTimeout(go, 30));
    expect(told).toEqual([]);
    const from = performance.now();
    source.set({ lateMs: 50 });
    await vi.waitFor(() => expect(words(told)).toEqual(['a coast']));
    expect(performance.now() - from).toBeGreaterThan(45);
  });
});

test('of an errand that is called back nothing is told, and its request is given up', async () => {
  const { source, asked } = hostOf([content, other]);
  const slow = withFaults(source);
  slow.set({ lateMs: 20 });
  const { told, fetcher, send, run } = fetching(slow);
  const errand = send({ page: content.name });
  await vi.waitFor(() => expect(asked).toHaveLength(1));
  fetcher.callBack(errand);
  expect(asked[0]?.how.signal.aborted).toBe(true);
  await run({ page: other.name });
  expect(told.filter((one) => one.errand === errand)).toEqual([]);
});

describe('files under one address', () => {
  afterEach(() => vi.unstubAllGlobals());

  test.for([
    [404, 'not there'],
    [410, 'not there'],
    [500, 'no answer'],
    [503, 'no answer'],
    [429, 'no answer'],
  ] as const)('an answer of %i counts as "%s"', async ([status, failure]) => {
    vi.stubGlobal('fetch', async () => new Response('', { status }));
    const { run } = fetching(filesUnder('https://pages.test/release/'));
    expect(failures(await run({ page: content.name }))).toEqual([failure]);
  });

  test('they are asked for by name, and only a wrong copy passes over what the browser has', async () => {
    const asked: unknown[] = [];
    vi.stubGlobal('fetch', async (address: string, { cache }: RequestInit) => {
      asked.push([address, cache]);
      return new Response(content.bytes);
    });
    const { run } = fetching(filesUnder('https://pages.test/release/'));
    await run({ page: content.name });
    await run({ page: content.name }, 'host');
    const address = `https://pages.test/release/${content.name}`;
    expect(asked).toEqual([
      [address, 'force-cache'],
      [address, 'reload'],
    ]);
  });

  test('that a page is missing counts only from the host itself, however long a browser keeps the word', async () => {
    let status = 404;
    const kept = new Map<string, Response>();
    let cameOverLine = 0;
    vi.stubGlobal('fetch', async (address: string, { cache }: RequestInit) => {
      const had = cache === 'reload' ? undefined : kept.get(address);
      if (had) return had.clone();
      cameOverLine += 1;
      const answer = new Response(status === 200 ? content.bytes : 'nothing here', { status });
      kept.set(address, answer.clone());
      return answer;
    });
    const { run } = fetching(filesUnder('https://pages.test/release/'));
    expect(failures(await run({ page: content.name }))).toEqual(['not there']);
    // A host that is only busy is not believed for good either.
    status = 503;
    expect(failures(await run({ page: content.name }))).toEqual(['no answer']);
    status = 200;
    expect(words(await run({ page: content.name }))).toEqual(['a coast']);
    // What the host has said by now, the browser keeps in place of the old word.
    cameOverLine = 0;
    const later = fetching(filesUnder('https://pages.test/release/'));
    expect(words(await later.run({ page: content.name }))).toEqual(['a coast']);
    expect(cameOverLine).toBe(0);
  });

  test('a browser that has been here before never takes the directory of an older world for this one', async () => {
    const now = await directoryPage(COAST, 'the coast lies in another page');
    expect(now.name).toBe(directory.name);
    // A browser that keeps every answer for good, as the host allows it to.
    let host = new Map([directory, content].map(({ name, bytes }) => [name, bytes]));
    const kept = new Map<string, Uint8Array<ArrayBuffer>>();
    let cameOverLine: string[] = [];
    vi.stubGlobal('fetch', async (address: string) => {
      const name = new URL(address).pathname.split('/').at(-1) as PageName;
      const bytes = kept.get(address) ?? (host.get(name) as Uint8Array<ArrayBuffer>);
      if (!kept.has(address)) cameOverLine.push(name);
      kept.set(address, bytes);
      return new Response(bytes);
    });
    const visit = async (revision: string) => {
      cameOverLine = [];
      const { run } = fetching(filesUnder(`https://pages.test/release/pages/?revision=${revision}`));
      const told = [...(await run({ address: COAST })), ...(await run({ page: content.name }))];
      return { seen: words(told), cameOverLine };
    };
    const [before, coast] = [['the coast lies in a page', 'a coast'], content.name];
    expect(await visit('first')).toEqual({ seen: before, cameOverLine: [directory.name, coast] });
    expect(await visit('first')).toEqual({ seen: before, cameOverLine: [] });
    host = new Map([now, content].map(({ name, bytes }) => [name, bytes]));
    // Of the world that was cooked anew it asks for the directory, and what has stayed the same it still has.
    const seen = ['the coast lies in another page', 'a coast'];
    expect(await visit('second')).toEqual({ seen, cameOverLine: [directory.name] });
  });

  test('without a line there is no answer, and the words say from where', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    const { run } = fetching(filesUnder('https://pages.test/release/'));
    const [told] = await run({ page: content.name });
    expect(told).toMatchObject({ failed: 'no answer', why: expect.stringContaining('https://pages.test/') });
  });
});

describe('what is kept', () => {
  const page = (bytes: number) => new Uint8Array(bytes);

  test('the page that was wanted longest ago goes first', () => {
    const kept = new Kept(100);
    for (const name of ['a', 'b', 'c']) kept.keep(name, page(30));
    kept.get('a');
    kept.keep('d', page(30));
    expect(['a', 'b', 'c', 'd'].filter((name) => kept.get(name))).toEqual(['a', 'c', 'd']);
    expect(kept.bytes).toBe(90);
  });

  test('it never holds more than it may, and a page that is too large drops no other', () => {
    const kept = new Kept(100);
    kept.keep('a', page(60));
    kept.keep('large', page(101));
    expect(kept.get('a')).toBeDefined();
    kept.keep('a', page(80));
    expect(kept.bytes).toBe(80);
    kept.keep('b', page(40));
    expect([kept.get('a'), kept.bytes]).toEqual([undefined, 40]);
  });
});
