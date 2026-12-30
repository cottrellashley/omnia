import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { STILL } from '../../contract/time/pace.ts';
import { type Engine, openEngine, type Wanted } from '../../engine/act/engine.ts';
import type { Notice, Shown } from '../../engine/act/notices.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type MadeUpPage, madeUpPage, settled } from './made-up-page.ts';

/*
 * The page's side of the engine, with a browser and an engine that are made up. What a real worker, a real breakdown and
 * a page that is really held do to it is tested in `engine.chip.test.ts`.
 */

const { release } = tinyWorld('one');
const VIEW = release.firstView;

const engines: Engine[] = [];
beforeEach(() => {
  // The messages between the threads take their own time. Only the waits are made up.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});
afterEach(() => {
  for (const engine of engines.splice(0)) engine.end();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(page: MadeUpPage, wanted: Partial<Wanted> = {}): Engine {
  const engine = openEngine(page.place, { release: '../worlds/one/root', ...wanted });
  engines.push(engine);
  return engine;
}

/** Listens, and writes down all that it hears. */
function listen(engine: Engine): Notice[] {
  const heard: Notice[] = [];
  engine.listen((notice) => heard.push(notice));
  return heard;
}

function shown(
  picture: number,
  { done = [], width = 1000 }: { done?: number[]; width?: number } = {},
): Shown {
  return {
    picture,
    view: { ...VIEW, width },
    quality: { across: 800, down: 600, pictures: 60 },
    chosen: { state: 'there', about: VIEW.chosen },
    pace: STILL,
    settled: 'yes',
    names: [],
    around: [],
    done,
  };
}

function sixtyAfter(picture: number): Shown[] {
  return Array.from({ length: 60 }, (_, at) => shown(picture + at + 1));
}

/** The numbers of the pictures in what was heard. */
function pictures(heard: readonly Notice[]): number[] {
  return heard.flatMap((notice) => ('view' in notice ? notice.picture : []));
}

describe('the workers that fetch pages', () => {
  test('are three, and go on when an engine that lost its chip gives way to another', async () => {
    const page = madeUpPage();
    const engine = open(page);
    await settled();
    expect(page.fetchers.map(({ engines }) => engines)).toEqual([1, 1, 1]);
    page.workers[0]?.tells({ chip: 'lost', why: 'The driver broke down.' });
    await settled();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(page.workers.map(({ ports }) => ports)).toEqual([3, 3]);
    expect(page.fetchers.map(({ engines, isEnded }) => [engines, isEnded])).toEqual([
      [2, false],
      [2, false],
      [2, false],
    ]);
    engine.end();
    expect(page.fetchers.every(({ isEnded }) => isEnded)).toBe(true);
  });

  test('are told of when one breaks, or cannot be loaded', async () => {
    const page = madeUpPage();
    const heard = listen(open(page));
    page.fetchers[1]?.breaks('It ran out of memory.');
    page.fetchers[2]?.breaks();
    await settled();
    expect(heard).toEqual([
      { broken: 'The engine broke while it fetched a page. It ran out of memory.' },
      { broken: 'The engine could not be loaded. Load the page again.' },
    ]);
  });
});

test('a survey from the host stays with the release through a lost chip', async () => {
  const page = madeUpPage();
  const terrain = { thing: VIEW.chosen, base: 'https://maps.example/heights/' };
  open(page, { terrain });
  await settled();
  expect(page.workers[0]?.opening?.terrain).toEqual(terrain);
  page.workers[0]?.tells({ chip: 'lost', why: 'The driver broke down.' });
  await settled();
  await vi.advanceTimersByTimeAsync(5_000);
  await settled();
  expect(page.workers[1]?.opening?.terrain).toEqual(terrain);
});

describe('the theme', () => {
  test('is the first of all where none is named, and another one is told to the engine that runs', async () => {
    const page = madeUpPage();
    const engine = open(page);
    await settled();
    engine.paint('diorama');
    await settled();
    expect(page.workers[0]?.told.slice(1)).toEqual([{ theme: 'diorama' }]);
    expect(page.workers[0]?.opening?.theme).toBe('ink');
  });

  test('is the one that was wanted last when an engine that lost its chip gives way to another', async () => {
    const page = madeUpPage();
    const engine = open(page, { theme: 'sunbeam' });
    await settled();
    expect(page.workers[0]?.opening?.theme).toBe('sunbeam');
    engine.paint('nocturne');
    page.workers[0]?.tells({ chip: 'lost', why: 'The driver broke down.' });
    await settled();
    // No worker runs now, and what is said meanwhile counts all the same.
    engine.paint('survey');
    await vi.advanceTimersByTimeAsync(5_000);
    await settled();
    expect(page.workers[1]?.opening?.theme).toBe('survey');
  });
});

describe('the place', () => {
  test('is filled by a canvas in the pixels of the screen, and the engine is told first what is wanted', async () => {
    const page = madeUpPage();
    open(page);
    await settled();
    expect(page.workers).toHaveLength(1);
    const [worker] = page.workers;
    expect(page.children).toEqual([worker?.canvas]);
    expect(worker?.canvas).toMatchObject({
      width: 800,
      height: 600,
      style: { display: 'block', width: '100%', height: '100%' },
    });
    expect(worker?.told).toEqual([
      {
        opening: {
          release: 'https://omnia.test/worlds/one/root',
          size: { across: 800, down: 600 },
          first: [],
          picture: 0,
          theme: 'ink',
        },
      },
    ]);
  });

  test('lies under whatever else the page puts there', () => {
    const page = madeUpPage();
    page.children.push('the names on the picture');
    open(page);
    expect(page.children).toEqual([page.workers[0]?.canvas, 'the names on the picture']);
  });

  test.for([
    { browser: 'a browser that tells the pixels of the screen', isSafari: false },
    { browser: 'Safari, which does not', isSafari: true },
  ])('says each new size once, and none while it is hidden, in $browser', async ({ isSafari }) => {
    const page = madeUpPage({ isSafari });
    open(page);
    page.resize(400, 300);
    page.resize(500, 250);
    page.resize(500, 250);
    page.resize(0, 0);
    page.resize(500, 0);
    page.resize(500, 250);
    page.resize(300.2, 200.4);
    await settled();
    expect(page.workers[0]?.told.slice(1)).toEqual([
      { size: { across: 1000, down: 500 } },
      { size: { across: 600, down: 401 } },
    ]);
  });

  test('that is hidden at first opens the engine all the same, and says its size once it is seen', async () => {
    const page = madeUpPage({ size: [0, 0] });
    open(page);
    page.resize(0, 0);
    page.resize(400, 300);
    await settled();
    expect(page.workers[0]?.opening?.size).toEqual({ across: 1, down: 1 });
    expect(page.workers[0]?.told.slice(1)).toEqual([{ size: { across: 800, down: 600 } }]);
  });
});

describe('an action', () => {
  test('is counted and sent as it is', async () => {
    const page = madeUpPage();
    const engine = open(page);
    engine.act({ zoom: 0.5 });
    engine.act({ choose: 'block:one/home' });
    await settled();
    expect(page.workers[0]?.told.slice(1)).toEqual([
      { action: { zoom: 0.5 }, number: 1 },
      { action: { choose: 'block:one/home' }, number: 2 },
    ]);
  });

  test('that is not sound is never sent, and is answered in words', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard = listen(engine);
    engine.act({ zoom: Number.NaN });
    engine.act({ zoom: 2 });
    await settled();
    expect(page.workers[0]?.told.slice(1)).toEqual([{ action: { zoom: 2 }, number: 2 }]);
    expect(heard).toEqual([
      {
        refused: { zoom: Number.NaN },
        number: 1,
        why: [
          {
            path: ['zoom'],
            said: '"zoom" is NaN. Give how many times as wide the picture is to be, more than 0.',
          },
        ],
      },
    ]);
  });

  test('that opens the first view stands in what the engine is told first', async () => {
    const page = madeUpPage();
    open(page, { view: VIEW });
    await settled();
    expect(page.workers[0]?.opening?.first).toEqual([{ action: { open: VIEW }, number: 1 }]);
    expect(page.workers[0]?.told).toHaveLength(1);
  });

  test('that would open a first view with something wrong in it is answered, though nobody listened yet', async () => {
    const page = madeUpPage();
    const heard = listen(open(page, { view: { ...VIEW, width: -1 } }));
    await settled();
    expect(page.workers[0]?.opening?.first).toEqual([]);
    expect(heard).toMatchObject([
      { number: 1, why: [{ path: ['open', 'width'], said: '"width" is -1. Give metres, more than 0.' }] },
    ]);
  });

  test('may answer a picture, and the engine is told which', async () => {
    const page = madeUpPage();
    const engine = open(page);
    engine.listen((notice) => {
      if ('view' in notice) engine.act({ zoom: 0.5 }, notice);
    });
    await settled();
    page.workers[0]?.tells(shown(7));
    await settled();
    expect(page.workers[0]?.told.slice(1)).toEqual([{ action: { zoom: 0.5 }, number: 1, answers: 7 }]);
  });

  test('that answers a picture of another engine is never sent', async () => {
    const [first, second] = [madeUpPage(), madeUpPage()];
    const other = listen(open(first));
    await settled();
    first.workers[0]?.tells(shown(7));
    await settled();
    // Another release may well have a picture of the same number.
    const engine = open(second);
    const heard = listen(engine);
    await settled();
    second.workers[0]?.tells(shown(7));
    await settled();
    engine.act({ zoom: 0.5 }, other[0] as Shown);
    await settled();
    expect(second.workers[0]?.told).toHaveLength(1);
    expect(heard.at(-1)).toMatchObject({
      refused: { zoom: 0.5 },
      why: [{ said: 'This answers a picture that this engine never showed. Answer one that it told of.' }],
    });
  });
});

describe('a listener', () => {
  test('hears each picture where nothing holds it up', async () => {
    const page = madeUpPage();
    const heard = listen(open(page));
    await settled();
    for (const picture of [1, 2, 3]) {
      page.workers[0]?.tells(shown(picture));
      await settled();
    }
    expect(pictures(heard)).toEqual([1, 2, 3]);
  });

  const NEXT = ['first sent', 'each port in turn'] as const;

  test.for(NEXT.flatMap((next) => [60, 3_000].map((count) => ({ next, count }))))(
    'hears only the last of $count pictures that gathered while the page was held, where the next message is $next',
    async ({ next, count }) => {
      const page = madeUpPage({ next });
      const heard = listen(open(page));
      await settled();
      page.workers[0]?.tells(...Array.from({ length: count }, (_, at) => shown(at + 1)));
      await settled();
      expect(pictures(heard)).toEqual([count]);
    },
  );

  test('that takes its time hears the last picture of those shown meanwhile, and all the rest', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard: Notice[] = [];
    const { promise, resolve } = Promise.withResolvers<void>();
    engine.listen(async (notice) => {
      heard.push(notice);
      await promise;
    });
    await settled();
    const [worker] = page.workers;
    worker?.tells(shown(1));
    await settled();
    for (const picture of [2, 3]) {
      worker?.tells(shown(picture), { refused: { zoom: 2 }, number: picture, why: [] });
      await settled();
    }
    worker?.tells({ opened: release }, shown(4));
    await settled();
    expect(pictures(heard)).toEqual([1]);
    resolve();
    await settled();
    expect(heard.slice(1)).toEqual([
      { refused: { zoom: 2 }, number: 2, why: [] },
      { refused: { zoom: 2 }, number: 3, why: [] },
      { opened: release },
      shown(4),
    ]);
  });

  test('that falls behind hears of all that was done, and can answer what it hears', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard = listen(engine);
    await settled();
    for (const zoom of [2, 3, 4]) engine.act({ zoom });
    const [worker] = page.workers;
    // The page is held meanwhile.
    worker?.tells(shown(1, { done: [1] }), shown(2, { done: [2, 3] }), shown(3), shown(4));
    await settled();
    expect(heard).toEqual([shown(4, { done: [1, 2, 3] })]);
    engine.act({ zoom: 0.5 }, heard[0] as Shown);
    await settled();
    expect(worker?.told.at(-1)).toEqual({ action: { zoom: 0.5 }, number: 4, answers: 4 });
  });

  test.for(NEXT)(
    'that holds the page itself hears the last picture next, and so do all the others, where the next message is %s',
    async (next) => {
      const page = madeUpPage({ next });
      const engine = open(page);
      await settled();
      const heard: number[] = [];
      engine.listen((notice) => {
        if (!('view' in notice)) return;
        const { picture } = notice;
        heard.push(picture);
        // While it holds the page for a second, 60 more are shown.
        if (picture > 100) return;
        vi.advanceTimersByTime(1_000);
        page.workers[0]?.tells(...sixtyAfter(picture));
      });
      const others = [listen(engine), listen(engine)];
      page.workers[0]?.tells(shown(1));
      await settled();
      expect(heard).toEqual([1, 61, 121]);
      expect(others.map(pictures)).toEqual([
        [61, 121],
        [61, 121],
      ]);
    },
  );

  test('hears the last picture where something else held the page as it was about to hear', async () => {
    const page = madeUpPage();
    const heard = listen(open(page));
    await settled();
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }) => {
      if (data === 'soon') return port2.postMessage('now');
      vi.advanceTimersByTime(1_000);
      page.workers[0]?.tells(...sixtyAfter(1));
    };
    page.workers[0]?.tells(shown(1));
    port2.postMessage('soon');
    await settled();
    expect(pictures(heard)).toEqual([61]);
  });

  test('that is slow keeps nobody else waiting', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const slow: Notice[] = [];
    engine.listen((notice) => {
      slow.push(notice);
      return new Promise(() => {});
    });
    const heard = listen(engine);
    await settled();
    for (const picture of [1, 2, 3]) {
      page.workers[0]?.tells(shown(picture));
      await settled();
    }
    expect(pictures(slow)).toEqual([1]);
    expect(pictures(heard)).toEqual([1, 2, 3]);
  });

  test('hears something in a page that is always busy', async () => {
    const page = madeUpPage();
    // Whenever anybody looks at the clock, another long task has passed.
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => {
      now += 30;
      return now;
    });
    const heard = listen(open(page));
    await settled();
    page.workers[0]?.tells(shown(1));
    await settled();
    expect(pictures(heard)).toEqual([1]);
  });

  test('never hears a picture that is older than one it heard', async () => {
    const page = madeUpPage();
    const heard = listen(open(page));
    await settled();
    for (const picture of [5, 4, 5, 6]) {
      page.workers[0]?.tells(shown(picture));
      await settled();
    }
    expect(pictures(heard)).toEqual([5, 5, 6]);
  });

  test('that comes late hears at once what holds now', async () => {
    const page = madeUpPage();
    const engine = open(page);
    await settled();
    const dead: Notice = { line: 'dead', why: 'No answer came.' };
    page.workers[0]?.tells({ opened: release }, { chip: 'open' }, { line: 'sound' }, shown(1));
    page.workers[0]?.tells({ refused: { zoom: 2 }, number: 1, why: [] }, dead, shown(2));
    await settled();
    const heard = listen(engine);
    await settled();
    expect(heard).toEqual([{ opened: release }, { chip: 'open' }, dead, shown(2)]);
  });

  test.for([
    {
      how: 'throws',
      hear: () => {
        throw new Error('No.');
      },
    },
    { how: 'breaks a promise', hear: () => Promise.reject(new Error('No.')) },
  ])('that $how is reported, and stops nobody', async ({ hear }) => {
    const page = madeUpPage();
    const engine = open(page);
    const stopped = vi.fn(hear);
    engine.listen(stopped);
    const heard = listen(engine);
    await settled();
    for (const picture of [1, 2]) {
      page.workers[0]?.tells(shown(picture));
      await settled();
    }
    expect(pictures(heard)).toEqual([1, 2]);
    expect(stopped).toHaveBeenCalledTimes(2);
    expect(page.reported).toEqual([new Error('No.'), new Error('No.')]);
  });

  test('hears nothing more once it has left, not even what waits for it', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard: Notice[] = [];
    const leave = engine.listen((notice) => {
      heard.push(notice);
      leave();
    });
    await settled();
    page.workers[0]?.tells({ opened: release }, { chip: 'open' }, shown(1));
    await settled();
    page.workers[0]?.tells(shown(2));
    await settled();
    expect(heard).toEqual([{ opened: release }]);
  });

  test('that leaves just before it would hear something hears nothing', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard: Notice[] = [];
    const leave = engine.listen((notice) => heard.push(notice));
    await settled();
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = leave;
    page.workers[0]?.tells(shown(1));
    port2.postMessage('leave');
    await settled();
    expect(heard).toEqual([]);
  });
});

describe('after its chip is lost', () => {
  /** Lets everything arrive, and then lets so many milliseconds go by. */
  async function pass(ms: number): Promise<void> {
    await settled();
    vi.advanceTimersByTime(ms);
    await settled();
  }

  test('a shared visit keeps the requested policy through a restart during a plate lookup', async () => {
    const page = madeUpPage();
    open(page, { view: VIEW, tracking: 'land' });
    await settled();
    const [old] = page.workers;
    expect(old?.opening?.first).toEqual([{ action: { open: VIEW, tracking: 'land' }, number: 1 }]);
    const last = { ...shown(8, { done: [1] }), tracking: 'pending' as const };
    old?.tells(last);
    await settled();
    old?.tells({ chip: 'lost', why: 'The driver hangs.' });
    await pass(50);
    expect(page.workers[1]?.opening?.first).toEqual([
      { action: { open: last.view, tracking: 'land' }, number: 0 },
    ]);
  });

  test('another worker has a fresh canvas, the view that stood, and what nobody had seen done', async () => {
    const page = madeUpPage();
    page.children.push('the names on the picture');
    const engine = open(page, { view: VIEW });
    const heard = listen(engine);
    for (const zoom of [2, 3, 4, 5]) engine.act({ zoom });
    await settled();
    const [old] = page.workers;
    old?.tells(shown(8, { done: [1, 3], width: 10 }), { refused: { zoom: 3 }, number: 4, why: [] });
    await settled();
    page.resize(500, 250);
    old?.tells({ chip: 'lost', why: 'The driver hangs.' });
    await settled();
    expect(old?.isEnded).toBe(true);
    // No worker runs now.
    engine.act({ zoom: 6 });
    await pass(50);
    expect(page.workers).toHaveLength(2);
    const fresh = page.workers[1];
    expect(fresh?.canvas).not.toBe(old?.canvas);
    expect(page.children).toEqual([fresh?.canvas, 'the names on the picture']);
    expect(page.watched()).toBe(fresh?.canvas);
    expect(fresh?.canvas).toMatchObject({ width: 1000, height: 500 });
    expect(fresh?.told).toEqual([
      {
        opening: {
          release: 'https://omnia.test/worlds/one/root',
          size: { across: 1000, down: 500 },
          first: [
            { action: { open: { ...VIEW, width: 10 } }, number: 0 },
            { action: { zoom: 2 }, number: 2 },
            { action: { zoom: 5 }, number: 5 },
            { action: { zoom: 6 }, number: 6 },
          ],
          picture: 8,
          theme: 'ink',
        },
      },
    ]);
    page.resize(400, 300);
    engine.act({ zoom: 7 });
    fresh?.tells(shown(9, { done: [0, 2, 5, 6] }));
    await settled();
    expect(fresh?.told.slice(1)).toEqual([
      { size: { across: 800, down: 600 } },
      { action: { zoom: 7 }, number: 7 },
    ]);
    expect(pictures(heard)).toEqual([8, 9]);
  });

  test('a search is asked for again as long as it has no answer', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard = listen(engine);
    for (const find of ['m', 'mo']) engine.act({ find });
    await settled();
    const answer = { found: [], typed: 'm', number: 1 };
    page.workers[0]?.tells(answer);
    await settled();
    expect(heard).toEqual([answer]);
    page.workers[0]?.tells({ chip: 'lost', why: 'It is gone.' });
    await settled();
    await pass(50);
    expect(page.workers[1]?.opening?.first).toEqual([{ action: { find: 'mo' }, number: 2 }]);
  });

  test('before anything was shown, the first view is asked for again', async () => {
    const page = madeUpPage();
    open(page, { view: VIEW });
    await settled();
    page.workers[0]?.tells({ chip: 'lost', why: 'It is gone.' });
    await settled();
    await pass(50);
    expect(page.workers[1]?.opening).toMatchObject({
      first: [{ action: { open: VIEW }, number: 1 }],
      picture: 0,
    });
  });

  test('nothing that the old worker still says is heard', async () => {
    const page = madeUpPage();
    const heard = listen(open(page));
    await settled();
    const [old] = page.workers;
    old?.tells(shown(1), { chip: 'lost', why: 'It is gone.' }, shown(2), { chip: 'open' });
    await settled();
    old?.tells(shown(3));
    old?.breaks('It was ended.');
    await pass(50);
    expect(heard).toEqual([shown(1), { chip: 'lost', why: 'It is gone.' }]);
    expect(page.workers[1]?.opening?.picture).toBe(1);
  });

  test('the waits grow while chips are lost one after another, and one that lasted is replaced at once', async () => {
    const page = madeUpPage();
    open(page);
    const waits: number[] = [];
    for (const lasted of [20_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 20_000, 1_000]) {
      await pass(lasted);
      const count = page.workers.length;
      page.workers.at(-1)?.tells({ chip: 'lost', why: 'It is gone.' });
      await settled();
      let wait = 0;
      for (; page.workers.length === count && wait < 5_000; wait += 10) await pass(10);
      waits.push(wait);
    }
    // A wait of nothing is over at the first step.
    expect(waits).toEqual([10, 50, 100, 200, 400, 800, 1_600, 2_000, 2_000, 10, 50]);
  });

  test('a release that opens again is not told twice, and one of another name is', async () => {
    const page = madeUpPage();
    const heard = listen(open(page));
    await settled();
    page.workers[0]?.tells({ opened: release }, { chip: 'lost', why: 'It is gone.' });
    await settled();
    await pass(50);
    page.workers[1]?.tells({ opened: release }, { chip: 'open' });
    await settled();
    const newer = { ...release, name: 'one 2' };
    page.workers[1]?.tells({ opened: newer });
    await settled();
    expect(heard).toEqual([
      { opened: release },
      { chip: 'lost', why: 'It is gone.' },
      { chip: 'open' },
      { opened: newer },
    ]);
  });

  test('that there is none for a moment is not told, and is told once it lasts', async () => {
    const page = madeUpPage();
    const heard = listen(open(page));
    await settled();
    const none = { chip: 'missing', why: 'No chip came.' } as const;
    const lost = { chip: 'lost', why: 'It is gone.' } as const;
    page.workers[0]?.tells(lost);
    await settled();
    await pass(50);
    page.workers[1]?.tells(none);
    await pass(1_000);
    page.workers[1]?.tells({ chip: 'open' });
    await pass(10_000);
    expect(heard).toEqual([lost, { chip: 'open' }]);
    page.workers[1]?.tells(lost);
    await pass(50);
    page.workers[2]?.tells(none);
    await settled();
    await pass(4_900);
    expect(heard).toHaveLength(3);
    await pass(200);
    expect(heard.slice(2)).toEqual([lost, none]);
  });

  test('a machine that never had a chip is told so at once', async () => {
    const page = madeUpPage();
    const heard = listen(open(page));
    await settled();
    page.workers[0]?.tells({ chip: 'missing', why: 'No chip came.' });
    await settled();
    expect(heard).toEqual([{ chip: 'missing', why: 'No chip came.' }]);
  });
});

describe('an engine that breaks', () => {
  test('in a turn says so in words, and says the same thing once', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard = listen(engine);
    await settled();
    const said = 'The engine broke. Uncaught Error: No.';
    for (let turn = 0; turn < 3; turn += 1) page.workers[0]?.breaks('Uncaught Error: No.');
    await settled();
    expect(heard).toEqual([{ broken: said }]);
    // It is not started anew, and it goes on where it can.
    expect(page.workers).toHaveLength(1);
    const late = listen(engine);
    page.workers[0]?.tells(shown(1));
    await settled();
    expect(heard.slice(1)).toEqual([shown(1)]);
    expect(late).toEqual([{ broken: said }, shown(1)]);
  });

  test('that cannot be loaded is started again until it can, less and less often, and with all that was asked', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard = listen(engine);
    await settled();
    engine.act({ zoom: 2 });
    const dead = { line: 'dead', why: 'The engine could not be loaded.' };
    for (const [at, wait] of [50, 100, 200, 400, 800, 1_600, 2_000, 2_000].entries()) {
      page.workers[at]?.breaks();
      await settled();
      await vi.advanceTimersByTimeAsync(wait - 10);
      expect(page.workers).toHaveLength(at + 1);
      await vi.advanceTimersByTimeAsync(20);
      expect(page.workers).toHaveLength(at + 2);
      expect(page.workers[at]?.isEnded).toBe(true);
    }
    await settled();
    expect(heard).toEqual([dead]);
    expect(page.children).toHaveLength(1);
    const last = page.workers.at(-1);
    expect(last?.told).toMatchObject([{ opening: { first: [{ action: { zoom: 2 }, number: 1 }] } }]);
    last?.tells(shown(1));
    await settled();
    expect(heard.slice(1)).toEqual([{ line: 'sound' }, shown(1)]);
  });

  test('as it is started says so to whoever listens afterwards', async () => {
    const page = madeUpPage({ refuses: 'No worker may be started here.' });
    const heard = listen(open(page));
    await settled();
    expect(heard).toEqual([{ broken: 'The engine could not be started. No worker may be started here.' }]);
  });
});

describe('an engine that is ended', () => {
  test('leaves nothing behind, and nobody hears it any more', async () => {
    const page = madeUpPage();
    const engine = open(page);
    const heard = listen(engine);
    await settled();
    const [worker] = page.workers;
    worker?.tells(shown(1));
    engine.end();
    worker?.tells(shown(2));
    engine.act({ zoom: 2 });
    engine.act({ zoom: -2 });
    const late = listen(engine);
    await settled();
    expect(worker?.isEnded).toBe(true);
    expect(page.children).toEqual([]);
    expect(page.watched()).toBeUndefined();
    expect([...heard, ...late]).toEqual([]);
    expect(worker?.told).toHaveLength(1);
  });

  test('starts no other worker, though one was to come', async () => {
    const page = madeUpPage();
    const engine = open(page);
    await settled();
    page.workers[0]?.tells({ chip: 'lost', why: 'It is gone.' });
    await settled();
    engine.end();
    vi.advanceTimersByTime(60_000);
    expect(page.workers).toHaveLength(1);
  });
});

test('a link can be redirected once and the new worker receives the waiting target', async () => {
  const page = madeUpPage();
  const intent = { view: VIEW, full: 3e25, tracking: 'land' as const };
  const view = { ...VIEW, chosen: 'block:one/all' };
  open(page, { view, source: 'link', intent });
  await settled();
  const old = page.workers[0];
  expect(old?.opening?.first).toEqual([{ action: { open: view, intent, source: 'link' }, number: 1 }]);
  old?.tells({ ...shown(2, { done: [1] }), view, intent });
  await settled();
  old?.tells({ chip: 'lost', why: 'The driver broke down.' });
  await settled();
  await vi.advanceTimersByTimeAsync(5_000);
  await settled();
  expect(page.workers[1]?.opening?.first).toEqual([{ action: { open: view, intent }, number: 0 }]);
});
