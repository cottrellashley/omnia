import { expect, test } from 'vitest';
import { type Ease, makeEase } from '../../engine/run/ease.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { randomWholes } from '../random.ts';

const FULL = 2_990_000;
const FEWEST = 960 * 540;
const MOST = limits.time.chip.atMostMs;

/** A made-up chip: how long it takes for a picture of so many pixels, at an instant. */
type MadeUpChip = (pixels: number, now: number) => number;

/** Draws for so many seconds while something moves. Gives how many pixels each picture had, and how long it took. */
function drawn(ease: Ease, chip: MadeUpChip, seconds: number, from = 0, best = FULL) {
  const pictures: { now: number; pixels: number; lasted: number; isHalved: boolean }[] = [];
  let now = from;
  while (now < from + 1000 * seconds) {
    const pixels = ease.pixelsOf(best);
    const lasted = chip(pixels, now);
    const { isHalved } = ease;
    pictures.push({ now, pixels, lasted, isHalved });
    ease.took(lasted, pixels, now + lasted);
    now += Math.max(isHalved ? 1000 / 30 : 1000 / 60, lasted);
  }
  return pictures;
}

/** Work that every picture has, and work for each pixel, with a little that nobody can foretell. */
function steady(whole: number, aMillion: number, seed?: bigint): MadeUpChip {
  const random = randomWholes(seed ?? 0n);
  const share = () => (seed === undefined ? 1 : random(950, 1050) / 1000);
  return (pixels) => (whole + (aMillion * pixels) / 1e6) * share();
}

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
  expect(drawn(ease, often(7), 1, 20_000).at(-1)?.pixels).toBeLessThan(FULL);
});

test('all pixels come back once the chip has time again, not at once and not after a minute', () => {
  const ease = makeEase();
  drawn(ease, steady(1, 9), 10);
  const pictures = drawn(ease, steady(0.5, 1.6), 30, 10_000);
  const back = pictures.find(({ pixels }) => pixels === FULL);
  expect(back?.now).toBeGreaterThan(11_000);
  expect(back?.now).toBeLessThan(16_000);
});

test('no picture has fewer pixels than the limits say, and then every second picture goes', () => {
  const ease = makeEase();
  const pictures = drawn(ease, steady(2, 38), 20);
  expect(Math.min(...pictures.map(({ pixels }) => pixels))).toBe(FEWEST);
  expect(pictures.at(-1)).toMatchObject({ isHalved: true, pixels: FEWEST });
  // With time to spare the second pictures come back first.
  const after = drawn(ease, steady(0.5, 1.6), 30, 20_000);
  const whole = after.findIndex(({ isHalved }) => !isHalved);
  expect(after[whole]?.pixels).toBe(FEWEST);
  expect(after.at(-1)).toMatchObject({ isHalved: false, pixels: FULL });
});

test('a window that changes keeps what is known of the chip', () => {
  const ease = makeEase();
  const before = drawn(ease, steady(1, 9), 10).at(-1)?.pixels ?? 0;
  const smaller = ease.pixelsOf(FULL / 2);
  expect(smaller).toBeLessThanOrEqual(before);
  expect(smaller).toBeGreaterThan(0.7 * before);
  expect(ease.pixelsOf(200_000)).toBe(200_000);
});
