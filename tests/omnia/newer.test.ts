import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { openNewer } from '../../apps/omnia/newer.ts';
import type { Settled, Shown } from '../../engine/act/notices.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* When a page that stands open asks for the one of now, and when it gives way to that. The site is made up. */

const { firstView } = tinyWorld('one').release;

/** A tab with the page in it: somebody leaves it and comes back, or writes into a field. */
let tab: { hidden: boolean; activeElement: { matches: () => boolean } | null };
let comesBack: () => void;
/** How the site answers: whether it has another page by now. */
let site: { asked: number; hasNewer: boolean; answer: () => Promise<void> };
let opened: number;

beforeEach(() => {
  vi.useFakeTimers();
  tab = { hidden: false, activeElement: null };
  vi.stubGlobal('document', {
    get hidden() {
      return tab.hidden;
    },
    get activeElement() {
      return tab.activeElement;
    },
    addEventListener(what: string, listen: () => void) {
      expect(what).toBe('visibilitychange');
      comesBack = listen;
    },
  });
  site = { asked: 0, hasNewer: true, answer: () => Promise.resolve() };
  opened = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The page, and what tells it of a picture. */
function page(): (settled: Settled, width?: number) => void {
  const tell = openNewer(
    () => {
      opened += 1;
    },
    async () => {
      site.asked += 1;
      await site.answer();
      return site.hasNewer;
    },
  );
  return (settled, width = firstView.width) => tell({ settled, view: { ...firstView, width } } as Shown);
}

test('somebody who comes back to the tab gets the page of now, and one that is still the newest stays', async () => {
  const shows = page();
  shows('yes');
  site.hasNewer = false;
  comesBack();
  await vi.advanceTimersByTimeAsync(100_000);
  expect([site.asked, opened]).toEqual([1, 0]);

  site.hasNewer = true;
  tab.hidden = true;
  comesBack();
  await vi.advanceTimersByTimeAsync(100_000);
  expect([site.asked, opened]).toEqual([1, 0]);

  tab.hidden = false;
  comesBack();
  await vi.advanceTimersByTimeAsync(10);
  expect([site.asked, opened]).toEqual([2, 1]);
});

test('a picture that stands and does not get whole asks for the page of now, and any other does not', async () => {
  const shows = page();
  for (const settled of ['yes', 'on its way', 'time runs'] as const) {
    shows(settled);
    await vi.advanceTimersByTimeAsync(60_000);
  }
  // While the view moves, a coarse picture is followed by another one again and again.
  for (let at = 0; at < 60; at += 1) {
    shows('still coarse', 1000 + at);
    await vi.advanceTimersByTimeAsync(1000);
  }
  expect(site.asked).toBe(0);
  await vi.advanceTimersByTimeAsync(4000);
  expect([site.asked, opened]).toEqual([1, 1]);
});

test('a page whose first picture never comes asks as well', async () => {
  page();
  await vi.advanceTimersByTimeAsync(3000);
  expect(site.asked).toBe(0);
  await vi.advanceTimersByTimeAsync(2000);
  expect([site.asked, opened]).toEqual([1, 1]);
});

test('the site is not asked again and again while pictures stay coarse', async () => {
  const shows = page();
  site.hasNewer = false;
  for (let at = 0; at < 100; at += 1) {
    shows('still coarse', 1000 + at);
    await vi.advanceTimersByTimeAsync(6000);
  }
  expect(site.asked).toBeGreaterThan(10);
  expect(site.asked).toBeLessThanOrEqual(21);
  expect(opened).toBe(0);
});

test('nobody is taken away from where they are going, from time that runs, or from what they write', async () => {
  const shows = page();
  shows('time runs');
  comesBack();
  await vi.advanceTimersByTimeAsync(10);
  expect(site.asked).toBe(0);

  shows('yes');
  tab.activeElement = { matches: () => true };
  comesBack();
  await vi.advanceTimersByTimeAsync(10);
  expect(site.asked).toBe(0);

  tab.activeElement = null;
  site.answer = () => new Promise((then) => setTimeout(then, 500));
  comesBack();
  await vi.advanceTimersByTimeAsync(200);
  shows('yes', 2 * firstView.width);
  await vi.advanceTimersByTimeAsync(5000);
  expect([site.asked, opened]).toEqual([1, 0]);
});
