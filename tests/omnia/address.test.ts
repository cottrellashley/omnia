import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addressOf, askedFor, keepAddress, linkAction } from '../../apps/omnia/address.ts';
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
let changed: (told?: { readonly newURL: string }) => void;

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
  vi.stubGlobal('addEventListener', (type: string, listener: (told: { newURL: string }) => void) => {
    if (type === 'hashchange') changed = (told = { newURL: location.href }) => listener(told);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('an address', () => {
  test('without a link asks for nothing', () => {
    for (const nothing of [PAGE, `${PAGE}#`]) {
      location.href = nothing;
      expect(askedFor()).toEqual({ view: undefined, theme: undefined });
    }
  });

  test('with the link of a view asks for that view', () => {
    for (const world of ['one', 'two'] as const) {
      const { firstView } = tinyWorld(world).release;
      location.href = addressOf(firstView, 'ink');
      expect(location.href).toBe(`${PAGE}#${linkOf(firstView)}&style=ink`);
      expect(askedFor()).toEqual({ view: { value: firstView }, theme: 'ink' });
    }
  });

  test('may name a theme without a view, and a view without a theme that there is', () => {
    location.href = `${PAGE}#style=diorama`;
    expect(askedFor()).toEqual({ view: undefined, theme: 'diorama' });
    for (const other of ['', '&style=', '&style=Ink', '&style=watercolour']) {
      location.href = `${PAGE}#${linkOf(VIEW)}${other}`;
      expect(askedFor()).toEqual({ view: { value: VIEW }, theme: undefined });
    }
  });

  test('with a link that is wrong says what is wrong', () => {
    location.href = `${PAGE}#${linkOf(VIEW).replace(/width=[^&]*/, 'width=wide')}`;
    expect(askedFor().view?.faults).toEqual([
      { path: ['width'], said: '"width" is "wide". Give metres, more than 0.' },
    ]);
  });

  test('links distinguish unmapped land from a deliberate fixed pin and infer older place links', () => {
    const place: View = { ...VIEW, angles: { ...VIEW.angles, ground: [10, 15] }, pin: { follows: 'place' } };
    const kept = keepAddress(() => {});
    for (const status of ['pending', 'unavailable', 'coordinates'] as const) {
      const tracking = status === 'coordinates' ? status : 'land';
      kept.write(place, 'ink', status);
      expect(location.href).toBe(addressOf(place, 'ink', status));
      expect(linkAction(askedFor())).toEqual({ open: place, tracking });
    }
    expect(linkAction(askedFor(addressOf(place, 'ink')))).toEqual({ open: place, tracking: 'coordinates' });
    const riding: View = { ...place, pin: { follows: 'place', rides: 'lid' } };
    expect(linkAction(askedFor(addressOf(riding, 'ink')))).toEqual({ open: riding, tracking: 'land' });
  });

  test('after a turn in space the policy can travel without a ground pin', () => {
    for (const tracking of ['land', 'coordinates'] as const) {
      expect(linkAction(askedFor(addressOf(VIEW, 'ink', tracking)))).toEqual({ open: VIEW, tracking });
    }
    expect(linkAction(askedFor(`${PAGE}#tracking=land&style=ink`))).toBeUndefined();
    expect(linkAction(askedFor(`${PAGE}#${linkOf(VIEW)}&tracking=pending`))).toEqual({ open: VIEW });
  });
});

describe('a kept address', () => {
  test('is written once for each view and each theme of it', () => {
    const kept = keepAddress(() => {});
    kept.write(VIEW, 'ink');
    kept.write(VIEW, 'ink');
    kept.write(wider(2), 'ink');
    kept.write(wider(2), 'survey');
    const addresses = [addressOf(VIEW, 'ink'), addressOf(wider(2), 'ink'), addressOf(wider(2), 'survey')];
    expect(written).toEqual(addresses);
  });

  test('opens the link that somebody puts there, and never the one that the page wrote', () => {
    const open = vi.fn();
    const kept = keepAddress(open);
    kept.write(VIEW, 'ink');
    changed();
    expect(open).not.toHaveBeenCalled();
    location.href = addressOf(wider(2), 'nocturne');
    changed();
    expect(open).toHaveBeenCalledExactlyOnceWith({ view: { value: wider(2) }, theme: 'nocturne' });
    location.href = PAGE;
    changed();
    expect(open).toHaveBeenLastCalledWith({ view: undefined, theme: undefined });
  });

  test('opens a link though the page writes over it before the browser tells of it', () => {
    const open = vi.fn();
    const kept = keepAddress(open);
    kept.write(VIEW, 'ink');
    const newURL = addressOf(wider(2), 'nocturne');
    location.href = newURL;
    kept.write(VIEW, 'ink');
    expect(location.href).toBe(addressOf(VIEW, 'ink'));
    changed({ newURL });
    expect(open).toHaveBeenCalledExactlyOnceWith({ view: { value: wider(2) }, theme: 'nocturne' });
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
