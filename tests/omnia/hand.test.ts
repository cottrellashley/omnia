import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { doublingsOf, followHands } from '../../apps/omnia/hand.ts';
import type { Action } from '../../engine/act/actions.ts';

/* What a hand on the picture asks for. The place, its events and the refreshes of the screen are made up. */

/** A picture whose short side is 720 pixels. */
const [ACROSS, DOWN] = [1280, 720];

let actions: Action[];
let stops: number;
/** Whether the browser was kept from doing what it does by itself. */
let isKept: boolean;
let now: number;
let hear: Map<string, (event: never) => void>;
let refreshes: ((now: number) => void)[];

beforeEach(() => {
  [actions, stops, isKept, now, hear, refreshes] = [[], 0, false, 1000, new Map(), []];
  const addEventListener = (type: string, listener: (event: never) => void) => hear.set(type, listener);
  vi.stubGlobal('addEventListener', addEventListener);
  vi.stubGlobal('requestAnimationFrame', (turn: (now: number) => void) => refreshes.push(turn));
  const place = { addEventListener, setPointerCapture() {}, clientWidth: ACROSS, clientHeight: DOWN };
  followHands(place as unknown as HTMLElement, {
    act: (action) => actions.push(action),
    stopOrGoOn: () => {
      stops += 1;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

function send(type: string, event: object): void {
  const given = { preventDefault: () => (isKept = true), ctrlKey: false, metaKey: false, altKey: false };
  hear.get(type)?.({ ...given, ...event } as never);
}

function pointer(type: 'down' | 'move' | 'up', clientX: number, clientY: number, pointerId = 1): void {
  send(`pointer${type}`, { clientX, clientY, pointerId, button: 0 });
}

/** Lets the screen refresh until nothing is left to do. Gives the actions of each refresh. */
function untilStill(hertz = 60): Action[][] {
  const each: Action[][] = [];
  while (refreshes.length > 0 && each.length < 1000) {
    now += 1000 / hertz;
    actions = [];
    for (const turn of refreshes.splice(0)) turn(now);
    each.push(actions);
  }
  return each;
}

/** How many times some zooms double the width, all together. */
function doubled(zooms: readonly Action[]): number {
  return zooms.reduce((sum, action) => sum + ('zoom' in action ? Math.log2(action.zoom) : 0), 0);
}

/** How far some turns go, all together. */
function turned(turns: readonly Action[]): [right: number, up: number] {
  const ways = turns.flatMap((action) => ('turn' in action ? [action.turn] : []));
  return [ways.reduce((sum, [right]) => sum + right, 0), ways.reduce((sum, [, up]) => sum + up, 0)];
}

describe('a pointer', () => {
  test('turns by as far as it goes, in widths of the picture', () => {
    pointer('down', 100, 300);
    pointer('move', 172, 300);
    pointer('move', 172, 120);
    expect(actions).toEqual([{ turn: [0.1, 0] }, { turn: [0, 0.25] }]);
  });

  test('does nothing before it is down, after it is up, or while it stays', () => {
    pointer('move', 10, 10);
    pointer('down', 100, 300);
    pointer('move', 100, 300);
    pointer('up', 100, 300);
    pointer('move', 200, 300);
    expect(actions).toEqual([]);
  });

  test('and another one pinch, and what lies between them stays between them', () => {
    pointer('down', 100, 300, 1);
    pointer('down', 200, 300, 2);
    pointer('move', 300, 300, 2);
    pointer('move', 0, 300, 1);
    expect(actions).toEqual([{ zoom: 0.5 }, { zoom: 200 / 300 }]);
  });

  test('turns again once the other one is up', () => {
    pointer('down', 100, 300, 1);
    pointer('down', 200, 300, 2);
    pointer('up', 200, 300, 2);
    pointer('move', 100, 228, 1);
    expect(actions).toEqual([{ turn: [0, 0.1] }]);
  });
});

describe('a wheel', () => {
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

  test.for([60, 120])('spreads a notch over some refreshes of a screen of %i', (hertz) => {
    send('wheel', { deltaY: 120, deltaMode: 0 });
    expect(actions).toEqual([]);
    const each = untilStill(hertz);
    expect(2 ** doubled(each.flat())).toBeCloseTo(Math.exp(0.000477 * 120), 10);
    // Each step is smaller than the one before it. The last one takes what is left, which nobody sees.
    const steps = each.map(doubled);
    const last = steps.pop();
    expect(steps.every((step, at) => step > 0 && step < (steps[at - 1] ?? 1))).toBe(true);
    expect(last).toBeLessThan(1e-3);
    // No step is a jump, and before anybody waits for it, it is over.
    expect(steps[0]).toBeLessThan(0.15);
    expect(each.length / hertz).toBeLessThan(0.4);
    expect(isKept).toBe(true);
  });

  test('adds what comes while a notch is still being done', () => {
    send('wheel', { deltaY: 120, deltaMode: 0 });
    for (const turn of refreshes.splice(0)) turn(now);
    send('wheel', { deltaY: -120, deltaMode: 0 });
    expect(refreshes.length).toBe(1);
    const all = [...actions, ...untilStill().flat()];
    expect(doubled(all)).toBeCloseTo(0, 10);
  });
});

describe('a key', () => {
  const nothing = { doublings: 0, way: [0, 0] };
  test.for([
    ['+', { doublings: -0.5, way: [0, 0] }],
    ['=', { doublings: -0.5, way: [0, 0] }],
    ['-', { doublings: 0.5, way: [0, 0] }],
    ['ArrowRight', { doublings: 0, way: [-0.08, 0] }],
    ['ArrowLeft', { doublings: 0, way: [0.08, 0] }],
    ['ArrowUp', { doublings: 0, way: [0, -0.08] }],
    ['ArrowDown', { doublings: 0, way: [0, 0.08] }],
    ['a', nothing],
  ] as const)('%s moves the picture, a little at each refresh', ([key, { doublings, way }]) => {
    send('keydown', { key, target: null });
    const all = untilStill().flat();
    expect(doubled(all)).toBeCloseTo(doublings, 10);
    const [right, up] = turned(all);
    expect(right).toBeCloseTo(way[0], 10);
    expect(up).toBeCloseTo(way[1], 10);
    expect(isKept).toBe(key !== 'a');
  });

  test('stops time and lets it run on, once for each press', () => {
    send('keydown', { key: ' ', target: null });
    send('keydown', { key: ' ', target: null, repeat: true });
    expect(stops).toBe(1);
    expect(isKept).toBe(true);
  });

  test('in a field, or with one that belongs to the browser, does nothing to the picture', () => {
    const field = { closest: () => field };
    for (const key of ['+', 'ArrowUp', ' ']) {
      send('keydown', { key, target: field });
      send('keydown', { key, target: null, ctrlKey: true });
      send('keydown', { key, target: null, metaKey: true });
      send('keydown', { key, target: null, altKey: true });
    }
    expect([untilStill(), stops, isKept]).toEqual([[], 0, false]);
  });
});
