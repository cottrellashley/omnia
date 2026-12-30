import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addressOf, askedFor, keepAddress, linkAction } from '../../apps/omnia/address.ts';
import { onceStill } from '../../apps/omnia/still.ts';
import { linkOf } from '../../contract/link.ts';
import type { View } from '../../contract/view.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { asked, walk } from '../run/walk.ts';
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
      expect(linkAction(askedFor())).toEqual({ source: 'link', open: place, tracking });
    }
    expect(linkAction(askedFor(addressOf(place, 'ink')))).toEqual({
      source: 'link',
      open: place,
      tracking: 'coordinates',
    });
    const riding: View = { ...place, pin: { follows: 'place', rides: 'lid' } };
    expect(linkAction(askedFor(addressOf(riding, 'ink')))).toEqual({
      source: 'link',
      open: riding,
      tracking: 'land',
    });
  });

  test('after a turn in space the policy can travel without a ground pin', () => {
    for (const tracking of ['land', 'coordinates'] as const) {
      expect(linkAction(askedFor(addressOf(VIEW, 'ink', tracking)))).toEqual({
        source: 'link',
        open: VIEW,
        tracking,
      });
    }
    expect(linkAction(askedFor(`${PAGE}#tracking=land&style=ink`))).toBeUndefined();
    expect(linkAction(askedFor(`${PAGE}#${linkOf(VIEW)}&tracking=pending`))).toEqual({
      source: 'link',
      open: VIEW,
    });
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

test('a shared visit keeps the visible date separate from a waiting destination and preserves the site', () => {
  location.href = `${PAGE}&page=astronomy`;
  const visit = { ...VIEW, date: { day: -5000, nanoseconds: 10, finer: '000009' } };
  const intent = { view: wider(2), full: 6e26, tracking: 'land' as const };
  const open = vi.fn();
  const kept = keepAddress(open);
  kept.write(visit, 'nocturne', undefined, intent);
  expect(location.href).toBe(addressOf(visit, 'nocturne', undefined, intent));
  expect(new URL(location.href).searchParams.get('page')).toBe('astronomy');
  expect(askedFor()).toEqual({ view: { value: visit }, intent, theme: 'nocturne' });
  const old = location.href;
  kept.write(visit, 'ink');
  expect(askedFor().intent).toBeUndefined();
  changed({ newURL: old });
  expect(open).toHaveBeenCalledWith({ view: { value: visit }, intent, theme: 'nocturne' });
});

test('an old star address opens its parent, keeps the theme and exact instant, and can be shared before entry', () => {
  const tiny = tinyWorld('one');
  const root = 'block:one/all';
  const sun = 'block:one/sun';
  const system = 'block:one/system';
  const date = { ...VIEW.date, day: VIEW.date.day - 1, nanoseconds: 42, finer: '00001' };
  const navigation = { root, wholeUntil: date, distantBodies: [sun] };
  const world = { ...tiny, release: { ...tiny.release, navigation } };
  const stars = [-13, 77] as const;
  const old = { ...VIEW, chosen: sun, date, angles: { stars }, width: 200 };
  location.href = `${PAGE}#${linkOf(old)}&style=nocturne`;
  const link = askedFor();
  const action = linkAction(link);
  if (!action || !link.theme) throw new Error('No view and style were read.');
  const live = walk({ world });
  expect(live.next([asked(1, action)])).toMatchObject({ redirected: 'parent', refused: [] });
  expect(live.view).toMatchObject({ chosen: system, date, angles: { stars } });
  keepAddress(() => {}).write(live.view, link.theme);
  expect(askedFor()).toEqual({ view: { value: live.view }, theme: 'nocturne' });
  live.next([asked(2, { date: world.release.start })]);
  const waiting = live.now.dormant;
  if (!waiting) throw new Error('No destination waits.');
  keepAddress(() => {}).write(live.view, link.theme, undefined, { view: waiting.view });
  const cold = walk({ world });
  const resume = linkAction(askedFor());
  if (!resume) throw new Error('The waiting destination could not open.');
  expect(cold.next([asked(1, resume)]).refused).toEqual([]);
  expect(cold.view).toEqual(live.view);
  expect(cold.view.chosen).toBe(root);
  cold.next([asked(2, { date })]);
  expect(cold.view).toMatchObject({ chosen: system, date, angles: { stars } });
  expect(askedFor().theme).toBe('nocturne');
});
