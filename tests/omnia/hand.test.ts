import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { doublingsOf, followHands } from '../../apps/omnia/hand.ts';
import type { Action, Glided } from '../../engine/act/actions.ts';

/* What a hand on the picture asks for. The place and its events are made up. */

/** A picture whose short side is 720 pixels. */
const [ACROSS, DOWN] = [1280, 720];

let glides: Glided[];
/** All else that a hand did, in its order. */
let did: unknown[];
/** Whether the browser was kept from doing what it does by itself. */
let isKept: boolean;
let hear: Map<string, ((event: never) => void)[]>;
/** Whether a click leads somewhere. */
let isLed: boolean;
let place: object;

beforeEach(() => {
  [glides, did, isKept, hear, isLed] = [[], [], false, new Map(), false];
  const addEventListener = (type: string, listener: (event: never) => void) => {
    hear.set(type, [...(hear.get(type) ?? []), listener]);
  };
  vi.stubGlobal('addEventListener', addEventListener);
  place = { addEventListener, setPointerCapture() {}, clientWidth: ACROSS, clientHeight: DOWN };
  followHands(place as unknown as HTMLElement, {
    act: (action: Action) => ('glide' in action ? glides.push(action.glide) : did.push(action)),
    stopOrGoOn: () => did.push('stop or go on'),
    click: (x, y) => did.push(['click', x, y]) > 0 && isLed,
    doubleClick: (x, y) => did.push(['double click', x, y]) > 0 && isLed,
    spotAt: (x, y) => [(x - ACROSS / 2) / DOWN, (DOWN / 2 - y) / DOWN],
    pointAt: (x, y) => did.push(['point at', x, y]),
    flyOrLetGo: (what) => did.push(what),
    find: () => did.push('find'),
  });
});
afterEach(() => vi.unstubAllGlobals());

function send(type: string, event: object): void {
  const given = { preventDefault: () => (isKept = true), ctrlKey: false, metaKey: false, altKey: false };
  for (const listener of hear.get(type) ?? []) listener({ ...given, ...event } as never);
}

function pointer(type: 'down' | 'move' | 'up', clientX: number, clientY: number, pointerId = 1): void {
  send(`pointer${type}`, { clientX, clientY, pointerId, button: 0 });
}

describe('a pointer', () => {
  test('turns by as far as it goes, in widths of the picture', () => {
    pointer('down', 100, 300);
    pointer('move', 172, 300);
    pointer('move', 172, 120);
    pointer('up', 172, 120);
    expect(glides).toEqual([{ turn: [0.1, 0] }, { turn: [0, 0.25] }]);
    expect(did).toEqual([]);
  });

  test('that is not down only points at something', () => {
    pointer('move', 10, 20);
    pointer('down', 100, 300);
    pointer('move', 200, 300);
    pointer('up', 200, 300);
    pointer('move', 210, 300);
    expect(glides).toEqual([{ turn: [100 / DOWN, 0] }]);
    expect(did).toEqual([
      ['point at', 10, 20],
      ['point at', 210, 300],
    ]);
  });

  test('clicks where it goes down and up again, also where it trembles', () => {
    pointer('down', 100, 300);
    pointer('move', 103, 302);
    pointer('up', 103, 302);
    send('click', { detail: 1 });
    expect(did).toEqual([['click', 100, 300]]);
    expect(glides).toEqual([]);
  });

  test('that goes further than it can tremble turns by all of its way', () => {
    pointer('down', 100, 300);
    pointer('move', 104, 300);
    expect(glides).toEqual([]);
    pointer('move', 136, 300);
    // Back where it went down it is still a drag, although a browser calls that a click.
    pointer('move', 100, 300);
    pointer('up', 100, 300);
    send('click', { detail: 1 });
    expect(glides).toEqual([{ turn: [0.05, 0] }, { turn: [-0.05, 0] }]);
    expect(did).toEqual([]);
  });

  test('with another button does nothing', () => {
    send('pointerdown', { clientX: 100, clientY: 300, pointerId: 1, button: 2 });
    send('pointerup', { clientX: 100, clientY: 300, pointerId: 1, button: 2 });
    expect([glides, did]).toEqual([[], []]);
  });

  test('and another one pinch at the spot in the middle between them', () => {
    pointer('down', 568, 360, 1);
    pointer('down', 640, 360, 2);
    pointer('move', 712, 360, 2);
    pointer('move', 712, 432, 2);
    pointer('move', 496, 432, 1);
    expect(glides).toEqual([
      { zoom: 0.5, at: [0, 0] },
      { zoom: 144 / Math.hypot(144, 72), at: [0, -0.05] },
      { zoom: Math.hypot(144, 72) / 216, at: [-0.05, -0.1] },
    ]);
  });

  test('and another one never click', () => {
    pointer('down', 100, 300, 1);
    pointer('down', 200, 300, 2);
    pointer('up', 200, 300, 2);
    pointer('up', 100, 300, 1);
    send('click', { detail: 1 });
    expect(did).toEqual([]);
  });

  test('turns again once the other one is up', () => {
    pointer('down', 100, 300, 1);
    pointer('down', 200, 300, 2);
    pointer('up', 200, 300, 2);
    pointer('move', 100, 228, 1);
    expect(glides).toEqual([{ turn: [0, 0.1] }]);
  });

  test('a drag back to the starting point cannot complete a double click', () => {
    pointer('down', 40, 50);
    pointer('up', 40, 50);
    send('click', { detail: 1 });
    pointer('down', 40, 50);
    pointer('move', 90, 50);
    pointer('move', 40, 50);
    pointer('up', 40, 50);
    send('click', { detail: 2 });
    send('dblclick', { clientX: 40, clientY: 50 });
    expect(did).toEqual([['click', 40, 50]]);
  });

  test('that clicks twice clicks once, and then says so', () => {
    for (const detail of [1, 2]) {
      pointer('down', 40, 50);
      pointer('up', 40, 50);
      send('click', { detail });
    }
    send('dblclick', { clientX: 40, clientY: 50 });
    expect(did).toEqual([
      ['click', 40, 50],
      ['double click', 40, 50],
    ]);
  });
});

describe('a wheel', () => {
  test('a horizontal scroll alone never interrupts a flight', () => {
    send('wheel', { target: place, deltaX: 20, deltaY: 0, deltaMode: 0, clientX: 400, clientY: 300 });
    expect([glides, isKept]).toEqual([[], false]);
  });

  test('counts in pixels, in lines or in pages, and a pinch on a trackpad goes with the fingers', () => {
    const times = (deltaY: number, deltaMode = 0, ctrlKey = false) => {
      return 2 ** doublingsOf({ deltaY, deltaMode, ctrlKey }, DOWN);
    };
    // A notch of a mouse.
    expect(times(100)).toBeCloseTo(1.0489, 4);
    expect(times(-100)).toBeCloseTo(1 / 1.0489, 4);
    expect(times(3, 1)).toBeCloseTo(times(99), 10);
    expect(times(1, 2)).toBeCloseTo(times(DOWN), 10);
    // Two fingers that end up 1.3 times as far apart.
    expect(times(-100 * Math.log(1.3), 0, true)).toBeCloseTo(1 / 1.3, 10);
  });

  /** One notch of a mouse, over a place on the page. */
  const notch = (clientX: number, clientY: number) =>
    send('wheel', { target: place, deltaY: -100, deltaMode: 0, clientX, clientY });
  const spots = () => glides.map((glided) => 'zoom' in glided && glided.at);
  const click = (clientX: number, clientY: number) => {
    pointer('down', clientX, clientY);
    pointer('up', clientX, clientY);
    send('click', { detail: 1 });
  };

  test('asks for all of a notch at once, because the engine lets it glide', () => {
    send('wheel', { target: place, deltaY: 120, deltaMode: 0, clientX: 712, clientY: 360 });
    expect(glides).toEqual([{ zoom: expect.closeTo(Math.exp(0.000477 * 120), 10), at: [0.1, 0] }]);
    expect(isKept).toBe(true);
  });

  test('zooms at what the pointer is on, and a hand that trembles goes on at the same spot', () => {
    for (const [x, y] of [
      [712, 360],
      [714, 363],
      [710, 358],
      [784, 288],
    ] as const) {
      notch(x, y);
    }
    expect(spots()).toEqual([
      [0.1, 0],
      [0.1, 0],
      [0.1, 0],
      [0.2, 0.1],
    ]);
  });

  test('goes on into the middle after a click that leads somewhere, until the pointer goes elsewhere', () => {
    isLed = true;
    click(712, 360);
    for (const x of [712, 715, 784, 712]) notch(x, 360);
    expect(spots()).toEqual([undefined, undefined, [0.2, 0], [0.1, 0]]);
  });

  test('goes on at the pointer after a click that leads nowhere', () => {
    isLed = true;
    click(712, 360);
    isLed = false;
    click(712, 360);
    notch(712, 360);
    expect(spots()).toEqual([[0.1, 0]]);
  });
});

describe('a key', () => {
  test('keys used by a text composition or already handled leave the picture alone', () => {
    send('keydown', { key: 'Enter', target: null, isComposing: true });
    send('keydown', { key: 'Escape', target: null, defaultPrevented: true });
    expect([did, isKept]).toEqual([[], false]);
  });

  test.for([
    ['+', { zoom: Math.SQRT1_2 }],
    ['=', { zoom: Math.SQRT1_2 }],
    ['-', { zoom: Math.SQRT2 }],
    ['_', { zoom: Math.SQRT2 }],
    ['ArrowRight', { turn: [-0.08, 0] }],
    ['ArrowLeft', { turn: [0.08, 0] }],
    ['ArrowUp', { turn: [0, -0.08] }],
    ['ArrowDown', { turn: [0, 0.08] }],
  ] as const)('%s lets the picture glide', ([key, glided]) => {
    send('keydown', { key, target: null });
    const [way] = glides;
    if (way && 'zoom' in way && 'zoom' in glided) expect(way.zoom).toBeCloseTo(glided.zoom, 12);
    else expect(way).toEqual(glided);
    expect([glides.length, isKept]).toEqual([1, true]);
  });

  test('that means nothing here is left to the browser', () => {
    send('keydown', { key: 'a', target: null });
    expect([glides, did, isKept]).toEqual([[], [], false]);
  });

  test('flies to what is picked, or lets go of it', () => {
    send('keydown', { key: 'Enter', target: null });
    send('keydown', { key: 'Escape', target: null });
    expect(did).toEqual(['fly', 'let go']);
  });

  test('stops time and lets it run on, once for each press', () => {
    send('keydown', { key: ' ', target: null });
    send('keydown', { key: ' ', target: null, repeat: true });
    expect(did).toEqual(['stop or go on']);
    expect(isKept).toBe(true);
  });

  test('asks for a place or a moment by its name, and a slash in a field is a slash', () => {
    const field = { closest: () => field };
    send('keydown', { key: '/', target: field });
    send('keydown', { key: 'k', target: field, altKey: true });
    expect([did, isKept]).toEqual([[], false]);
    send('keydown', { key: '/', target: null });
    send('keydown', { key: 'k', target: null, metaKey: true });
    send('keydown', { key: 'k', target: field, ctrlKey: true });
    expect([did, glides, isKept]).toEqual([['find', 'find', 'find'], [], true]);
  });

  test('in a field, or with one that belongs to the browser, does nothing to the picture', () => {
    const field = { closest: () => field };
    for (const key of ['+', 'ArrowUp', ' ', 'Enter', 'Escape']) {
      send('keydown', { key, target: field });
      send('keydown', { key, target: null, ctrlKey: true });
      send('keydown', { key, target: null, metaKey: true });
      send('keydown', { key, target: null, altKey: true });
    }
    expect([glides, did, isKept]).toEqual([[], [], false]);
  });
});
