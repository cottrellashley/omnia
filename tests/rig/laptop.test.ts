import { afterEach, describe, expect, test, vi } from 'vitest';
import { lengthOf, soonestOf } from '../../apps/rig/machine.ts';
import { changedRhythm, isOnBattery, tooSmall, watchOver, wrongRhythm } from '../../apps/rig/watch.ts';
import { everyFor } from '../../engine/run/loop.ts';
import { randomWholes } from '../random.ts';

/* What the rig sees of the laptop round the numbers. */

afterEach(() => vi.unstubAllGlobals());

describe('the rhythm of the screen', () => {
  test.for([
    { hertz: 60, every: 1, pictures: 60 },
    { hertz: 59.94, every: 1, pictures: 60 },
    { hertz: 120, every: 2, pictures: 60 },
    { hertz: 119.88, every: 2, pictures: 60 },
    { hertz: 240, every: 4, pictures: 60 },
    { hertz: 144, every: 2, pictures: 72 },
    { hertz: 75, every: 1, pictures: 75 },
    { hertz: 48, every: 1, pictures: 48 },
    { hertz: 30, every: 1, pictures: 30 },
  ])('at $hertz refreshes a second gives about $pictures pictures', ({ hertz, every, pictures }) => {
    const refresh = 1000 / hertz;
    expect(everyFor(refresh)).toBe(every);
    // The limits are for 60 pictures a second, and a run at any other rhythm is told what to do about it.
    const wrong = wrongRhythm({ refresh, every });
    if (pictures === 60) expect(wrong).toBeUndefined();
    else {
      expect(wrong).toContain(`This screen shows ${pictures} pictures a second, and the limits are for 60.`);
      expect(wrong).toContain(pictures < 60 ? 'Plug it in' : 'Set the screen to 60 refreshes');
    }
  });

  test('is found where the clock is coarse and the browser leaves refreshes out', () => {
    const random = randomWholes(11n);
    for (const hertz of [60, 59.94, 75, 120, 144]) {
      for (let round = 0; round < 20; round += 1) {
        const refresh = 1000 / hertz;
        const start = random(0, 1_000_000) / 7;
        const turns = Array.from({ length: 121 }, (_, turn) => turn).filter(
          (turn) => turn % 120 === 0 || random(0, 20) > 0,
        );
        const instants = turns.map((turn) => Math.floor(10 * (start + turn * refresh)) / 10);
        // The clock is rounded once at each end of 120 refreshes.
        expect(Math.abs(lengthOf(instants) - refresh)).toBeLessThan(0.2 / 120);
      }
    }
  });

  test('that changes during a run is told', () => {
    expect(changedRhythm({ refresh: 16.667 }, { refresh: 16.7 })).toBeUndefined();
    expect(changedRhythm({ refresh: 16.667 }, { refresh: 33.333 })).toBe(
      'The screen refreshed 60 times a second at the start of the run, and 30 times at its end.',
    );
  });
});

test.for([
  // Chrome rounds an instant at which something was shown up to 4 ms.
  { hertz: 60, refreshes: 1, took: [17, 18, 19, 20, 20.5] },
  { hertz: 60, refreshes: 2, took: [33.4, 34, 35, 36, 37] },
  { hertz: 60, refreshes: 3, took: [51, 52, 53, 190] },
  { hertz: 120, refreshes: 1, took: [12.4, 12.6, 12.7] },
  { hertz: 60, refreshes: 1, took: [2, 3, 4] },
])('at $hertz a second, words seen after $took ms were seen after $refreshes refreshes', (one) => {
  expect(soonestOf(one.took, 1000 / one.hertz)).toBe(one.refreshes);
});

test('a page that covers less of the screen than nine tenths draws too few pixels', () => {
  const whole = { width: 1280, height: 800 };
  expect(tooSmall(whole, whole)).toBeUndefined();
  // A menu at the top may stay.
  expect(tooSmall({ width: 1280, height: 740 }, whole)).toBeUndefined();
  expect(tooSmall({ width: 1280, height: 700 }, whole)).toContain('The page did not fill the screen');
});

describe('the watch over a run', () => {
  /** A page and a battery that a test can change. */
  function pretend(isCharging: boolean | undefined) {
    const page = Object.assign(new EventTarget(), { hidden: false });
    const battery = Object.assign(new EventTarget(), { charging: isCharging });
    const window = new EventTarget();
    vi.stubGlobal('document', page);
    vi.stubGlobal('navigator', isCharging === undefined ? {} : { getBattery: async () => battery });
    vi.stubGlobal('addEventListener', window.addEventListener.bind(window));
    return { page, battery, window };
  }
  const ON_BATTERY = 'The laptop ran on its battery, where it saves power. Plug it in.';

  test('sees nothing where nothing happens', async () => {
    pretend(true);
    expect([...(await watchOver()).seen]).toEqual([]);
  });

  test.for([true, undefined])(
    'sees what goes wrong on the way, each once: battery %s',
    async (isCharging) => {
      const { page, battery, window } = pretend(isCharging);
      const { seen, stop } = await watchOver();
      for (const hidden of [true, false, true]) {
        page.hidden = hidden;
        page.dispatchEvent(new Event('visibilitychange'));
      }
      battery.charging = false;
      battery.dispatchEvent(new Event('chargingchange'));
      window.dispatchEvent(new Event('resize'));
      expect([...seen]).toEqual([
        'The page was out of sight for a while, and no picture is drawn there.',
        ...(isCharging ? [ON_BATTERY] : []),
        'The window changed its size during the run.',
      ]);
      stop();
    },
  );

  test('sees a laptop that is not plugged in from the start, and nothing after it was stopped', async () => {
    const { window } = pretend(false);
    const { seen, stop } = await watchOver();
    stop();
    window.dispatchEvent(new Event('resize'));
    expect([...seen]).toEqual([ON_BATTERY]);
  });

  test('takes no battery for one that is plugged in', () => {
    expect(isOnBattery(undefined)).toBe(false);
  });
});
