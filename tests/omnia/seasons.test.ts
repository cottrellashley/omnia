import { afterEach, expect, test, vi } from 'vitest';
import { seasons } from '../../apps/omnia/pages/seasons.ts';

/** The figure only writes text and attributes and listens for clicks and changes. */
class Mark extends EventTarget {
  valueAsNumber = 0;
  textContent = '';
  attributes = new Map<string, string>();
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
  }
  toggleAttribute() {}
}

afterEach(() => vi.unstubAllGlobals());

function figure(start?: number) {
  const stops = Array.from({ length: 5 }, () => new Mark());
  const marks = new Map<string, Mark>();
  const part = (name: string) => {
    const mark = marks.get(name) ?? new Mark();
    marks.set(name, mark);
    return mark;
  };
  vi.stubGlobal('document', {
    createElement: () => ({ querySelector: part, querySelectorAll: () => stops }),
    removeEventListener() {},
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      disconnect() {}
    },
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const remember = vi.fn();
  const { innerHTML } = seasons(start, remember);
  const range = part('input');
  const words = () => range.attributes.get('aria-valuetext');
  const sun = () => Number(part('.season-noon').attributes.get('cy'));
  return { range, words, sun, stops, remember, innerHTML };
}

test('June opens with the overhead Sun north of the equator and a named slider and play button', () => {
  const page = figure();
  expect(page.innerHTML).toContain('aria-label="Earth’s position in its orbit"');
  expect(page.innerHTML).toContain('aria-label="Play one year"');
  expect(page.range.valueAsNumber).toBe(90);
  expect(page.words()).toMatch(/June solstice.*23\.4° N.*Northern Hemisphere has longer days/);
  expect(page.sun()).toBeLessThan(0);
});

test('both equinoxes put the Sun on the equator and December reverses the lit hemisphere', () => {
  const page = figure();
  for (const [index, season] of [
    [0, 'March'],
    [2, 'September'],
    [4, 'March'],
  ] as const) {
    page.stops[index]?.dispatchEvent(new Event('click'));
    expect(page.range.valueAsNumber).toBe(index * 90);
    expect(page.words()).toContain(`${season} equinox`);
    expect(page.words()).toContain('the equator');
    expect(page.sun()).toBeCloseTo(0);
  }
  page.stops[3]?.dispatchEvent(new Event('click'));
  expect(page.words()).toMatch(/December solstice.*23\.4° S.*Southern Hemisphere has longer days/);
  expect(page.sun()).toBeGreaterThan(0);
  expect(page.remember).toHaveBeenLastCalledWith(270);
});

test('scrubbing between seasons remembers the position for the next opening', () => {
  const page = figure();
  page.range.valueAsNumber = 45;
  page.range.dispatchEvent(new Event('input'));
  expect(page.words()).toContain('16.3° N');
  expect(page.remember).toHaveBeenLastCalledWith(45);
  const reopened = figure(45);
  expect(reopened.range.valueAsNumber).toBe(45);
  expect(reopened.words()).toBe(page.words());
});
