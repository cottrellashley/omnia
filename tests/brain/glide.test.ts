import { describe, expect, test } from 'vitest';
import { countedAnew, type Glide, glideOn, turnOn, zoomOn } from '../../engine/brain/glide.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type Chances, chances } from './views.ts';

/* A zoom and a drag that glide, by decision note D-0091. */

const { percent, afterSeconds, lastPercent } = limits.pictures.glide;

/** Where a view has come to on a glide: how wide it is, and how far a hand would have gone for all of its turn. */
interface Come {
  readonly width: number;
  readonly turned: readonly [right: number, up: number];
  readonly rest?: Glide | undefined;
}

function goneOn({ width, turned, rest }: Come, seconds: number): Come {
  if (!rest) return { width, turned };
  const done = glideOn(rest, width, seconds);
  const [right, up] = done.turn ?? [0, 0];
  return { width: done.width ?? width, turned: [turned[0] + right, turned[1] + up], rest: done.rest };
}

/** Some lengths of pictures, one after the other, that come to so many seconds in all. */
function lengths(lots: Chances, seconds: number): number[] {
  const each: number[] = [];
  for (let gone = 0; gone < seconds; ) {
    const next = Math.min(
      seconds - gone,
      lots.oneOf([1 / 24, 1 / 60, 1 / 120, 0.05, lots.between(0.001, 0.2)]),
    );
    each.push(next);
    gone += next;
  }
  return each;
}

function random(lots: Chances): { readonly from: Come; readonly glide: Glide } {
  const width = 10 ** lots.between(-30, 26);
  const glide = {
    ...(!lots.isSo(4) && { width: width * 2 ** lots.between(-6, 6) }),
    ...(!lots.isSo(4) && { turn: [lots.between(-1, 1), lots.between(-1, 1)] as const }),
  };
  return { from: { width, turned: [0, 0], rest: glide }, glide };
}

describe('a glide', () => {
  test('has done as much of its way after the same time, however many pictures that had', () => {
    const lots = chances(1401n);
    for (let at = 0; at < 300; at += 1) {
      const { from, glide } = random(lots);
      const come = lengths(lots, afterSeconds).reduce(goneOn, from);
      const share = percent / 100;
      const { width = from.width, turn = [0, 0] } = glide;
      const doneOfZoom = Math.log(come.width / from.width) - share * Math.log(width / from.width);
      expect(Math.abs(doneOfZoom)).toBeLessThan(1.1 * (lastPercent / 100));
      for (const side of [0, 1] as const) {
        expect(Math.abs(come.turned[side] - share * turn[side])).toBeLessThan(1.1 * (lastPercent / 100));
      }
    }
  });

  test('ends exactly where the hand asked, and never goes beyond that on the way', () => {
    const lots = chances(1402n);
    for (let at = 0; at < 300; at += 1) {
      const { from, glide } = random(lots);
      let come = from;
      let pictures = 0;
      for (; come.rest; pictures += 1) {
        const next = goneOn(come, 1 / 60);
        const { width = from.width } = glide;
        expect(Math.min(come.width, width)).toBeLessThanOrEqual(next.width * (1 + 1e-15));
        expect(Math.max(come.width, width)).toBeGreaterThanOrEqual(next.width * (1 - 1e-15));
        come = next;
      }
      if (glide.width !== undefined) expect(come.width).toBe(glide.width);
      for (const side of [0, 1] as const) expect(come.turned[side]).toBeCloseTo(glide.turn?.[side] ?? 0, 14);
      // After two seconds nobody sees anything go any more.
      expect(pictures).toBeLessThan(2.5 * 60);
    }
  });

  test('takes in what a hand asks for while it is under way', () => {
    const lots = chances(1403n);
    for (let at = 0; at < 100; at += 1) {
      let come: Come = { width: 1e7, turned: [0, 0] };
      let [times, right, up] = [1, 0, 0];
      for (let picture = 0; picture < 60; picture += 1) {
        let rest: Glide = come.rest ?? {};
        if (lots.isSo(3)) {
          const more = 1.049 ** lots.between(-3, 3);
          times *= more;
          rest = zoomOn(rest, come.width, more);
        }
        if (lots.isSo(3)) {
          const hand = [lots.between(-0.1, 0.1), lots.between(-0.1, 0.1)] as const;
          [right, up] = [right + hand[0], up + hand[1]];
          rest = turnOn(rest, hand);
        }
        come = goneOn({ ...come, rest }, 1 / 60);
      }
      while (come.rest) come = goneOn(come, 1 / 60);
      expect(come.width / (1e7 * times)).toBeCloseTo(1, 12);
      expect(come.turned[0]).toBeCloseTo(right, 12);
      expect(come.turned[1]).toBeCloseTo(up, 12);
    }
  });

  test('goes as many times wider or narrower once the width is counted at another thing', () => {
    const glide: Glide = { width: 4e6, turn: [0.1, 0] };
    expect(countedAnew(glide, 1e7, 2e7)).toEqual({ width: 8e6, turn: [0.1, 0] });
    expect(countedAnew(glide, 1e7, 1e7)).toEqual(glide);
    expect(countedAnew({ turn: [0.1, 0] }, 1e7, 2e7)).toEqual({ turn: [0.1, 0] });
  });
});
