import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { widened } from '../../engine/brain/moves.ts';
import { wideOn, widestOn } from '../../engine/brain/whole.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { HAND } from '../oracles/by-hand.ts';
import { largestSize, ownWidth, sizeAt, widestOn as slowly, wideWith } from '../oracles/growth.ts';
import { grownTo } from '../oracles/moves.ts';
import { toNumber } from '../oracles/precise.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { blockOf, knownIn, made, wayTo } from './known.ts';
import { lotsOf } from './views.ts';

/* Where the ruler ends on a date, and what a whole that grows makes of the width of a view, by decision note D-0192. */

const { standsForPartOf, goesAlongWithin } = limits.pictures.whole;

describe.for(WORLDS)('in tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { ruler, start, present, firstView } = world.release;
  const root = wayTo(world, firstView.chosen)[0] as Id;
  const size = (date: ExactDate) => toNumber(sizeAt(world, root, date));
  const [born, all] = [inOne(start), Number(inOne(present) - inOne(start))];
  /** The date at a share of all doublings of the age. */
  const atAge = (share: number) => dateIn(born + BigInt(Math.round(all ** share)));

  test('the whole swells until it is as large in the widest picture as it is today, and stays so from then on', () => {
    const lots = lotsOf(world, 1920n);
    const [least, most] = [size(start), largestSize(world, root)];
    const count = { swells: 0, stays: 0 };
    let last = 0;
    const dates = Array.from({ length: 600 }, () => (lots.isSo() ? lots.date() : atAge(lots.share())));
    dates.sort((one, other) => Number(inOne(one) - inOne(other)));
    for (const date of dates) {
      const widest = widestOn(known, lots.thing(), date);
      expect(widest / slowly(world, root, date)).toBeCloseTo(1, 11);
      const large = (size(date) / widest) * (ruler.largest / most);
      expect(large).toBeGreaterThan(last * (1 - 1e-9));
      const isSwelling = Math.log2(size(date) / least) * standsForPartOf < Math.log2(most / least);
      if (!isSwelling) expect(large).toBeCloseTo(1, 9);
      count[isSwelling ? 'swells' : 'stays'] += 1;
      last = large;
    }
    expect(widestOn(known, root, present)).toBe(ruler.largest);
    expect(Math.min(count.swells, count.stays)).toBeGreaterThan(5);
  });

  test('a view that shows most of the whole goes along with it, any other stays as wide, and both come back', () => {
    const lots = lotsOf(world, 1921n);
    const count = { along: 0, narrower: 0, 'as wide': 0 };
    for (let walk = 0; walk < 400; walk += 1) {
      const chosen = lots.thing();
      const dates = Array.from({ length: 4 }, () => {
        return lots.isSo() ? lots.date() : atAge(lots.between(0.8, 1));
      });
      const [first] = dates as [ExactDate];
      const wide = lots.isSo() ? lots.width(chosen) : ruler.largest * 2 ** -lots.between(0, 12);
      const width = Math.min(widestOn(known, chosen, first), wide);
      const own = ownWidth(world, chosen, width, first);
      let now: { width: number; date: ExactDate; inFull?: number } = { width, date: first };
      for (const date of [...dates.slice(1), first]) {
        const { date: from, inFull, ...rest } = now;
        now = { ...wideOn(known, { ...rest, chosen, date: from }, date, inFull), date };
        expect(now.width / wideWith(world, chosen, own, date)).toBeCloseTo(1, 9);
        const isAlong = own * goesAlongWithin >= ruler.largest;
        count[isAlong ? 'along' : now.width < width * (1 - 1e-9) ? 'narrower' : 'as wide'] += 1;
        // Where nothing holds it back, not even its last digit is another one.
        if (!isAlong && now.inFull === undefined) expect(now.width).toBe(width);
      }
      expect(now.width / width).toBeCloseTo(1, 9);
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(10);
  });

  test('as time runs the width goes on as evenly as the whole grows', () => {
    const dates = Array.from({ length: 3000 }, (_, at) => atAge(at / 2999));
    for (const part of [1, 1 / goesAlongWithin, 0.999 / goesAlongWithin, 1e-2, 1e-6]) {
      const own = ruler.largest * part;
      const widths = dates.map((date) => {
        return wideOn(known, { chosen: root, width: own, date: present }, date).width;
      });
      for (const [at, width] of widths.entries()) {
        const [before, date] = [widths[at - 1] ?? width, dates[at] as ExactDate];
        const grown = widestOn(known, root, date) / widestOn(known, root, dates[at - 1] ?? date);
        expect(width / before).toBeGreaterThan(1 - 1e-12);
        expect(width / before).toBeLessThan(grown * (1 + 1e-12));
      }
      expect(widths.at(-1)).toBe(own);
    }
  });

  test('of what a click left over as much counts as before', () => {
    const lots = lotsOf(world, 1922n);
    let count = 0;
    for (let at = 0; at < 1500; at += 1) {
      const { width, date: from, ...rest } = lots.isSo() ? lots.view() : lots.viewOf(root);
      const view: View = { ...rest, width, date: lots.date() };
      const { chosen, date } = view;
      const words = `${JSON.stringify(view)} from ${JSON.stringify(from)}`;
      const mine = made(widened(known, view, from));
      const wide = wideWith(world, chosen, ownWidth(world, chosen, width, from), date);
      expect(mine.view.width / wide, words).toBeCloseTo(1, 9);
      if (mine.view === view) continue;
      expect(pixelsApart(world, mine.view, grownTo(world, view, wide)), words).toBeLessThan(JUMP);
      count += 1;
    }
    expect(count).toBeGreaterThan(100);
  });
});

test('where the recipe gives the whole no size, the ruler ends where the release says, on every date', () => {
  const known = knownIn(blockOf(HAND));
  const { ruler, start, present } = HAND.release;
  for (const date of [start, present]) {
    const view = { chosen: 'block:hand/village', width: 3, date };
    expect(widestOn(known, view.chosen, date)).toBe(ruler.largest);
    expect(wideOn(known, view, start)).toEqual({ width: 3 });
    expect(wideOn(known, { ...view, width: 1e9 }, present)).toEqual({ width: ruler.largest });
  }
});
