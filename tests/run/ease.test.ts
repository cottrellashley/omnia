import { describe, expect, test } from 'vitest';
import { type Due, type Ease, makeEase } from '../../engine/run/ease.ts';
import type { Often } from '../../engine/run/loop.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { randomWholes } from '../random.ts';

const FULL = 2_990_000;
const FEWEST = 960 * 540;
const MOST = limits.time.chip.atMostMs;
/** How long a picture stands on a screen that can show 120 of them a second. */
const STANDS: Record<Often, number> = { half: 1000 / 30, 'as a rule': 1000 / 60, more: 1000 / 120 };

/** A made-up chip: how long it takes for a picture of so many pixels, at an instant. */
type MadeUpChip = (pixels: number, now: number) => number;

/** Draws for so many seconds while something moves. Gives how many pixels each picture had, and how long it took. */
function drawn(ease: Ease, chip: MadeUpChip, seconds: number, from = 0, best = FULL) {
  const pictures: { now: number; pixels: number; lasted: number; often: Often }[] = [];
  let now = from;
  while (now < from + 1000 * seconds) {
    const pixels = ease.pixelsOf(best);
    const lasted = chip(pixels, now);
    const { often } = ease;
    pictures.push({ now, pixels, lasted, often });
    ease.took(lasted, pixels, now + lasted);
    now += Math.max(STANDS[often], lasted);
  }
  return pictures;
}

/** Work that every picture has, and work for each pixel, with a little that nobody can foretell. */
function steady(whole: number, aMillion: number, seed?: bigint): MadeUpChip {
  const random = randomWholes(seed ?? 0n);
  const share = () => (seed === undefined ? 1 : random(950, 1050) / 1000);
  return (pixels) => (whole + (aMillion * pixels) / 1e6) * share();
}

/** Work of so many ms for a picture with all its pixels. Three tenths of it are the same however few pixels there are. */
const with30Fixed = (lasted: number, pixels: number) => lasted * (0.3 + (0.7 * pixels) / FULL);

test('a quick chip draws every pixel, always', () => {
  const pictures = drawn(makeEase(), steady(0.5, 1.6), 60);
  expect(new Set(pictures.map(({ pixels }) => pixels))).toEqual(new Set([FULL]));
});

test('a slow chip is under the limit after a few pictures, and stays there', () => {
  // As slow as an M1 is thought to be: four times the 5 ms of an M4 Pro.
  const pictures = drawn(makeEase(), steady(1, 6.5, 3n), 120);
  const over = pictures.flatMap(({ lasted }, at) => (lasted > MOST ? [at] : []));
  expect(over.length).toBeLessThan(12);
  expect(pictures.slice(20).every(({ pixels }) => pixels < FULL && pixels >= FEWEST)).toBe(true);
  // It does not give away more than it has to.
  const last = pictures.slice(-600).map(({ lasted }) => lasted);
  expect(Math.max(...last)).toBeGreaterThan(0.6 * MOST);
});

test('it does not go to and fro', () => {
  for (const slow of [4.6, 5, 5.5, 6, 7, 9, 12, 16]) {
    const pictures = drawn(makeEase(), steady(1, slow, BigInt(Math.round(10 * slow))), 120);
    const changes = pictures.filter(({ pixels }, at) => at > 0 && pixels !== pictures[at - 1]?.pixels);
    expect(changes.length, `at ${slow} ms for a million pixels`).toBeLessThanOrEqual(6);
  }
});

test('one slow picture changes nothing, and five of forty do', () => {
  const ease = makeEase();
  const often = (every: number): MadeUpChip => {
    let count = 0;
    return () => {
      count += 1;
      return count % every === 0 ? 2 * MOST : 5;
    };
  };
  expect(drawn(ease, often(20), 20).at(-1)?.pixels).toBe(FULL);
  // The pictures above 60 a second go, and then the pixels.
  expect(drawn(ease, often(7), 3, 20_000).at(-1)).toMatchObject({ often: 'as a rule' });
  expect(drawn(ease, often(7), 1, 23_000).at(-1)?.pixels).toBeLessThan(FULL);
});

test('all pixels come back once the chip has time again, not at once and not after a minute', () => {
  const ease = makeEase();
  drawn(ease, steady(1, 9), 10);
  const pictures = drawn(ease, steady(0.5, 1.6), 30, 10_000);
  const back = pictures.find(({ pixels }) => pixels === FULL);
  expect(back?.now).toBeGreaterThan(10_500);
  expect(back?.now).toBeLessThan(16_000);
});

test('no picture has fewer pixels than the limits say, and then every second picture goes', () => {
  const ease = makeEase();
  const pictures = drawn(ease, steady(2, 38), 20);
  expect(Math.min(...pictures.map(({ pixels }) => pixels))).toBe(FEWEST);
  expect(pictures.at(-1)).toMatchObject({ often: 'half', pixels: FEWEST });
  // With time to spare the second pictures come back first.
  const after = drawn(ease, steady(0.5, 1.6), 30, 20_000);
  const whole = after.findIndex(({ often }) => often !== 'half');
  expect(after[whole]?.pixels).toBe(FEWEST);
  expect(after.at(-1)).toMatchObject({ often: 'more', pixels: FULL });
});

test('a chip with room gets more pictures after a while, and one without never does', () => {
  const quick = drawn(makeEase(), steady(0.5, 1.6, 5n), 20);
  const first = quick.find(({ often }) => often === 'more');
  expect(first?.now).toBeGreaterThan(400);
  expect(first?.now).toBeLessThan(700);
  expect(quick.at(-1)).toMatchObject({ often: 'more', pixels: FULL });
  // It is under the limit of 13.5 ms, and far over that of 120 pictures a second.
  const middling = drawn(makeEase(), steady(4, 2.8, 6n), 20);
  expect(new Set(middling.map(({ often }) => often))).toEqual(new Set(['as a rule']));
  expect(new Set(middling.map(({ pixels }) => pixels))).toEqual(new Set([FULL]));
});

test('a chip that runs slower now and then, to save power, gets more pictures as well', () => {
  let count = 0;
  const saving: MadeUpChip = () => {
    count += 1;
    return count % 15 === 0 ? 7.8 : 4.4;
  };
  const pictures = drawn(makeEase(), saving, 30);
  expect(pictures.find(({ often }) => often === 'more')?.now).toBeLessThan(3000);
  expect(changesOf(pictures)).toBe(1);
});

/**
 * A chip that saves power, as the owner's MacBook Pro does: it goes a little slower after each picture, until one takes nearly
 * as long as it stands. Then it is at full speed again. With all pixels at full speed a picture takes it so many ms.
 */
function saver(needs: number): MadeUpChip {
  let speed = 1;
  return (pixels) => {
    const lasted = with30Fixed(needs, pixels) / speed;
    speed = lasted > 7.5 ? 1 : 0.93 * speed;
    return lasted;
  };
}

test('a chip that slows down because it has little to do keeps all its pixels at 120 a second', () => {
  for (const needs of [1.5, 2.5, 3.5, 4.5, 6]) {
    const pictures = drawn(makeEase(), saver(needs), 60);
    expect(pictures.find(({ often }) => often === 'more')?.now, `at ${needs} ms`).toBeLessThan(1000);
    expect(changesOf(pictures), `at ${needs} ms`).toBe(1);
    expect(new Set(pictures.map(({ pixels }) => pixels)), `at ${needs} ms`).toEqual(new Set([FULL]));
  }
  // After a hard stretch they come back, though it takes as long for a picture with fewer pixels as for one with all.
  const ease = makeEase();
  drawn(ease, (pixels) => with30Fixed(10, pixels), 5);
  expect(ease.pixelsOf(FULL)).toBeLessThan(FULL);
  const after = drawn(ease, saver(2.5), 10, 5000);
  expect(after.find(({ pixels }) => pixels === FULL)?.now).toBeLessThan(10_000);
  expect(new Set(after.map(({ often }) => often))).toEqual(new Set(['more']));
});

test('what the clock of that chip said on the way costs neither a picture nor a pixel', () => {
  // The last twelve pictures before four falls to 60 a second, in a ride on 29 December 2026.
  const told = [
    [6.2, 4.7, 5.4, 4.7, 5.3, 4.8, 5.4, 6.5, 7.1, 7.7, 8.8, 5.4],
    [4.2, 5.1, 4.1, 5.1, 4.1, 4.8, 4.8, 6.0, 6.9, 7.0, 8.0, 4.1],
    [6.9, 7.7, 5.2, 4.2, 4.4, 4.5, 4.8, 6.3, 6.9, 7.3, 8.3, 5.2],
    [3.4, 3.4, 3.7, 3.9, 4.4, 4.5, 4.5, 5.4, 7.1, 7.9, 9.3, 4.5],
  ].flat();
  let at = 0;
  const chip = () => {
    at += 1;
    return told[at % told.length] ?? 0;
  };
  const pictures = drawn(makeEase(), chip, 30);
  expect(changesOf(pictures)).toBe(1);
  expect(pictures.at(-1)).toMatchObject({ often: 'more', pixels: FULL });
});

test('pictures that come late on a chip that is nearly full cost pixels, and not the pictures', () => {
  const ease = makeEase();
  for (let now = 0; now < 10_000; now += STANDS[ease.often]) {
    const lasted = with30Fixed(7.8, ease.pixelsOf(FULL));
    ease.took(lasted, ease.pixelsOf(FULL), now);
    if (ease.often === 'more' && lasted > 7.2 && Math.round(now) % 3 === 0) ease.late(now);
  }
  expect(ease.often).toBe('more');
  expect(ease.pixelsOf(FULL)).toBeLessThan(FULL);
});

/**
 * Draws in time with the screen on a chip that works out one picture after the other. Gives when each was done, too. A screen
 * takes one picture at each refresh. So a chip that has pictures waiting is done with no more than that, however quick it is.
 * And one that saves power runs no faster than it has to, so at 60 a second it is done with no more than that either. A picture
 * that is left out comes at the next refresh.
 */
function inLine(ease: Ease, chip: MadeUpChip, seconds: number, from = 0) {
  const pictures: { now: number; pixels: number; lasted: number; often: Often; done: number }[] = [];
  let told = 0;
  let due = from;
  const refreshes = () => STANDS[ease.often] / STANDS.more;
  for (let now = from; now < from + 1000 * seconds; now += STANDS.more) {
    for (; (pictures[told]?.done ?? Number.POSITIVE_INFINITY) <= now; told += 1) {
      const { lasted, pixels, done } = pictures[told] as (typeof pictures)[number];
      ease.took(lasted, pixels, done);
    }
    const [waiting, waitedFor] = [pictures.length - told, now - (pictures[told]?.now ?? now)];
    if (now < due - 1 || ease.leavesOut({ waiting, waitedFor, refreshes: refreshes(), now, isAtRest: false }))
      continue;
    const pixels = ease.pixelsOf(FULL);
    const lasted = chip(pixels, now);
    const before = pictures.at(-1)?.done ?? Number.NEGATIVE_INFINITY;
    const done = Math.max(now + lasted, before + Math.max(lasted, STANDS[ease.often]));
    pictures.push({ now, pixels, lasted, often: ease.often, done });
    due = now + STANDS[ease.often];
  }
  return pictures;
}

test('where pictures pile up on the chip one is left out, so that none is seen long after its time', () => {
  const waited = ({ done, now }: { done: number; now: number }) => done - now;
  // A ride on the owner's Mac, on the way in to a town: the chip needs 6 ms for a picture. One takes far longer, because large
  // pictures are made on the chip for it, and from then on three wait behind each other for as long as nobody does anything.
  const START = 1000;
  const comes: MadeUpChip = (_, now) => (now > START && now < START + 8 ? 24 : 6);
  const without = inLine({ ...makeEase(), leavesOut: () => false, often: 'more' }, comes, 3);
  expect(waited(without.at(-1) as (typeof without)[number])).toBeGreaterThan(20);
  const pictures = inLine(makeEase(), comes, 3);
  expect(Math.max(...pictures.filter(({ now }) => now > START + 150).map(waited))).toBeLessThan(16.7);
  // Nobody sees a pixel less for that, and no two are left out in a row.
  expect(new Set(pictures.map(({ pixels }) => pixels))).toEqual(new Set([FULL]));
  const gaps = pictures.slice(1).map(({ now }, at) => now - (pictures[at]?.now ?? 0));
  expect(Math.max(...gaps)).toBeLessThan(16.7);
  expect(gaps.filter((gap) => gap > 9).length - 60).toBeLessThanOrEqual(3);
});

test('at 60 a second one picture that waits is a queue already', () => {
  const waited = ({ done, now }: { done: number; now: number }) => done - now;
  // A ride on the owner's Mac, on the way back out over a town, at 60 a second: from the first slow picture on one always
  // waited, and each was seen after 25 to 35 ms.
  const START = 300;
  const comes: MadeUpChip = (_, now) => (now > START && now < START + 17 ? 30 : 12);
  const without = inLine({ ...makeEase(), leavesOut: () => false }, comes, 4);
  expect(waited(without.at(-1) as (typeof without)[number])).toBeGreaterThan(25);
  const pictures = inLine(makeEase(), comes, 4);
  expect(Math.max(...pictures.filter(({ now }) => now > START + 200).map(waited))).toBeLessThan(13.5);
  // It comes at the next refresh, so nobody sees one missing.
  const gaps = pictures.slice(1).map(({ now }, at) => now - (pictures[at]?.now ?? 0));
  expect(Math.max(...gaps)).toBeLessThan(25.1);
});

/**
 * The way back out of a wall and up over a town, as the clock of the owner's Mac told it in a ride at 60 pictures a second that
 * never came back to 120: until when, in seconds, how long most pictures took, and each fourth. Fewer pixels hardly helped, for
 * the chip then only runs slower. In the ride before, the same way took what the last number says, at 120 a second.
 */
const BACK_OUT = [
  [0.75, 6.5, 8.5, 5.5],
  [2.4, 3.9, 7.3, 3.8],
  [3.0, 8.3, 9.6, 4.5],
  [3.4, 5.3, 10.2, 5.5],
  [4.1, 13, 14.6, 7],
  [Number.POSITIVE_INFINITY, 4.5, 8.5, 4.2],
] as const;

test('a chip that saves power at 60 a second gets back to 120, and does not lose its pixels', () => {
  const uneven = randomWholes(29n);
  for (const hard of [12, 14, 17, 22]) {
    const ease = makeEase();
    const before = drawn(ease, (pixels) => with30Fixed(hard, pixels), 1.5).at(-1);
    expect(before?.often, `after ${hard} ms`).toBe('as a rule');
    let count = 0;
    const back: MadeUpChip = (pixels, now) => {
      const [, most, fourth, quick] = BACK_OUT.find(
        ([until]) => now < 1500 + 1000 * until,
      ) as (typeof BACK_OUT)[0];
      count += 1;
      const lasted = ease.often === 'more' ? quick : count % 4 === 0 ? fourth : most;
      return (lasted * (0.8 + (0.2 * pixels) / FULL) * uneven(900, 1100)) / 1000;
    };
    const pictures = drawn(ease, back, 5.5, 1500);
    const more = pictures.filter(({ often }) => often === 'more').length / 120;
    expect(more, `after ${hard} ms`).toBeGreaterThan(3.5);
    expect(pictures.at(-1), `after ${hard} ms`).toMatchObject({ often: 'more', pixels: FULL });
    expect(Math.min(...pictures.slice(60).map(({ pixels }) => pixels)), `after ${hard} ms`).toBeGreaterThan(
      0.6 * FULL,
    );
  }
});

test('beside another program that draws, 120 pictures a second go on with nearly all their pixels', () => {
  // A ride on the owner's Mac, with a window open that took the chip twelve times a second. Omnia then came at 60 for the whole
  // of its way, and with a quarter of its pixels, though the chip needed just 3 to 7 ms for its pictures.
  for (const needs of [3, 4.5, 6]) {
    for (const [least, most] of [
      [4000, 8000],
      [5000, 11_000],
    ] as const) {
      const random = randomWholes(BigInt(needs * 10 + most));
      let next = 0;
      const shared: MadeUpChip = (pixels, now) => {
        const others = now >= next ? random(least, most) / 1000 : 0;
        if (others > 0) next = now + 83;
        return (with30Fixed(needs, pixels) * random(850, 1200)) / 1000 + others;
      };
      const words = `with ${needs} ms, and up to ${most / 1000} for the other`;
      const pictures = inLine(makeEase(), shared, 30).filter(({ now }) => now > 1000);
      expect(
        pictures.filter(({ often }) => often === 'more').length / pictures.length,
        words,
      ).toBeGreaterThan(0.95);
      expect(Math.min(...pictures.map(({ pixels }) => pixels)), words).toBeGreaterThan(0.6 * FULL);
      // None is seen long after its time, and three of four refreshes show a new one at the least.
      const waits = pictures.map(({ done, now }) => done - now).sort((one, other) => one - other);
      expect(waits[Math.floor(0.95 * waits.length)], words).toBeLessThan(25);
      expect(pictures.length, words).toBeGreaterThan(0.75 * 29 * 120);
    }
  }
});

/**
 * The own clock of the owner's Mac in tenths of a ms, for sixteen pictures at 120 a second beside a program that drew all the
 * time. The chip needs 2 to 3 ms for them. A rule that went by the middle one of five, or by five slow ones of sixteen, fell
 * back to 60 after each of these.
 */
const BESIDE_ANOTHER = [
  [29, 24, 93, 24, 176, 44, 25, 39, 25, 54, 26, 90, 26, 118, 111, 52],
  [20, 61, 20, 105, 89, 20, 20, 24, 20, 44, 20, 90, 20, 115, 102, 20],
  [37, 65, 37, 74, 38, 175, 39, 38, 68, 37, 56, 37, 95, 88, 152, 39],
  [48, 28, 43, 27, 134, 68, 52, 28, 53, 28, 28, 96, 50, 98, 114, 29],
];

test('what another program makes slow takes neither pictures nor pixels from a chip with room', () => {
  for (const [ride, times] of BESIDE_ANOTHER.entries()) {
    const ease = makeEase();
    drawn(ease, steady(0.5, 0.7), 2);
    let count = 0;
    const chip = () => {
      count += 1;
      return (times[count % times.length] as number) / 10;
    };
    const pictures = drawn(ease, chip, 10, 2000);
    expect(new Set(pictures.map(({ often }) => often)), `ride ${ride}`).toEqual(new Set(['more']));
    expect(new Set(pictures.map(({ pixels }) => pixels)), `ride ${ride}`).toEqual(new Set([FULL]));
  }
});

test('a try at more pictures that went wrong holds back neither the pixels nor the next easy stretch', () => {
  // The way out of a wall in the same ride. In the matter each try at 120 was over at once. The wall then took the pixels at 60.
  // Above the street the chip had all the time it wanted, and yet all stayed as it was for five seconds more.
  const [WALL, STREET] = [9000, 11_000];
  for (let seed = 1n; seed <= 10n; seed += 1n) {
    const random = randomWholes(seed);
    const ease = makeEase();
    let count = 0;
    const chip: MadeUpChip = (pixels, now) => {
      count += 1;
      const others = count % 4 === 0 ? random(4000, 8000) / 1000 : 0;
      const needs = now < WALL ? (ease.often === 'more' ? 9.5 : 6) : now < STREET ? 19 : 4;
      return (with30Fixed(needs, pixels) * random(850, 1200)) / 1000 + others;
    };
    const pictures = drawn(ease, chip, 15);
    const words = `with the seed ${seed}`;
    const inWall = pictures.filter(({ now }) => now > WALL && now < STREET);
    expect(Math.min(...inWall.map(({ pixels }) => pixels)), words).toBeLessThan(0.6 * FULL);
    const above = pictures.filter(({ now }) => now > STREET);
    const [sharp, quick] = [
      above.find(({ pixels }) => pixels > 0.6 * FULL),
      above.find(({ often }) => often === 'more'),
    ];
    expect(sharp?.now, words).toBeLessThan(STREET + 1000);
    expect(quick?.now, words).toBeLessThan(STREET + 2000);
    expect(above.at(-1), words).toMatchObject({ often: 'more', pixels: FULL });
  }
});

test('a long queue is gone sooner than one of two', () => {
  const leftOut = (waiting: number) => {
    const ease = makeEase();
    const asked = Array.from({ length: 90 }, (_, at) => {
      return ease.leavesOut({
        waiting,
        waitedFor: 40,
        refreshes: 1,
        now: (1000 * at) / 120,
        isAtRest: false,
      });
    });
    return asked.filter((isLeft) => isLeft).length;
  };
  expect([leftOut(1), leftOut(2), leftOut(5)]).toEqual([0, 10, 30]);
});

test('a chip that cannot keep up loses a few pixels, and not only pictures', () => {
  const random = randomWholes(11n);
  // Another ride, at 5 km over a town: the middle picture just fits, and many do not.
  const town: MadeUpChip = (pixels) => (with30Fixed(8.25, pixels) * random(800, 1230)) / 1000;
  const waited = ({ done, now }: { done: number; now: number }) => done - now;
  const none = { pixelsOf: () => FULL, often: 'more', leavesOut: () => false } as const;
  const without = inLine({ ...makeEase(), ...none }, town, 20);
  expect(Math.max(...without.map(waited))).toBeGreaterThan(40);
  const pictures = inLine(makeEase(), town, 20);
  expect(Math.max(...pictures.map(waited))).toBeLessThan(35);
  expect(pictures.filter((one) => waited(one) > 20).length).toBeLessThan(0.02 * pictures.length);
  expect(new Set(pictures.slice(60).map(({ often }) => often))).toEqual(new Set(['more']));
  expect(Math.min(...pictures.map(({ pixels }) => pixels))).toBeGreaterThanOrEqual(Math.round(0.64 * FULL));
});

describe('a chip that is far too slow, whatever is left to it', () => {
  /** Stands at a view that is not whole yet, for so many seconds. Gives how long after its turn each picture was done. */
  const standing = (lasted: number, seconds: number, ease = makeEase()) => {
    const pictures: { now: number; done: number }[] = [];
    for (let now = 0; now < 1000 * seconds; now += STANDS[ease.oftenAtRest]) {
      const inLine = pictures.filter(({ done }) => done > now);
      const [waiting, waitedFor] = [inLine.length, now - (inLine[0]?.now ?? now)];
      if (ease.leavesOut({ waiting, waitedFor, refreshes: 1, now, isAtRest: true })) continue;
      pictures.push({ now, done: Math.max(now, pictures.at(-1)?.done ?? 0) + lasted });
    }
    return pictures.map(({ now, done }) => done - now);
  };

  test('is never far behind, however long the view takes to become whole', () => {
    // Two of three pictures would come whatever waits, and each would be seen later than the one before.
    const { leavesOut, ...rest } = makeEase();
    const before = { ...rest, leavesOut: (due: Due) => leavesOut({ ...due, waitedFor: 0 }) } as Ease;
    expect(Math.max(...standing(60, 20, before))).toBeGreaterThan(20_000);
    for (const lasted of [30, 60, 100, 200]) {
      const waited = standing(lasted, 20);
      expect(Math.max(...waited), `${lasted} ms for a picture`).toBeLessThan(3000);
      // It is never left without work either.
      expect(waited.length * lasted, `${lasted} ms for a picture`).toBeGreaterThan(0.95 * 20_000);
    }
  });

  test('still gets a picture now and then where the browser never says that one is done', () => {
    const ease = makeEase();
    const came: number[] = [];
    for (let now = 0; now < 20_000; now += 1000 / 60) {
      const [waiting, waitedFor] = [came.length, now - (came[0] ?? now)];
      if (!ease.leavesOut({ waiting, waitedFor, refreshes: 1, now, isAtRest: true })) came.push(now);
    }
    const late = came.filter((now) => now > 1000);
    expect(late.length).toBeGreaterThanOrEqual(8);
    expect(late.length).toBeLessThanOrEqual(10);
  });
});

test('on a screen of 60 a picture that is still on its way costs none', () => {
  const ease = makeEase();
  const left = Array.from({ length: 600 }, (_, at) => {
    return ease.leavesOut({
      waiting: 1,
      waitedFor: 16,
      refreshes: 1,
      now: (1000 * at) / 60,
      isAtRest: false,
    });
  });
  expect(left.filter((isLeft) => isLeft)).toEqual([]);
});

test('a browser that is late to say that a picture is done loses one picture in nine at the most', () => {
  const ease = makeEase();
  const left = Array.from({ length: 900 }, (_, at) =>
    ease.leavesOut({ waiting: 3, waitedFor: 50, refreshes: 1, now: (1000 * at) / 60, isAtRest: false }),
  );
  expect(left.filter((isLeft) => isLeft).length).toBeLessThanOrEqual(100);
});

test('a chip that takes nearly as long as a picture stands, to save power, has no queue and keeps its pixels', () => {
  for (const needs of [2.5, 4.5, 6]) {
    const pictures = inLine(makeEase(), saver(needs), 30);
    expect(new Set(pictures.map(({ pixels }) => pixels)), `at ${needs} ms`).toEqual(new Set([FULL]));
    expect(changesOf(pictures), `at ${needs} ms`).toBe(1);
  }
});

test('120 pictures a second are held with a few pixels fewer, and with no fewer than two steps', () => {
  for (const lasted of [6, 7, 8, 9, 10, 10.5]) {
    const ease = makeEase();
    expect(drawn(ease, steady(0.5, 1.6), 10).at(-1)?.often).toBe('more');
    const harder = drawn(ease, (pixels) => with30Fixed(lasted, pixels), 60, 10_000);
    expect(new Set(harder.map(({ often }) => often)), `at ${lasted} ms`).toEqual(new Set(['more']));
    expect(Math.min(...harder.map(({ pixels }) => pixels))).toBeGreaterThanOrEqual(Math.round(FULL * 0.64));
    expect(harder.slice(20).filter(({ lasted }) => lasted > STANDS.more)).toEqual([]);
    // Whoever begins there gets them as well.
    const begun = drawn(makeEase(), (pixels) => with30Fixed(lasted, pixels), 10).at(-1);
    expect(begun?.often).toBe('more');
  }
});

test('where two steps are not enough for 120 pictures a second, all pixels come back at 60', () => {
  const ease = makeEase();
  expect(drawn(ease, steady(0.5, 1.6), 10).at(-1)?.often).toBe('more');
  const slower = drawn(ease, (pixels) => with30Fixed(13.5, pixels), 60, 10_000);
  expect(slower.findIndex(({ often }) => often === 'as a rule')).toBeLessThan(15);
  expect(new Set(slower.slice(15).map(({ often }) => often))).toEqual(new Set(['as a rule']));
  expect(new Set(slower.slice(15).map(({ pixels }) => pixels))).toEqual(new Set([FULL]));
});

test('a chip that suddenly gets far too slow loses both at once', () => {
  const ease = makeEase();
  drawn(ease, steady(0.5, 1.6), 10);
  const pictures = drawn(ease, steady(1, 9), 10, 10_000);
  const over = pictures.findLastIndex(({ lasted }) => lasted > MOST);
  expect(over).toBeLessThan(15);
});

test('neither a chip at the edge of its room nor a laptop that comes too late goes to and fro', () => {
  for (const lasted of [4.6, 5.4, 6, 6.4, 6.7, 7, 7.5, 8, 8.3, 9, 9.5, 10, 12, 13]) {
    const chip = steady(0.3 * lasted, (0.7 * lasted * 1e6) / FULL, BigInt(Math.round(10 * lasted)));
    expect(changesOf(drawn(makeEase(), chip, 120)), `at ${lasted} ms`).toBeLessThanOrEqual(1);
  }
  // Fewer pixels hardly help the first of these two chips, and the second not at all. Each try takes a few pictures, and the
  // next one waits for twice as long.
  for (const chip of [steady(6.5, 1.5, 8n), steady(9, 0, 9n)]) {
    const pictures = drawn(makeEase(), chip, 120);
    expect(changesOf(pictures)).toBeLessThanOrEqual(12);
    expect(pictures.filter(({ often }) => often === 'more').length).toBeLessThan(80);
  }
  // The chip has room, and something else makes every second picture late as soon as there are 120 a second.
  const ease = makeEase();
  const pictures: { often: Often }[] = [];
  for (let now = 0; now < 120_000; now += STANDS[ease.often]) {
    pictures.push({ often: ease.often });
    ease.took(3, ease.pixelsOf(FULL), now);
    if (ease.often === 'more' && pictures.length % 2 === 0) ease.late(now);
  }
  // It tries again after 2 s, 4 s, 8 s and so on, and each time it is over within a few pictures.
  expect(changesOf(pictures)).toBeLessThanOrEqual(12);
  expect(pictures.filter(({ often }) => often === 'more').length).toBeLessThan(80);
});

test('a hard stretch of the way does not keep the next one, which is easy, at 60 a second', () => {
  const ease = makeEase();
  const EASY = 35_000;
  // Out among the stars the chip has just no room: each try fails, and the next one waits for twice as long.
  const chip = (now: number) => (ease.often === 'more' ? 9 : 6.6) * (now > EASY ? 0.4 : 1);
  const pictures = drawn(ease, (_, now) => chip(now), 50);
  const tries = pictures.filter(({ often }, at) => often === 'more' && pictures[at - 1]?.often !== 'more');
  expect(tries.filter(({ now }) => now < EASY).length).toBeLessThanOrEqual(5);
  const back = tries.find(({ now }) => now > EASY);
  expect(back?.now).toBeLessThan(EASY + 3500);
  expect(pictures.at(-1)?.often).toBe('more');
});

test('once the way is easier again, more pictures are tried anew half a second later', () => {
  const ease = makeEase();
  // A ride on the owner's Mac, back out of a town. The chip gets quicker by a little more than it takes for one more try,
  // and three tries went wrong before.
  const TOWN = 30_000;
  const chip = (now: number) => (ease.often === 'more' ? 1.6 : 1) * (now < TOWN ? 6.6 : 4.4);
  const pictures = drawn(ease, (_, now) => chip(now), 40);
  const back = pictures.find(({ now, often }) => now > TOWN && often === 'more');
  expect(back?.now).toBeLessThan(TOWN + 1200);
});

test('a picture at rest has all its pixels, and does not come more often than the chip can draw those', () => {
  const ease = makeEase();
  const town = drawn(ease, (pixels) => with30Fixed(10.5, pixels), 10).at(-1);
  expect(town?.often).toBe('more');
  expect(town?.pixels).toBeLessThan(FULL);
  expect(ease.often).toBe('more');
  expect(ease.oftenAtRest).toBe('as a rule');
  // With room for all of them it does.
  const quick = makeEase();
  drawn(quick, steady(0.5, 1.6), 10);
  expect(quick.oftenAtRest).toBe('more');
});

test('where pictures pile up at rest they come at 60 a second, until something moves again', () => {
  const ease = makeEase();
  drawn(ease, steady(0.5, 1.6), 10);
  // A ride on the owner's Mac, right after a jump: new land comes in softly, and a chip that has just rested takes 11 ms.
  const done: number[] = [];
  const waits: number[] = [];
  for (let now = 0; now < 1000; now += STANDS[ease.oftenAtRest]) {
    const waiting = done.filter((at) => at > now).length;
    if (ease.leavesOut({ waiting, waitedFor: 11 * waiting, refreshes: 1, now, isAtRest: true })) continue;
    done.push(Math.max(now, done.at(-1) ?? 0) + 11);
    waits.push((done.at(-1) ?? 0) - now);
  }
  expect(Math.max(...waits)).toBeLessThan(30);
  expect(waits.slice(10).every((waited) => waited === 11)).toBe(true);
  // What moves has its 120 at once, and what rests after that has them too.
  expect(ease.often).toBe('more');
  expect(ease.pixelsOf(FULL)).toBe(FULL);
  ease.leavesOut({ waiting: 0, waitedFor: 0, refreshes: 1, now: 1000, isAtRest: false });
  expect(ease.oftenAtRest).toBe('more');
});

test('a short hard stretch on the way in costs a few pixels alone, and all of them are back soon', () => {
  // A ride on the owner's Mac: a globe at 2 ms, a town that comes out of it, here at 10 ms, and then its streets at 4.5 ms.
  const [TOWN, STREETS] = [4000, 4400];
  const chip = (now: number) => (now < TOWN ? 2 : now < STREETS ? 10 : 4.5);
  const pictures = drawn(makeEase(), (pixels, now) => with30Fixed(chip(now), pixels), 10);
  expect(new Set(pictures.flatMap(({ now, often }) => (now > TOWN ? often : [])))).toEqual(new Set(['more']));
  const fewer = pictures.filter(({ now, pixels }) => now > TOWN && pixels < FULL);
  expect(fewer[0]?.now).toBeLessThan(TOWN + 100);
  expect(fewer.at(-1)?.now).toBeLessThan(STREETS + 2500);
});

test('a short stretch that is too hard even for that costs little more than itself at 120 a second', () => {
  const [TOWN, STREETS] = [4000, 4400];
  const chip = (now: number) => (now < TOWN ? 2 : now < STREETS ? 13 : 4.5);
  const pictures = drawn(makeEase(), (pixels, now) => with30Fixed(chip(now), pixels), 8);
  const fewer = pictures.filter(({ now, often }) => now > TOWN && often !== 'more');
  expect(fewer[0]?.now).toBeLessThan(TOWN + 100);
  expect(fewer.at(-1)?.now).toBeLessThan(STREETS + 700);
  expect(pictures.at(-1)?.often).toBe('more');
});

test('once the way is easier again, a chip that gave pixels away at 60 a second goes straight on to more pictures', () => {
  // A ride on the owner's Mac: a street at 6 ms, then a wall with the sample in it at 12 ms, and the street again. The way in
  // to the wall and the way out of it differ by what went wrong before, and by a few slow pictures that cost pixels at 60.
  for (let seed = 1n; seed <= 20n; seed += 1n) {
    const random = randomWholes(seed);
    const uneven = () => random(800, 1250) / 1000;
    const wall = (now: number) => (now > 3000 && now < 4000) || (now > 14_000 && now < 15_000);
    const chip = (now: number) => (wall(now) ? 12 : 5.6) * uneven();
    const pictures = drawn(makeEase(), (pixels, now) => with30Fixed(chip(now), pixels), 20);
    const back = pictures.find(({ now, often }) => now > 15_000 && often === 'more');
    expect(back?.now, `with the seed ${seed}`).toBeLessThan(15_000 + 1300);
    expect(pictures.at(-1)?.often).toBe('more');
  }
});

test('hard and easy pictures in quick turns do not take it to and fro with them', () => {
  for (const turn of [150, 300, 600, 900]) {
    const chip = (now: number) => (Math.floor(now / turn) % 2 === 0 ? 3 : 10);
    const pictures = drawn(makeEase(), (pixels, now) => with30Fixed(chip(now), pixels), 60);
    expect(changesOf(pictures), `with turns of ${turn} ms`).toBeLessThanOrEqual(1);
    const sizes = pictures.filter(({ pixels }, at) => at > 0 && pixels !== pictures[at - 1]?.pixels);
    expect(sizes.length, `with turns of ${turn} ms`).toBeLessThanOrEqual(12);
  }
});

function changesOf(pictures: readonly { readonly often: Often }[]): number {
  return pictures.filter(({ often }, at) => at > 0 && often !== pictures[at - 1]?.often).length;
}

test('a late picture says nothing at 60 a second, where it costs no pixels', () => {
  const ease = makeEase();
  for (let now = 0; now < 1000; now += 1000 / 60) {
    ease.took(8, ease.pixelsOf(FULL), now);
    ease.late(now);
  }
  expect(ease.often).toBe('as a rule');
  expect(ease.pixelsOf(FULL)).toBe(FULL);
});

test('a window that changes keeps what is known of the chip', () => {
  const ease = makeEase();
  const before = drawn(ease, steady(1, 9), 10).at(-1)?.pixels ?? 0;
  const smaller = ease.pixelsOf(FULL / 2);
  expect(smaller).toBeLessThanOrEqual(before);
  expect(smaller).toBeGreaterThan(0.7 * before);
  expect(ease.pixelsOf(200_000)).toBe(200_000);
});
