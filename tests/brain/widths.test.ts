import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { slidTo } from '../../engine/brain/widths.ts';
import { furthestOut } from '../oracles/growth.ts';
import { pictureOf } from '../oracles/picture.ts';
import { lengthOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { subtract } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { lotsOf, WINDOW } from './views.ts';

/*
 * How the picture slides on the way in to a thing, by decision note D-0223. A zoom alone moves a point on the edge of a
 * picture by 0.35 of its width for each doubling. A picture that slides by as much goes all one way.
 */

/** So many steps are looked at for each doubling of the width. */
const FINE = 50;

/** No picture slides by more of its width than this for each doubling. */
const AT_MOST = 0.15;

/** From wide to narrow, in even steps of the doublings. */
function widthsBetween(from: number, to: number, fine = FINE): number[] {
  const count = Math.round(Math.log2(from / to) * fine);
  return Array.from({ length: count + 1 }, (_, at) => from * 2 ** (-at / fine));
}

test('the middle goes over to a thing without a jerk, and never slides fast', () => {
  const widths = widthsBetween(16, 0.5);
  const slides = widths.slice(1).map((width, at) => {
    return ((slidTo(1, width) - slidTo(1, widths[at] as number)) / width) * FINE;
  });
  expect([slidTo(1, 16), slidTo(1, 1), slidTo(1, 0.5)]).toEqual([0, 1, 1]);
  expect(Math.min(...slides)).toBe(0);
  expect(Math.max(...slides)).toBeLessThan(AT_MOST);
  expect(Math.max(...slides)).toBeGreaterThan(0.1);
  // It gathers speed and loses it over many of these steps.
  const jerks = slides.slice(1).map((slide, at) => Math.abs(slide - (slides[at] as number)));
  expect(Math.max(...jerks)).toBeLessThan(AT_MOST / 10);
});

describe.for(WORLDS)('in tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const inSpace = world.things.filter(({ id, place, parent }) => {
    return parent !== undefined && !(place && 'ground' in place) && furthestOut(world, id) > 0;
  });
  const lots = lotsOf(world, 223n);

  /** A view of something with nothing left over from before. */
  function plainView(id: Id): View {
    const { away: _a, kept: _k, ...view } = lots.viewOf(id);
    return view;
  }

  test('no picture swings aside on the way in to a thing, however many things it lies in', () => {
    let fastest = 0;
    for (const { id } of inSpace) {
      const far = furthestOut(world, id);
      const view = plainView(id);
      const seen = widthsBetween(10 * far, far / 2).map((width) => {
        return { width, middle: pictureOf(world, { ...view, width }).middle };
      });
      for (const [at, { width, middle }] of seen.slice(1).entries()) {
        const before = seen[at] as (typeof seen)[number];
        const slides = (toNumber(lengthOf(subtract(middle, before.middle))) / width) * FINE;
        // What lies further out is on its way as well, so the two may add up.
        expect(slides, `${id} at ${width}`).toBeLessThan(2 * AT_MOST);
        fastest = Math.max(fastest, slides);
      }
    }
    expect(inSpace.length).toBeGreaterThan(1);
    expect(fastest).toBeGreaterThan(0.1);
  });

  test('what is chosen stays near the middle while the picture goes over to it', () => {
    let furthest = 0;
    for (const { id } of inSpace) {
      const far = furthestOut(world, id);
      const view = plainView(id);
      for (const width of widthsBetween(8 * far, far / 2, 10)) {
        const { at } = planOf(known, { ...view, width }, WINDOW).chosen;
        const off = Math.hypot(...(at ?? [Number.NaN]));
        expect(off, `${id} at ${width}`).toBeLessThan(0.25);
        furthest = Math.max(furthest, off);
      }
    }
    expect(furthest).toBeGreaterThan(0.1);
  });
});
