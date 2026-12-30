import { afterEach, describe, expect, test, vi } from 'vitest';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Move } from '../../engine/act/actions.ts';
import type { Notice, Refused, Shown } from '../../engine/act/notices.ts';
import type { Asked, Opening, ToEngine } from '../../engine/act/threads.ts';
import type { Held, Parts } from '../../engine/run/parts.ts';
import { runEngine } from '../../engine/run/run.ts';
import { nextVisit, type Visit } from '../../engine/run/visit.ts';
import type { Painted } from '../../engine/shared/theme.ts';
import { randomWholes } from '../random.ts';
import { wayTo } from '../worlds/way.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { happenedIn, movesIn, partsOn, type Waits } from './oracles/parts.ts';

/*
 * The engine from its port to its pictures. The screen and the page are made up, and the oracles stand where the loader
 * and the brain do.
 */

const ONE = tinyWorld('one');
const FIRST = ONE.release.firstView;
const HOME = 'block:one/home';
const SIZE = { across: 800, down: 600 };
const A_DAY = { days: 1, nanoseconds: 0 };

afterEach(() => vi.unstubAllGlobals());

interface MadeUp {
  /** What the page has heard, in its order. */
  readonly heard: Notice[];
  /** What the loader was told at the end of each turn. */
  readonly moved: [isMoving: boolean, hasJumped: boolean][];
  /** And where the flight ends that was under way then. */
  readonly ends: (View | undefined)[];
  /** What was to be drawn, with its window and what it was painted in. */
  readonly drawn: { readonly view: View; readonly window: Window; readonly painted: Painted }[];
  /** What the browser reported as errors. */
  readonly reported: unknown[];
  says(...messages: readonly ToEngine[]): void;
  /** Lets the screen refresh so many times, at 60 a second, and gives what the page hears meanwhile. */
  refresh(times?: number): Notice[];
  /** Nobody handles a promise that breaks. */
  breaksPromise(reason: unknown): void;
}

interface Settings extends Waits {
  readonly opening?: Partial<Opening>;
  readonly parts?: Partial<Parts>;
}

function start({ opening = {}, parts = {}, show = () => 'all', ...waits }: Settings = {}): MadeUp {
  const [heard, moved, drawn, reported]: [Notice[], MadeUp['moved'], MadeUp['drawn'], unknown[]] = [
    [],
    [],
    [],
    [],
  ];
  const ends: MadeUp['ends'] = [];
  let next: ((now: number) => void) | undefined;
  let now = 0;
  let onBroken: ((event: { reason: unknown }) => void) | undefined;
  vi.stubGlobal('requestAnimationFrame', (turn: (now: number) => void) => {
    next = turn;
    return 1;
  });
  vi.stubGlobal('addEventListener', (sort: string, hear: typeof onBroken) => {
    if (sort === 'unhandledrejection') onBroken = hear;
  });
  const port = { onmessage: null, postMessage: (notice: Notice) => heard.push(structuredClone(notice)) };
  const says = (message: ToEngine) => {
    const { onmessage } = port as unknown as MessagePort;
    onmessage?.call(port as unknown as MessagePort, { data: structuredClone(message) } as MessageEvent);
  };
  const oracles = partsOn(ONE, {
    ...waits,
    show(view, window, painted) {
      drawn.push({ view, window, painted });
      return show(view, window, painted);
    },
  });
  // The release is not here at first, so whoever gives it has to be asked each time.
  const made: Parts = Object.create(oracles, {
    moved: {
      value(isMoving: boolean, hasJumped: boolean, end?: View) {
        moved.push([isMoving, hasJumped]);
        ends.push(end);
      },
    },
    ...Object.getOwnPropertyDescriptors(parts),
  });
  runEngine(port as unknown as MessagePort, () => made);
  says({ opening: { release: '', size: SIZE, first: [], picture: 0, theme: 'ink', ...opening } });
  return {
    heard,
    moved,
    ends,
    drawn,
    reported,
    says: (...messages) => messages.forEach(says),
    refresh(times = 1) {
      const before = heard.length;
      for (let at = 0; at < times; at += 1) {
        now += 1000 / 60;
        try {
          next?.(now);
        } catch (error) {
          reported.push(error);
        }
      }
      return heard.slice(before);
    },
    breaksPromise: (reason) => onBroken?.({ reason }),
  };
}

function shownIn(notices: readonly Notice[]): Shown[] {
  return notices.filter((notice) => 'view' in notice);
}

/** A pace in days a second. */
function inDays({ days, nanoseconds }: Pace): number {
  return days + nanoseconds / 86_400e9;
}

function refusedIn(notices: readonly Notice[]): [number: number, faults: number][] {
  return notices
    .filter((notice): notice is Refused => 'refused' in notice)
    .map(({ number, why }) => [number, why.length]);
}

describe('the engine', () => {
  test('says nothing before the root is here, then what it opened and what it shows', () => {
    const engine = start({ root: 3 });
    expect(engine.refresh(3)).toEqual([]);
    const { aroundAt, timeAt } = movesIn(ONE);
    const notices = engine.refresh();
    expect(notices).toEqual([
      { opened: ONE.release },
      {
        picture: 4,
        view: FIRST,
        quality: { ...SIZE, pictures: 60 },
        chosen: { state: 'there', about: FIRST.chosen },
        pace: { days: 0, nanoseconds: 0 },
        settled: 'yes',
        names: [],
        around: aroundAt(FIRST),
        time: timeAt(FIRST),
        done: [],
      },
    ]);
    expect(aroundAt(FIRST).at(-1)?.thing).toBe(FIRST.chosen);
    expect(timeAt(FIRST)?.of).toBe(FIRST.chosen);
  });

  test('tells of all that took place once, as soon as that is here', () => {
    const engine = start({ root: 1, times: 4 });
    expect(engine.refresh(4).some((notice) => 'happened' in notice)).toBe(false);
    const told = (notices: readonly Notice[]) => notices.filter((notice) => 'happened' in notice);
    expect(told(engine.refresh())).toEqual([{ happened: happenedIn(ONE) }]);
    engine.says({ action: { choose: 'block:one/moon' }, number: 1 });
    expect(told(engine.refresh(10))).toEqual([]);
  });

  test('does what was asked for before the root was here, once it is', () => {
    const engine = start({
      root: 3,
      opening: { first: [{ action: { open: { ...FIRST, width: 2e7 } }, number: 1 }] },
    });
    engine.refresh(2);
    engine.says({ action: { zoom: 0.5 }, number: 2 });
    engine.refresh();
    const [shown, ...more] = shownIn(engine.refresh(5));
    expect(shown).toMatchObject({ view: { width: 1e7 }, done: [1, 2] });
    expect(more).toEqual([]);
  });

  test('draws nothing while nothing changes, and shows the next thing that is asked for in the next picture', () => {
    const engine = start();
    engine.refresh();
    expect(engine.refresh(120)).toEqual([]);
    expect(engine.drawn).toHaveLength(1);
    engine.says({ action: { zoom: 0.5 }, number: 1 });
    expect(engine.refresh()).toMatchObject([{ picture: 122, view: { width: FIRST.width / 2 }, done: [1] }]);
    expect(engine.refresh(10)).toEqual([]);
  });

  test('draws again where the size of the window changes, with the same view', () => {
    const engine = start();
    engine.refresh();
    engine.says({ size: { across: 1024, down: 768 } });
    const quality = { across: 1024, down: 768, pictures: 60 };
    expect(engine.refresh(5)).toMatchObject([{ view: FIRST, quality, done: [] }]);
    expect(engine.drawn.at(-1)?.window).toEqual({ across: 1024, down: 768, quality, beat: 0 });
  });

  test('goes over into another theme within half a second, and changes nothing else', () => {
    const engine = start({ opening: { theme: 'sunbeam' } });
    engine.refresh();
    expect(engine.drawn).toMatchObject([{ view: FIRST, painted: 'sunbeam' }]);
    engine.says({ theme: 'nocturne' });
    const told = shownIn(engine.refresh(60));
    const drawn = engine.drawn.slice(1);
    expect([31, 32]).toContain(drawn.length);
    expect(drawn.every(({ view }) => view === engine.drawn[0]?.view)).toBe(true);
    expect(drawn[15]?.painted).toMatchObject([{ theme: 'sunbeam' }, { theme: 'nocturne' }]);
    expect(drawn.at(-1)?.painted).toBe('nocturne');
    expect(told.map(({ settled }) => settled)).toEqual([
      ...Array(drawn.length - 1).fill('on its way'),
      'yes',
    ]);
    for (const notice of told) expect(notice).toMatchObject({ view: FIRST, done: [] });
    expect(engine.moved.slice(1).every(([isMoving]) => !isMoving)).toBe(true);
    // The theme that stands already is no news.
    engine.says({ theme: 'nocturne' });
    expect(engine.refresh(5)).toEqual([]);
  });

  test('shows another theme in the very next picture to whoever wants nothing to move by itself', () => {
    const engine = start({ opening: { isStill: true } });
    engine.refresh();
    engine.says({ theme: 'diorama' });
    expect(engine.refresh(5)).toMatchObject([{ view: FIRST, settled: 'yes' }]);
    expect(engine.drawn.at(-1)?.painted).toBe('diorama');
  });

  test('keeps the old theme until the chip can draw the new one', () => {
    let canPaint = false;
    const engine = start({
      parts: {
        get canPaint() {
          return canPaint;
        },
      },
    });
    engine.refresh();
    engine.says({ theme: 'diorama' });
    engine.refresh(100);
    expect(engine.drawn.at(-1)?.painted).toEqual([
      { theme: 'ink', counts: 1 },
      { theme: 'diorama', counts: 0 },
    ]);
    canPaint = true;
    engine.refresh(32);
    expect(engine.drawn.at(-1)?.painted).toBe('diorama');
  });

  test('on a slow chip, draws what moves with fewer pixels, and with all of them once it stands', () => {
    const engine = start({
      parts: { drawnAt: (size, isMoving) => (isMoving ? { across: 400, down: 300 } : size) },
    });
    expect(shownIn(engine.refresh())).toMatchObject([{ quality: { across: 800 }, settled: 'yes' }]);
    engine.says({ action: { zoom: 0.5 }, number: 1 });
    expect(engine.refresh()).toMatchObject([{ quality: { across: 400 }, settled: 'still coarse' }]);
    // It stands for 0.3 s, and then it is drawn once more.
    expect(engine.refresh(17)).toEqual([]);
    expect(engine.refresh(20)).toMatchObject([{ quality: { across: 800 }, settled: 'yes', done: [] }]);
  });

  test('on a slow chip, draws the picture after a jump with all its pixels', () => {
    const engine = start({
      parts: { drawnAt: (size, isMoving) => (isMoving ? { across: 400, down: 300 } : size) },
    });
    engine.refresh();
    engine.says({ action: { open: { ...FIRST, width: 2e7 } }, number: 1 });
    expect(engine.refresh(30)).toMatchObject([{ quality: { across: 800 }, settled: 'yes', done: [1] }]);
  });

  describe('while the view and the date stand still', () => {
    /** The beats of the pictures that a second shows, once the first one stands. The page hears of none of them. */
    function beatsIn(settings: Settings): number[] {
      const engine = start(settings);
      expect(shownIn(engine.refresh())).toHaveLength(1);
      expect(engine.refresh(60)).toEqual([]);
      expect(engine.drawn.every(({ view }) => view === engine.drawn[0]?.view)).toBe(true);
      return engine.drawn.slice(1).map(({ window }) => window.beat);
    }

    test('draws water anew 12 times a second, and says nothing of it', () => {
      const beats = beatsIn({ parts: { loops: 'in steps' } });
      expect(beats).toHaveLength(12);
      for (const [step, beat] of beats.entries()) expect(beat).toBeCloseTo((step + 1) / 144, 9);
    });

    test('draws samples of matter with every picture', () => {
      const beats = beatsIn({ parts: { loops: 'evenly' } });
      expect(beats).toHaveLength(60);
      expect(beats.at(-1)).toBeCloseTo(61 / 720, 9);
    });

    test('draws nothing where nothing moves on the beat, or where a visitor asks for less motion', () => {
      expect(beatsIn({})).toEqual([]);
      expect(beatsIn({ parts: { loops: 'in steps' }, opening: { isStill: true } })).toEqual([]);
    });

    test('begins the beat again after 12 seconds', () => {
      const engine = start({ parts: { loops: 'in steps' } });
      engine.refresh(721);
      const beats = engine.drawn.map(({ window }) => window.beat);
      expect(beats.every((beat) => beat >= 0 && beat < 1)).toBe(true);
      expect(beats.filter((beat, at) => beat < (beats[at - 1] ?? 0))).toHaveLength(1);
    });

    test('rests on a chip that is too slow for all the pixels, and goes on from there once the view moves', () => {
      const drawnAt: Parts['drawnAt'] = (size, isMoving) => (isMoving ? { across: 400, down: 300 } : size);
      const engine = start({ parts: { loops: 'in steps', drawnAt } });
      expect(engine.refresh(120)).toHaveLength(2);
      expect(engine.drawn).toHaveLength(1);
      for (let at = 1; at <= 60; at += 1) {
        engine.says({ action: { zoom: 0.99 }, number: at });
        engine.refresh();
      }
      // One second of moving is a twelfth of a beat, and the rest before it counts for nothing.
      const beat = engine.drawn.at(-1)?.window.beat ?? 0;
      expect(beat).toBeGreaterThan(10.9 / 144);
      expect(beat).toBeLessThan(12.1 / 144);
    });
  });

  test('draws every second picture where the chip has no time for more, and time runs as fast', () => {
    const engine = start({ parts: { often: 'half' } });
    engine.refresh();
    engine.says(
      { action: { date: { day: 0, nanoseconds: 0 } }, number: 1 },
      { action: { pace: A_DAY }, number: 2 },
    );
    const running = shownIn(engine.refresh(62));
    expect(running).toHaveLength(31);
    expect(running.at(-1)).toMatchObject({
      view: { date: { day: 1, nanoseconds: 0 } },
      quality: { pictures: 30 },
    });
  });

  test('draws again where something came, and says what is still missing', () => {
    let [held, hasNews]: [Held, boolean] = ['not here yet', false];
    const engine = start({
      show: () => held,
      parts: {
        takeIn: () => hasNews,
        release: ONE.release,
        wayTo: (id) => wayTo(ONE, id),
      },
    });
    expect(shownIn(engine.refresh())).toMatchObject([{ settled: 'not here yet' }]);
    expect(engine.refresh(5)).toEqual([]);
    [held, hasNews] = ['still coarse', true];
    expect(engine.refresh()).toMatchObject([{ settled: 'still coarse' }]);
    held = 'all';
    expect(engine.refresh()).toMatchObject([{ settled: 'yes' }]);
  });

  test('reports terrain retries and recovery once each, even on a settled, stationary picture', () => {
    let degraded = false;
    const engine = start({
      parts: {
        get terrainDegraded() {
          return degraded;
        },
      },
    });
    expect(shownIn(engine.refresh())).toMatchObject([{ settled: 'yes' }]);
    degraded = true;
    expect(shownIn(engine.refresh(5))).toMatchObject([{ settled: 'yes', terrainDegraded: true }]);
    degraded = false;
    const recovered = shownIn(engine.refresh(5));
    expect(recovered).toMatchObject([{ settled: 'yes' }]);
    expect(recovered[0]).not.toHaveProperty('terrainDegraded');
    expect(engine.reported).toEqual([]);
  });

  test('shows each picture while time runs, and none more once it stands still', () => {
    const engine = start();
    engine.refresh();
    engine.says(
      { action: { date: { day: 0, nanoseconds: 0 } }, number: 1 },
      { action: { pace: A_DAY }, number: 2 },
    );
    const running = shownIn(engine.refresh(61));
    expect(running).toHaveLength(61);
    expect(new Set(running.map(({ settled }) => settled))).toEqual(new Set(['time runs']));
    expect(running.at(-1)?.view.date).toEqual({ day: 1, nanoseconds: 0 });
    engine.says({ action: { pace: STILL }, number: 3 });
    expect(engine.refresh(60)).toMatchObject([
      { view: { date: { day: 1, nanoseconds: 0 }, pace: STILL }, settled: 'yes', done: [3] },
    ]);
  });

  test.for([
    ['a glide', { glide: { zoom: 0.25 } }, { chosen: HOME, width: FIRST.width / 4 }],
    ['a flight', { fly: { to: 'block:one/giant' } }, { chosen: 'block:one/giant' }],
  ] as const)('says that the view is on its way in %s, until it is there', ([, action, end]) => {
    const engine = start();
    engine.refresh();
    engine.says({ action, number: 1 });
    const shown = shownIn(engine.refresh(400));
    expect(shown[0]).toMatchObject({ settled: 'on its way', done: [1] });
    expect(shown.length).toBeGreaterThan(60);
    expect(shown.map(({ settled }) => settled)).toEqual([
      ...Array(shown.length - 1).fill('on its way'),
      'yes',
    ]);
    expect(shown.at(-1)?.view).toMatchObject(end);
    // Nothing is drawn after that.
    expect(shown.at(-1)?.picture).toBe(1 + shown.length);
    expect(engine.drawn).toHaveLength(1 + shown.length);
  });

  test('draws each picture at the speed that time has in it, and tells of the pace that was asked for', () => {
    const engine = start();
    engine.refresh();
    engine.drawn.length = 0;
    engine.says(
      { action: { date: { day: 0, nanoseconds: 0 } }, number: 1 },
      { action: { glide: { pace: A_DAY } }, number: 2 },
    );
    const shown = shownIn(engine.refresh(90));
    expect(new Set(shown.map(({ settled }) => settled))).toEqual(new Set(['time runs']));
    for (const { pace, view } of shown) expect([pace, view.pace]).toEqual([A_DAY, A_DAY]);
    const speeds = () => engine.drawn.map(({ view }) => inDays(view.pace as Pace));
    expect(speeds()).toEqual(speeds().toSorted((one, other) => one - other));
    expect(speeds()[0]).toBeCloseTo(1 / 60, 9);
    expect(speeds()[29]).toBeCloseTo(0.5, 9);
    expect(speeds().slice(60)).toEqual(Array(30).fill(1));
    // A pause comes in as softly, and the last picture is one of a view that stands.
    engine.drawn.length = 0;
    engine.says({ action: { glide: { pace: STILL } }, number: 3 });
    const last = shownIn(engine.refresh(60)).at(-1);
    expect(last).toMatchObject({ pace: STILL, settled: 'yes' });
    expect(speeds()).toEqual(speeds().toSorted((one, other) => other - one));
    expect(speeds().at(-1)).toBe(0);
    expect(speeds().length).toBeLessThanOrEqual(31);
  });

  test('tells the names in the picture that it has just drawn', () => {
    const named = (view: View) => [
      { thing: HOME, name: 'Home', at: [0, view.width] as const, radius: 0.1, strength: 1 },
    ];
    let drawn: View = FIRST;
    const engine = start({
      show(view) {
        drawn = view;
        return 'all';
      },
      parts: {
        get names() {
          return named(drawn);
        },
      },
    });
    expect(shownIn(engine.refresh())).toMatchObject([{ names: named(FIRST) }]);
    engine.says({ action: { zoom: 0.5 }, number: 1 });
    expect(engine.refresh()).toMatchObject([{ names: named({ ...FIRST, width: FIRST.width / 2 }) }]);
  });

  test('answers whoever looks for a name beside the pictures, which go on as if nobody had asked', () => {
    const names = [{ name: 'The moon' }] as never;
    let isHere = false;
    const engine = start({ parts: { found: (typed) => (isHere || typed === '' ? names : undefined) } });
    engine.refresh(20);
    const before = engine.drawn.length;
    engine.says({ action: { find: 'moon' }, number: 1 }, { action: { find: '' }, number: 2 });
    // What can be said at once does not wait for what cannot.
    expect(engine.refresh(5)).toEqual([{ found: names, typed: '', number: 2 }]);
    isHere = true;
    expect(engine.refresh(5)).toEqual([{ found: names, typed: 'moon', number: 1 }]);
    expect(engine.drawn).toHaveLength(before);
    // It ends no flight, as whatever else a person does would.
    engine.says({ action: { fly: { width: FIRST.width / 1000 } }, number: 3 });
    engine.refresh(5);
    engine.says({ action: { find: 'moon' }, number: 4 });
    engine.refresh(600);
    const last = shownIn(engine.heard).at(-1);
    expect((last?.view.width ?? 0) / (FIRST.width / 1000)).toBeCloseTo(1, 6);
  });

  test('says of a wrong action what is wrong with it, and that is all that changes', () => {
    const engine = start();
    engine.refresh();
    engine.says({ action: { choose: 'block:one/nowhere' }, number: 1 });
    const notices = engine.refresh(5);
    expect(refusedIn(notices)).toEqual([[1, 1]]);
    expect(notices).toHaveLength(1);
  });
});

describe('the loader is told', () => {
  test('that the view moves until it has stood for a tenth of a second', () => {
    const engine = start();
    engine.refresh(10);
    expect(engine.moved).toEqual([[false, true], ...Array(9).fill([false, false])]);
    engine.moved.length = 0;
    // A slow hand moves in every third picture.
    for (let step = 1; step <= 5; step += 1) {
      engine.says({ action: { turn: [0.01, 0] }, number: step });
      engine.refresh(3);
    }
    engine.refresh(10);
    const moving = engine.moved.map(([isMoving]) => isMoving);
    // The last step is in the third picture from the end, and the view has stood for six pictures after it.
    expect(moving).toEqual([...Array(12 + 6).fill(true), ...Array(3 + 10 - 6).fill(false)]);
    expect(engine.moved.every(([, hasJumped]) => !hasJumped)).toBe(true);
  });

  test('that the view went somewhere else at once, and not that it moves', () => {
    const engine = start();
    engine.refresh(10);
    engine.moved.length = 0;
    engine.says({ action: { date: { day: 0, nanoseconds: 0 } }, number: 1 });
    engine.refresh(2);
    engine.says({ action: { open: FIRST }, number: 2 });
    engine.refresh(2);
    expect(engine.moved).toEqual([
      [false, true],
      [false, false],
      [false, true],
      [false, false],
    ]);
  });

  test('where a flight ends, from its first picture until it is there', () => {
    const engine = start();
    engine.refresh(10);
    engine.says({ action: { fly: { to: 'block:one/giant' } }, number: 1 });
    engine.ends.length = 0;
    engine.refresh(10 * 60);
    const [end] = engine.ends;
    const isUnderWay = engine.ends.map((told) => told !== undefined);
    expect(isUnderWay.lastIndexOf(true)).toBeLessThan(isUnderWay.indexOf(false));
    expect(new Set(engine.ends)).toEqual(new Set([end, undefined]));
    expect(end?.chosen).toBe('block:one/giant');
    const there = engine.drawn.at(-1)?.view;
    expect(there).toMatchObject({ chosen: end?.chosen, width: end?.width });
  });

  test('of every turn, also before the root is here', () => {
    const engine = start({ root: 5 });
    engine.refresh(5);
    expect(engine.moved).toEqual(Array(5).fill([false, false]));
  });
});

describe('where something breaks', () => {
  test('a turn has done nothing, whoever asked is told so, and the next turn goes on from where the last one was', () => {
    let isBroken = false;
    const engine = start({
      show() {
        if (isBroken) throw new Error('The plan broke.');
        return 'all';
      },
    });
    engine.refresh();
    isBroken = true;
    engine.says({ action: { zoom: 0.5 }, number: 1 }, { action: { choose: 'block:one/nowhere' }, number: 2 });
    expect(engine.refresh()).toMatchObject([
      { number: 1, why: [] },
      { number: 2, why: [] },
    ]);
    expect(engine.reported).toEqual([new Error('The plan broke.')]);
    isBroken = false;
    expect(engine.refresh(5)).toEqual([]);
    engine.says({ action: { zoom: 0.5 }, number: 3 });
    expect(engine.refresh()).toMatchObject([{ view: { width: FIRST.width / 2 }, done: [3] }]);
  });

  test('what waited for its page and then breaks each turn is let go of, and the engine goes on', () => {
    const { chosen, ...moves } = movesIn(ONE);
    const engine = start({
      way: 3,
      parts: {
        moves: {
          ...moves,
          chosen(view, id) {
            if (id === 'block:one/town') throw new Error('The brain broke.');
            return chosen(view, id);
          },
        },
      },
    });
    engine.refresh();
    engine.says({ action: { choose: 'block:one/town' }, number: 1 });
    expect(engine.refresh(3)).toEqual([]);
    expect(engine.refresh(5)).toMatchObject([{ number: 1, why: [] }]);
    expect(engine.reported).toEqual([new Error('The brain broke.')]);
    engine.says({ action: { zoom: 0.5 }, number: 2 });
    expect(engine.refresh()).toMatchObject([{ view: { width: FIRST.width / 2 }, done: [2] }]);
  });

  test('a link that waits for the root is still opened where something breaks before the root is here', () => {
    let turns = 0;
    const engine = start({
      opening: { first: [{ action: { open: { ...FIRST, width: 2e7 } }, number: 1 }] },
      parts: {
        takeIn() {
          turns += 1;
          if (turns === 2) throw new Error('A page is not sound.');
          return turns === 4;
        },
        get release() {
          return turns < 4 ? undefined : ONE.release;
        },
        wayTo: (id) => wayTo(ONE, id),
      },
    });
    expect(engine.refresh(3)).toEqual([]);
    expect(engine.reported).toHaveLength(1);
    expect(shownIn(engine.refresh())).toMatchObject([{ view: { width: 2e7 }, done: [1] }]);
  });

  test('each action is answered once, also where a turn breaks after its picture', () => {
    let isBroken = false;
    const engine = start({
      parts: {
        moved() {
          if (isBroken) throw new Error('The loader broke.');
        },
      },
    });
    engine.refresh();
    isBroken = true;
    engine.says({ action: { zoom: 0.5 }, number: 1 });
    const notices = engine.refresh(3);
    expect(engine.reported).toHaveLength(3);
    expect(shownIn(notices).flatMap(({ done }) => done)).toEqual([1]);
    expect(refusedIn(notices)).toEqual([]);
  });

  test('the page hears of a promise that nobody handles', () => {
    const engine = start();
    engine.breaksPromise(new Error('The page of the root is not sound.'));
    expect(engine.heard).toEqual([{ broken: 'The engine broke. Error: The page of the root is not sound.' }]);
  });
});

test('after a breakdown the pictures are counted on, and only an answer to the last one counts', () => {
  const stood = { ...FIRST, width: 2e7 };
  const engine = start({
    opening: {
      first: [
        { action: { open: stood }, number: 0 },
        { action: { zoom: 0.5 }, number: 7, answers: 80 },
        { action: { zoom: 0.5 }, number: 8, answers: 90 },
      ],
      picture: 90,
    },
  });
  const notices = engine.refresh();
  expect(refusedIn(notices)).toEqual([[7, 1]]);
  expect(shownIn(notices)).toMatchObject([{ picture: 91, view: { width: 1e7 }, done: [0, 8] }]);
});

test('a session that was written down ends in the same views when its actions are done again', () => {
  const whole = randomWholes(83n);
  const share = () => whole(0, 2 ** 53) / 2 ** 53;
  const things = ONE.things.map(({ id }) => id);
  const paces = [STILL, A_DAY, { days: -400, nanoseconds: 0 }, { days: 36_500_000, nanoseconds: 0 }];
  const engine = start({ way: 4 });
  const asked = new Map<number, Move>();
  for (let number = 1; number <= 200; number += 1) {
    const action = [
      { zoom: 2 ** (6 * share() - 3) },
      { turn: [share() - 0.5, share() - 0.5] as const },
      { choose: things[whole(0, things.length)] ?? HOME },
      { date: { day: whole(-400_000, 9_000), nanoseconds: 0 } },
      { pace: paces[whole(0, paces.length)] ?? STILL },
      { glide: { zoom: 2 ** (6 * share() - 3) } },
      { glide: { turn: [share() - 0.5, share() - 0.5] as const } },
      { glide: { pace: paces[whole(0, paces.length)] ?? STILL } },
      { pick: things[whole(0, things.length)] ?? HOME },
      { fly: { to: things[whole(0, things.length)] ?? HOME } },
      { fly: { width: 10 ** (5 + 9 * share()) } },
    ][whole(0, 11)] as Move;
    asked.set(number, action);
    engine.says({ action, number });
    engine.refresh(whole(0, 12));
  }
  engine.refresh(20);

  // Whoever writes a session down needs its notices and its actions, and no clock.
  const known = { release: ONE.release, moves: movesIn(ONE), wayTo: (id: string) => wayTo(ONE, id) };
  let visit: Visit = { picture: 0, touched: 0, waits: [] };
  const shown = shownIn(engine.heard);
  for (const { picture, view, quality, done } of shown) {
    const again = done.map((number): Asked<Move> => ({ number, action: asked.get(number) as Move }));
    const time = { aSecond: quality.pictures, passed: picture - visit.picture };
    visit = nextVisit(visit, { asked: again, size: quality, ...time }, known).visit;
    expect(visit.view).toEqual(view);
  }
  expect(shown.flatMap(({ done }) => done).length).toBeGreaterThan(100);
  // Every action was answered, and only once.
  const answered = [
    ...shown.flatMap(({ done }) => done),
    ...refusedIn(engine.heard).map(([number]) => number),
  ];
  expect(answered.toSorted((one, other) => one - other)).toEqual([...asked.keys()]);
});
