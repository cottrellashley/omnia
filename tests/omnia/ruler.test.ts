import { expect, test, vi } from 'vitest';
import { makeRuler, shareOfWidth, stepAt, widthAtShare } from '../../apps/omnia/ruler.ts';
import { goalOf, stepsHere } from '../../apps/omnia/steps.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Around } from '../../engine/act/notices.ts';
import { WINDOW } from '../brain/views.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* The ruler of sizes: where a width stands on it, and which step on the way to a thing a width belongs to. */

const RULER = { smallest: 1.6e-35, largest: 8.8e26 };

test('the widest stands at the top of the ruler, and the Planck length at its foot', () => {
  expect([shareOfWidth(RULER, 8.8e26), shareOfWidth(RULER, 1.6e-35)]).toEqual([0, 1]);
  expect([shareOfWidth(RULER, 1e30), shareOfWidth(RULER, 1e-40)]).toEqual([0, 1]);
  expect(widthAtShare(RULER, 0)).toBe(8.8e26);
  expect(widthAtShare(RULER, 1) / 1.6e-35).toBeCloseTo(1, 12);
  expect(widthAtShare(RULER, -1)).toBe(8.8e26);
});

test('each doubling has the same room on it, and a place on it gives its width again', () => {
  const doubling = shareOfWidth(RULER, 1) - shareOfWidth(RULER, 2);
  for (let power = -34; power < 26; power += 1.7) {
    const width = 10 ** power;
    expect(shareOfWidth(RULER, width) - shareOfWidth(RULER, 2 * width)).toBeCloseTo(doubling, 12);
    expect(widthAtShare(RULER, shareOfWidth(RULER, width)) / width).toBeCloseTo(1, 10);
  }
});

test('a width belongs to the step that shows as wide a stretch, or nearly', () => {
  const steps = [
    ['The visible universe', 8.8e26],
    ['The Milky Way', 6.3e20],
    ['The Solar System', 1.5e13],
    ['The Earth', 2.2e7],
  ] as const;
  const around = steps.map(([name, width]) => ({ thing: `block:made/${name}`, name, width }));
  for (const [name, width] of steps) {
    for (const times of [0.05, 1, 20]) expect(stepAt(around, width * times)?.name).toBe(name);
  }
  // Half of the way between two of them, counted in doublings.
  const half = Math.sqrt(6.3e20 * 1.5e13);
  expect([stepAt(around, half * 1.01)?.name, stepAt(around, half / 1.01)?.name]).toEqual([
    'The Milky Way',
    'The Solar System',
  ]);
  expect(stepAt(around, 1e-20)?.name).toBe('The Earth');
  expect(stepAt([], 1)).toBeUndefined();
});

test('a town on the other side of the globe is no step of the picture, and a click flies to the town itself', () => {
  const globe: Around = { thing: 'block:made/earth', name: 'The Earth', width: 2.2e7 };
  const town: Around = { thing: 'block:made/town', name: 'The town', width: 2.3e4 };
  expect(stepAt([globe, town], 2e4)?.name).toBe('The town');
  expect(goalOf(town)).toEqual({ width: 2.3e4 });
  const elsewhere: Around = { ...town, isElsewhere: true };
  expect(stepAt([globe, elsewhere], 2e4)?.name).toBe('The Earth');
  expect(goalOf(elsewhere)).toEqual({ to: 'block:made/town' });
});

test('close journeys omit remote ground suggestions and keep steps in space', () => {
  const steps: Around[] = [
    { thing: 'block:made/moon', name: 'Moon', width: 4e6, isElsewhere: true },
    { thing: 'block:made/town', name: 'Town', width: 1e4, isOnGround: true, isElsewhere: true },
    { thing: 'block:made/bay', name: 'Bay', width: 1e4, isOnGround: true },
  ];
  expect(stepsHere(steps, true).map((step) => step.name)).toEqual(['Moon', 'Bay']);
  expect(stepsHere(steps, false)).toBe(steps);
});

test('the ruler offers only reachable zooms while the whole expands and restores ordinary travel at the opening', () => {
  class Control extends EventTarget {
    clientHeight = 300;
    disabled = false;
    style = { top: '' };
    textContent = '';
    classList = { toggle() {} };
    attributes = new Map<string, string>();
    children: Control[] = [];
    get childElementCount() {
      return this.children.length;
    }
    get lastElementChild() {
      return { remove: () => this.children.pop() };
    }
    append(item: Control) {
      this.children.push(item);
    }
    setPointerCapture() {}
    setAttribute(name: string, value: string) {
      this.attributes.set(name, value);
    }
    getAttribute(name: string) {
      return this.attributes.get(name);
    }
    getBoundingClientRect() {
      return { top: 0, height: this.clientHeight };
    }
  }
  const items = new Map<string, Control>();
  const get = (id: string) => {
    const control = items.get(id) ?? new Control();
    items.set(id, control);
    return control;
  };
  vi.stubGlobal('document', { getElementById: get, createElement: () => new Control() });
  try {
    const sent: Action[] = [];
    const ruler = makeRuler((action) => sent.push(action));
    ruler.opened(RULER);
    const line = get('ruler');
    const marks = () => get('ruler-marks').children.map((x) => x.textContent);
    const ends = () => [get('closer').disabled, get('further').disabled];
    const { firstView } = tinyWorld('one').release;
    const show = (width: number, largest?: number) =>
      ruler.shown({
        view: { ...firstView, width },
        picture: 1,
        quality: WINDOW.quality,
        names: [],
        done: [],
        chosen: { state: 'there', about: firstView.chosen },
        pace: STILL,
        settled: 'yes',
        around: [{ name: 'Whole', thing: 'block:made/whole', width }],
        ...(largest && { wholeRuler: { largest, smallest: largest / 8 } }),
      });
    show(800, 800);
    expect(get('side').getAttribute('data-whole')).toBe('true');
    expect(marks()).toEqual(['1×', '2×', '4×', '8×']);
    expect(ends()).toEqual([false, true]);
    expect(get('ruler-steps').children).toHaveLength(0);
    show(400, 800);
    expect(get('width-here').style.top).toBe('33.333%');
    expect(line.getAttribute('aria-valuetext')).toBe('2× · 400 m');
    line.dispatchEvent(Object.assign(new Event('pointerdown'), { button: 0, clientY: 200 }));
    show(800, 1600);
    line.dispatchEvent(Object.assign(new Event('pointerup'), { clientY: 200 }));
    for (const key of ['End', 'Home']) line.dispatchEvent(Object.assign(new Event('keydown'), { key }));
    expect(sent).toEqual([{ fly: { width: 400 } }, { fly: { width: 200 } }, { fly: { width: 1600 } }]);
    show(200.0000000000001, 1600);
    expect(ends()).toEqual([true, false]);
    expect(line.getAttribute('aria-valuenow')).toBe('0.00');
    show(200);
    expect(ends()).toEqual([false, false]);
    expect(get('side').getAttribute('data-whole')).toBe('false');
    expect(marks()).toContain('1 m');
    expect(marks()).not.toContain('2×');
    expect(get('ruler-steps').children).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
