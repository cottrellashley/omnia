import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { type Mode, placement, STACK_AT } from '../../apps/omnia/pages/placement.ts';

/** Just the events of a title bar, its controls and the eight grips around the window. */
class Place {
  dataset: Record<string, string> = {};
  style = { left: '', top: '', width: '', height: '' };
  children: Place[] = [];
  captured?: number;
  control = false;
  private handlers = new Map<string, (event: never) => void>();

  append(child: Place) {
    this.children.push(child);
  }
  closest() {
    return this.control ? this : null;
  }
  setPointerCapture(id: number) {
    this.captured = id;
  }
  setAttribute() {}
  focus() {}
  addEventListener(type: string, listener: (event: never) => void) {
    this.handlers.set(type, listener);
  }
  send(type: string, fields: object = {}) {
    const preventDefault = vi.fn();
    this.handlers.get(type)?.({
      target: this,
      pointerId: 1,
      isPrimary: true,
      button: 0,
      clientX: 500,
      clientY: 40,
      preventDefault,
      stopPropagation() {},
      ...fields,
    } as never);
    return preventDefault.mock.calls.length > 0;
  }
}

const screen = (width: number, height: number) => {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
};

beforeEach(() => {
  screen(1200, 800);
  vi.stubGlobal('Element', Place);
  vi.stubGlobal('document', { createElement: () => new Place() });
});
afterEach(() => vi.unstubAllGlobals());

function opened(menuHeight?: (width: number) => number) {
  const host = new Place();
  const title = new Place();
  const modes: Mode[] = [];
  const element = (place: Place) => place as unknown as HTMLElement;
  const window = placement(element(host), element(title), (mode) => modes.push(mode), menuHeight);
  const box = () => Object.values(host.style).map(Number.parseFloat);
  const grip = (edge: string) => host.children.find((child) => child.dataset.edge === edge) as Place;
  const move = (x: number, y: number, pointerId = 1) =>
    host.send('pointermove', { clientX: 500 + x, clientY: 40 + y, pointerId });
  return { ...window, host, title, modes, box, grip, move };
}

test('the halves share the screen across or down, and full leaves no gutter', () => {
  const site = opened();
  expect(site.box()).toEqual([128, 382, 944, 384]);
  expect(site.host.dataset.mode).toBe('tile');
  site.set('right');
  expect(site.box()).toEqual([604, 8, 588, 784]);
  expect(site.host.dataset.mode).toBe('right');
  site.set('left');
  expect(site.box()).toEqual([8, 8, 588, 784]);
  screen(STACK_AT, 800);
  site.resize();
  expect(site.box()).toEqual([8, 8, 338, 784]);
  screen(390, 800);
  site.resize();
  expect(site.box()).toEqual([8, 8, 374, 388]);
  site.set('right');
  expect(site.box()).toEqual([8, 404, 374, 388]);
  site.title.send('dblclick');
  expect(site.box()).toEqual([0, 0, 390, 800]);
  site.title.send('dblclick');
  expect(site.modes).toEqual(['tile', 'right', 'left', 'right', 'full', 'right']);
});

test('Home and the workspace share a bottom edge on desktop and keep explicit docking on a phone', () => {
  const site = opened();
  site.host.dataset.home = '';
  site.resize();
  expect(site.box()).toEqual([128, 602, 944, 164]);
  delete site.host.dataset.home;
  site.resize();
  expect(site.box()).toEqual([128, 382, 944, 384]);
  screen(390, 844);
  site.host.dataset.home = '';
  site.resize();
  expect(site.box()).toEqual([8, 566, 374, 222]);
  site.set('left');
  expect(site.box()).toEqual([8, 8, 374, 410]);
  delete site.host.dataset.home;
  site.resize();
  expect(site.box()).toEqual([8, 8, 374, 410]);
});

test('a Home menu grows towards the top and keeps docking and the world in place', () => {
  const site = opened((width) => (width < 400 ? 350 : 240));
  site.host.dataset.home = '';
  site.resize();
  expect(site.box()).toEqual([128, 526, 944, 240]);
  screen(390, 844);
  site.resize();
  expect(site.box()).toEqual([8, 438, 374, 350]);
  site.set('right');
  expect(site.box()).toEqual([8, 426, 374, 410]);
  site.expand();
  expect(site.box()).toEqual([0, 0, 390, 844]);
  site.expand();
  expect(site.box()).toEqual([8, 426, 374, 410]);
});

test('the compact page shares the height on a portrait phone and uses a side in landscape', () => {
  const site = opened();
  screen(390, 844);
  site.resize();
  expect(site.box()).toEqual([8, 426, 374, 410]);
  screen(667, 188);
  site.resize();
  expect(site.box()).toEqual([8, 8, 321.5, 172]);
});

test('only a drag of the title releases the window, and another finger cannot take it', () => {
  const { host, title, mode, move, box, set } = opened();
  set('right');
  const button = new Place();
  button.control = true;
  title.send('dblclick', { target: button });
  title.send('pointerdown', { target: button });
  title.send('pointerdown', { button: 2 });
  expect(title.captured).toBeUndefined();
  title.send('pointerdown', { pointerType: 'touch', clientX: 800 });
  expect(title.captured).toBe(1);
  move(302, 1);
  move(-500, 30, 2);
  expect(mode()).toBe('right');
  move(-1000, -500);
  expect(host.dataset.dragging).toBe('move');
  expect(mode()).toBe('free');
  expect(box().slice(0, 2)).toEqual([0, 0]);
  host.send('pointercancel', { pointerId: 2 });
  move(3000, 2000);
  expect(box()).toEqual([384, 176, 816, 624]);
  host.send('lostpointercapture');
  move(0, 0);
  expect(host.dataset.dragging).toBeUndefined();
  expect(box()).toEqual([384, 176, 816, 624]);
});

test.each(['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'])(
  'the %s grip leaves the opposite edges in place',
  (edge) => {
    const site = opened();
    site.set('free');
    expect(site.host.children).toHaveLength(8);
    site.grip(edge).send('pointerdown');
    site.move(40, 30);
    expect(site.host.dataset.dragging).toBe('resize');
    const west = edge.includes('w') ? 40 : 0;
    const north = edge.includes('n') ? 30 : 0;
    expect(site.box()).toEqual([
      192 + west,
      88 + north,
      816 - west + (edge.includes('e') ? 40 : 0),
      624 - north + (edge.includes('s') ? 30 : 0),
    ]);
  },
);

test('a corner can undock a half, but cannot cross the other corner or lose the title', () => {
  const site = opened();
  site.set('right');
  site.grip('nw').send('pointerdown');
  site.move(5000, 5000);
  site.host.send('pointerup');
  expect(site.mode()).toBe('free');
  expect(site.box()).toEqual([872, 552, 320, 240]);
  site.set('full');
  site.title.send('dblclick');
  screen(270, 210);
  site.resize();
  expect(site.box()).toEqual([0, 0, 270, 210]);
  screen(1200, 800);
  site.resize();
  expect(site.box()).toEqual([872, 552, 320, 240]);
});

test('only arrows on the free title move it, and Shift changes its size', () => {
  const site = opened();
  const key = (key: string, fields = {}) => site.title.send('keydown', { key, ...fields });
  expect(key('ArrowRight')).toBe(false);
  site.set('free');
  expect(key('ArrowDown', { target: new Place() })).toBe(false);
  expect(key('ArrowLeft', { altKey: true })).toBe(false);
  expect(key('ArrowRight')).toBe(true);
  expect(key('ArrowUp')).toBe(true);
  expect(key('ArrowLeft', { shiftKey: true })).toBe(true);
  expect(key('ArrowDown', { shiftKey: true })).toBe(true);
  expect(site.box()).toEqual([208, 72, 800, 640]);
});

test('a fresh window remembers the last side and free position even after an unreadable choice', () => {
  let saved = 'bad';
  vi.stubGlobal('localStorage', {
    getItem: () => saved,
    setItem: (_: string, next: string) => {
      saved = next;
    },
  });
  const site = opened();
  expect(site.mode()).toBe('tile');
  site.grip('w').send('pointerdown');
  site.move(-140, 0);
  site.host.send('pointerup');
  const free = site.box();
  site.set('left');
  const again = opened();
  expect(again.mode()).toBe('left');
  again.set('free');
  expect(again.box()).toEqual(free);
});

test('a browser that refuses storage still keeps the free window between openings', () => {
  const denied = () => {
    throw new Error('Storage is off');
  };
  vi.stubGlobal('localStorage', { getItem: denied, setItem: denied });
  const site = opened();
  site.set('free');
  const first = site.box();
  screen(1600, 1000);
  site.resize();
  expect(site.box()).toEqual(first);
  site.set('right');
  site.set('free');
  expect(site.box()).toEqual(first);
  expect(site.modes).toEqual(['tile', 'free', 'right', 'free']);
});
