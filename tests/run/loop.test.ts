import { afterEach, describe, expect, test, vi } from 'vitest';
import { everyFor, everyPicture, makePace, type Often, type PictureTime } from '../../engine/run/loop.ts';
import { randomWholes } from '../random.ts';

/* At which refreshes a picture is drawn. The screens are made up, and a refresh is only its instant. */

/** The instants at which pictures are drawn, out of those of some refreshes. */
function picturesAt(refreshes: readonly number[], often: Often = 'as a rule'): number[] {
  const isDue = makePace();
  return refreshes.filter((now) => isDue(now, often));
}

/** What time each of those pictures has. */
function timesAt(refreshes: readonly number[]): PictureTime[] {
  const timeAt = makePace();
  return refreshes.flatMap((now) => timeAt(now, 'as a rule') ?? []);
}

/** So many refreshes of a screen, from an instant on. */
function screen(hertz: number, count: number, from = 0): number[] {
  return Array.from({ length: count }, (_, at) => from + (1000 * at) / hertz);
}

/** How long each picture stood until the next one came, in refreshes. */
function stood(pictures: readonly number[], hertz: number): number[] {
  return pictures.slice(1).map((now, at) => Math.round(((now - (pictures[at] ?? 0)) * hertz) / 1000));
}

/** Refreshes after which a pace knows its screen. */
const SEEN = 100;

/** Of how many refreshes one shows a picture, as a rule and where the chip has time for more. */
const SCREENS = [
  { hertz: 60, every: 1, withRoom: 1 },
  { hertz: 59.94, every: 1, withRoom: 1 },
  { hertz: 75, every: 1, withRoom: 1 },
  { hertz: 100, every: 1, withRoom: 1 },
  { hertz: 120, every: 2, withRoom: 1 },
  { hertz: 119.88, every: 2, withRoom: 1 },
  { hertz: 144, every: 2, withRoom: 2 },
  { hertz: 165, every: 2, withRoom: 2 },
  { hertz: 240, every: 4, withRoom: 2 },
  { hertz: 48, every: 1, withRoom: 1 },
  { hertz: 30, every: 1, withRoom: 1 },
];

const CLOCKS = [
  { clock: 'an exact clock', read: (now: number) => now },
  { clock: 'a clock of whole milliseconds', read: Math.round },
];

describe.for(SCREENS)('a screen that refreshes $hertz times a second', ({ hertz, every, withRoom }) => {
  test('shows a picture at every refresh, or at every second or fourth, and never fewer than it can', () => {
    expect(everyFor(1000 / hertz)).toBe(every);
    expect(1000 / everyFor(1000 / hertz)).toBeGreaterThan(0);
    const seen = stood(picturesAt(screen(hertz, 400)), hertz);
    // The first refreshes do not tell yet how long one is.
    expect(new Set(seen.slice(2))).toEqual(new Set([every]));
  });

  test('shows half as many when that is asked for', () => {
    const seen = stood(picturesAt(screen(hertz, 400), 'half'), hertz);
    expect(new Set(seen.slice(2))).toEqual(new Set([2 * every]));
  });

  test('shows as many as it can up to 120 where the chip has time for them', () => {
    expect(everyFor(1000 / hertz, 'more')).toBe(withRoom);
    const seen = stood(picturesAt(screen(hertz, 400), 'more'), hertz);
    expect(new Set(seen.slice(2))).toEqual(new Set([withRoom]));
  });

  test('says how much time went by, however often it changes between them', () => {
    const random = randomWholes(66n);
    const timeAt = makePace();
    let [from, gone]: [number | undefined, number] = [undefined, 0];
    let often: Often = 'as a rule';
    for (const [at, now] of screen(hertz, 4000).entries()) {
      if (random(0, 50) === 0) often = (['half', 'as a rule', 'more'] as const)[random(0, 3)] ?? often;
      const time = timeAt(now, often);
      if (!time || at < SEEN) continue;
      if (from === undefined) from = now;
      else gone += time.passed / time.aSecond;
      // One picture may be on its way.
      expect(Math.abs(gone - (now - from) / 1000)).toBeLessThan((0.01 * (now - from)) / 1000 + 1 / 15);
    }
  });

  test('keeps its pace where the clock is coarse', () => {
    // Safari gives whole milliseconds.
    const seen = stood(picturesAt(screen(hertz, 400).map(Math.round)), hertz);
    expect(new Set(seen.slice(4))).toEqual(new Set([every]));
  });

  test('keeps its pace where the instants are a little off', () => {
    const random = randomWholes(64n);
    // Up to a fifth of a millisecond, to either side.
    const instants = screen(hertz, 4000).map((now) => now + random(-200, 201) / 1000);
    const seen = stood(picturesAt(instants), hertz);
    expect(new Set(seen.slice(4))).toEqual(new Set([every]));
  });

  test.for(CLOCKS)('says by $clock how many pictures a second there are', ({ read }) => {
    // After the first refreshes the count is found, and then it never changes.
    const times = timesAt(screen(hertz, 4000).map(read)).slice(SEEN);
    const counts = new Set(times.map(({ aSecond }) => aSecond));
    expect(counts.size).toBe(1);
    for (const count of counts) expect(Math.abs(count - hertz / every)).toBeLessThanOrEqual(1);
    expect(new Set(times.map(({ passed }) => passed))).toEqual(new Set([1]));
  });

  test.for(CLOCKS)('says by $clock how much time went by, where refreshes are left out', ({ read }) => {
    const random = randomWholes(65n);
    const refreshes = screen(hertz, 4000).filter((_, at) => at < SEEN || random(0, 20) > 0);
    const timeAt = makePace();
    let [from, passed, aSecond] = [0, 0, 60];
    for (const [at, now] of refreshes.map(read).entries()) {
      const time = timeAt(now, 'as a rule');
      if (time && at < SEEN) [from, passed, aSecond] = [now, 0, time.aSecond];
      else if (time) passed += time.passed;
      // The count of pictures a second is a whole number, so it may be off by one in a hundred.
      const gone = (now - from) / 1000;
      if (time) expect(Math.abs(passed / aSecond - gone)).toBeLessThan(0.01 * gone + 1 / aSecond);
    }
  });

  test.for([2, 3, 5, 12])(
    'leaves no refresh out once pictures are quick again, after some that took %i refreshes each',
    (slow) => {
      const all = screen(hertz, 80 + 20 * slow);
      const [from, until] = [40, 40 + 20 * slow];
      // While a picture is slow the browser leaves out every refresh that comes meanwhile.
      const refreshes = all.filter((_, at) => at < from || at >= until || (at - from) % slow === 0);
      const quick = picturesAt(refreshes).filter((now) => now >= (all[until - slow] ?? 0));
      expect(Math.max(...stood(quick, hertz).slice(1))).toBeLessThanOrEqual(every);
    },
  );

  test('has one long wait where refreshes are left out, and then its pace again', () => {
    const random = randomWholes(63n);
    const all = screen(hertz, 4000);
    const refreshes = all.filter((_, at) => at < 20 || random(0, 40) > 0);
    const seen = stood(picturesAt(refreshes), hertz).slice(4);
    expect(Math.min(...seen)).toBe(every);
    // Two that are left out side by side are rare.
    expect(Math.max(...seen)).toBeLessThanOrEqual(every + 3);
    expect(seen.filter((wait) => wait > every).length / seen.length).toBeLessThan(0.05);
  });
});

test.for([
  { from: 120, to: 60 },
  { from: 60, to: 120 },
  { from: 60, to: 144 },
  { from: 240, to: 60 },
])('a window that moves from a screen of $from to one of $to never waits', ({ from, to }) => {
  const first = screen(from, 200);
  const second = screen(to, 200, (first.at(-1) ?? 0) + 1000 / to);
  const pictures = picturesAt([...first, ...second]);
  const waits = pictures.slice(1).map((now, at) => now - (pictures[at] ?? 0));
  expect(Math.max(...waits)).toBeLessThan(1000 / 60 + 1000 / to + 0.01);
  // Twenty refreshes later it goes at the pace of the new screen.
  const later = pictures.filter((now) => now > (second[20] ?? 0));
  expect(new Set(stood(later, to))).toEqual(new Set([everyFor(1000 / to)]));
});

test('a late picture says how long nothing came, and one after a long rest does not', () => {
  const timeAt = makePace();
  let last = 0;
  const after = (ms: number) => {
    last += ms;
    return timeAt(last, 'as a rule');
  };
  for (const _ of screen(60, 100)) after(1000 / 60);
  expect(after(1000 / 60)).toEqual({ aSecond: 60, passed: 1 });
  expect(after(5000 / 60)).toEqual({ aSecond: 60, passed: 5 });
  expect(after(990)).toEqual({ aSecond: 60, passed: 59 });
  // Nobody saw a picture in such a time, as in a tab that was hidden.
  expect(after(1010)).toEqual({ aSecond: 60, passed: 1 });
  expect(after(3_600_000)).toEqual({ aSecond: 60, passed: 1 });
  expect(after(1000 / 60)).toEqual({ aSecond: 60, passed: 1 });
});

describe('the loop', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('takes a turn for each picture, as often as asked, and none after it is stopped', () => {
    let waiting: ((now: number) => void) | undefined;
    vi.stubGlobal('requestAnimationFrame', (turn: (now: number) => void) => {
      waiting = turn;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {
      waiting = undefined;
    });
    const drawn: number[] = [];
    let often: Often = 'as a rule';
    const loop = everyPicture(
      (now) => {
        drawn.push(now);
      },
      () => often,
    );
    const refreshes = screen(120, 120);
    for (const now of refreshes.slice(0, 60)) waiting?.(now);
    expect(stood(drawn, 120).slice(2)).toEqual(Array.from({ length: 27 }, () => 2));
    often = 'half';
    drawn.length = 0;
    for (const now of refreshes.slice(60, 90)) waiting?.(now);
    expect(new Set(stood(drawn, 120))).toEqual(new Set([4]));
    often = 'more';
    drawn.length = 0;
    for (const now of refreshes.slice(90)) waiting?.(now);
    expect(new Set(stood(drawn, 120))).toEqual(new Set([1]));
    loop.stop();
    expect(waiting).toBeUndefined();
  });
});
