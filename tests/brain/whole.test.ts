import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { widened } from '../../engine/brain/moves.ts';
import { roomFor, wideOn, widestOn } from '../../engine/brain/whole.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { HAND } from '../oracles/by-hand.ts';
import { largestSize, ownWidth, sizeAt, widestOn as slowly, wideWith } from '../oracles/growth.ts';
import { grownTo } from '../oracles/moves.ts';
import { toNumber } from '../oracles/precise.ts';
import { dateInFinest, inFinest } from '../oracles/time.ts';
import { filesOf, type TinyWorld, tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { blockOf, knownIn, made, wayTo } from './known.ts';
import { lotsOf } from './views.ts';

/* Where the ruler ends on a date, and what a whole that grows makes of the width of a view, by decision note D-0192. */

const { standsForPartOf, standsForDoublings, slowsForDoublings, goesAlongWithin } = limits.pictures.whole;

/** The first tiny world, with a whole that doubles 87 times in its first instants, as ours did in inflation. */
const INFLATED = 'one, inflated';

function worldNamed(name: TinyWorld | typeof INFLATED): World {
  if (name !== INFLATED) return tinyWorld(name);
  const sizes = 'grows: with its age\n  sizes:\n';
  const first = `${sizes}
    - { metres: 3.4e-28, grows: by doubling }
    - { after: 10^-32 seconds, metres: 0.034 }
    - { after: 1 second, metres: 8.0e16 }
`;
  return worldIn(filesOf('one').map(({ path, text }) => ({ path, text: text.replace(sizes, first) })));
}

describe.for([...WORLDS, INFLATED] as const)('in tiny world %s', { timeout: 60_000 }, (name) => {
  const world = worldNamed(name);
  const known = knownIn(blockOf(world));
  const { ruler, start, present, firstView } = world.release;
  const root = wayTo(world, firstView.chosen)[0] as Id;
  const size = (date: ExactDate) => toNumber(sizeAt(world, root, date));
  const [born, all] = [inFinest(start), Number(inFinest(present) - inFinest(start))];
  /** The date at a share of all doublings of the age, which begins at the finest step of time. */
  const atAge = (share: number) => dateInFinest(born + BigInt(Math.round(all ** share)));
  /** From there on the whole is another size on each date: from some 60,000 years on, or from its first instants. */
  const grows = name === INFLATED ? 0.27 : 0.925;

  test('the whole swells until it is as large in the widest picture as it is today, and stays so from then on', () => {
    const lots = lotsOf(world, 1920n);
    const [least, most] = [size(start), largestSize(world, root)];
    const swells = Math.min(Math.log2(most / least) / standsForPartOf, standsForDoublings);
    expect(swells === standsForDoublings).toBe(name === INFLATED);
    const count = { swells: 0, stays: 0 };
    let last = 0;
    const early = () => atAge(grows + (1 - grows) * lots.share() ** 3);
    const dates = Array.from({ length: 600 }, () => (lots.isSo() ? lots.date() : early()));
    dates.sort(compareDates);
    for (const date of dates) {
      const widest = widestOn(known, lots.thing(), date);
      expect(widest / slowly(world, root, date)).toBeCloseTo(1, 11);
      const large = (size(date) / widest) * (ruler.largest / most);
      expect(large).toBeGreaterThan(last * (1 - 1e-9));
      const isSwelling = Math.log2(size(date) / least) < swells + Math.min(swells, slowsForDoublings);
      if (!isSwelling) expect(large).toBeCloseTo(1, 9);
      count[isSwelling ? 'swells' : 'stays'] += 1;
      last = large;
    }
    expect(widestOn(known, root, present)).toBe(ruler.largest);
    expect(Math.min(count.swells, count.stays)).toBeGreaterThan(5);
  });

  test('the whole slows down in the widest picture, and never stops dead', () => {
    const [least, most] = [size(start), largestSize(world, root)];
    const swells = Math.min(Math.log2(most / least) / standsForPartOf, standsForDoublings);
    /** How large it is on many dates in a row, and how large in the picture. In doublings since its start. */
    const seen = Array.from({ length: 4000 }, (_, at) => {
      const date = atAge(grows + (1 - grows) * (at / 4000) ** 2);
      return [size(date) / least, size(date) / widestOn(known, root, date)].map(Math.log2) as [
        number,
        number,
      ];
    }).filter(([grown], at, all) => grown < 3 * swells && grown > (all[at - 1]?.[0] ?? -1));
    const rates = seen.slice(1).map(([grown, large], at) => {
      const [grownBefore, largeBefore] = seen[at] as [number, number];
      return { step: grown - grownBefore, rate: (large - largeBefore) / (grown - grownBefore) };
    });
    expect(rates.length).toBeGreaterThan(20);
    expect(rates[0]?.rate).toBeCloseTo(1, 6);
    expect(rates.at(-1)?.rate).toBeCloseTo(0, 6);
    for (const [at, { step, rate }] of rates.entries()) {
      const before = rates[at - 1];
      if (!before) continue;
      expect(rate).toBeLessThan(before.rate + 1e-6);
      // It takes as many doublings on both sides of the date as it says, and loses its speed evenly over them.
      const most = (step + before.step) / 2 / (2 * Math.min(swells, slowsForDoublings));
      expect(before.rate - rate).toBeLessThan(most + 1e-6);
    }
  });

  test('a view that shows most of the whole goes along with it, any other stays as wide, and both come back', () => {
    const lots = lotsOf(world, 1921n);
    const count = { along: 0, narrower: 0, 'as wide': 0 };
    for (let walk = 0; walk < 400; walk += 1) {
      const chosen = lots.thing();
      const dates = Array.from({ length: 4 }, () => {
        return lots.isSo() ? lots.date() : atAge(lots.between(grows, 1));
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

test('the ruler scans a long history once and forgets it when the history is replaced', () => {
  let reads = 0;
  const date = (day: number) => ({ day, nanoseconds: 0 });
  const sizes = Array.from({ length: 16385 }, (_, i) => ({
    date: { date: date(i) },
    get metres() {
      reads++;
      return 1 + i;
    },
  }));
  const whole = {
    life: { start: { date: date(0) } },
    growth: { grows: 'evenly', sizes },
  } as unknown as Outside;
  const first = roomFor(whole, date(0));
  reads = 0;
  for (let day = 1024; day <= 16384; day += 1024) expect(roomFor(whole, date(day))).toBe(1 + day);
  expect(reads).toBeLessThan(64);
  const next = { ...whole, growth: { grows: 'evenly' as const, sizes: [{ metres: 1 }] } };
  expect(roomFor(next, date(0))).toBe(1);
  expect(first).toBeGreaterThan(1);
});
