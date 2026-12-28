import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addressOf, askedFor, keepAddress } from '../../apps/omnia/address.ts';
import { onceStill } from '../../apps/omnia/still.ts';
import { linkOf } from '../../contract/link.ts';
import type { View } from '../../contract/view.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* How the address and the view keep together. The browser is made up. */

const PAGE = 'https://omnia.example/omnia/?world=one';
const VIEW = tinyWorld('one').release.firstView;
const wider = (times: number): View => ({ ...VIEW, width: VIEW.width * times });

let location: { href: string; readonly hash: string };
/** Every address that the page wrote. */
let written: string[];
let changed: () => void;

beforeEach(() => {
  written = [];
  location = {
    href: PAGE,
    get hash() {
      return new URL(this.href).hash;
    },
  };
  vi.stubGlobal('location', location);
  vi.stubGlobal('history', {
    state: null,
    replaceState(_: unknown, __: string, href: string) {
      written.push(href);
      location.href = href;
    },
  });
  vi.stubGlobal('addEventListener', (type: string, listener: () => void) => {
    if (type === 'hashchange') changed = listener;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('an address', () => {
  test('without a link asks for nothing', () => {
    expect(askedFor()).toBeUndefined();
    location.href = `${PAGE}#`;
    expect(askedFor()).toBeUndefined();
  });

  test('with the link of a view asks for that view', () => {
    for (const world of ['one', 'two'] as const) {
      const { firstView } = tinyWorld(world).release;
      location.href = addressOf(firstView);
      expect(location.href).toBe(`${PAGE}#${linkOf(firstView)}`);
      expect(askedFor()).toEqual({ value: firstView });
    }
  });

  test('with a link that is wrong says what is wrong', () => {
    location.href = `${PAGE}#${linkOf(VIEW).replace(/width=[^&]*/, 'width=wide')}`;
    expect(askedFor()?.faults).toEqual([
      { path: ['width'], said: '"width" is "wide". Give metres, more than 0.' },
    ]);
  });
});

describe('a kept address', () => {
  test('is written once for each view', () => {
    const kept = keepAddress(() => {});
    kept.write(VIEW);
    kept.write(VIEW);
    kept.write(wider(2));
    expect(written).toEqual([addressOf(VIEW), addressOf(wider(2))]);
  });

  test('opens the link that somebody puts there, and never the one that the page wrote', () => {
    const open = vi.fn();
    const kept = keepAddress(open);
    kept.write(VIEW);
    changed();
    expect(open).not.toHaveBeenCalled();
    location.href = addressOf(wider(2));
    changed();
    expect(open).toHaveBeenCalledExactlyOnceWith({ value: wider(2) });
    location.href = PAGE;
    changed();
    expect(open).toHaveBeenCalledOnce();
  });
});

describe('a picture', () => {
  const shown = (width: number, settled: Shown['settled'] = 'yes') => {
    return { view: { ...VIEW, width }, settled } as Shown;
  };

  test('counts as still once it is settled and has stood for a moment', () => {
    vi.useFakeTimers();
    const then = vi.fn();
    const next = onceStill(then);
    // A hand that goes on zooming leaves a settled picture every so often.
    for (let width = 1; width <= 50; width += 1) {
      next(shown(width));
      vi.advanceTimersByTime(100);
    }
    expect(then).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(then).toHaveBeenCalledExactlyOnceWith(shown(50));
  });

  test('never counts as still while it is not settled', () => {
    vi.useFakeTimers();
    const then = vi.fn();
    const next = onceStill(then);
    next(shown(1));
    for (const settled of ['time runs', 'still coarse', 'not here yet'] as const) {
      next(shown(1, settled));
      vi.advanceTimersByTime(10_000);
    }
    expect(then).not.toHaveBeenCalled();
  });
});
