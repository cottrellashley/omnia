import { describe, expect, test } from 'vitest';
import type { PageName } from '../../contract/pages.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { BEGINS_AFTER, COMES_OUT } from '../../engine/brain/coming.ts';
import { outlookOf, planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import { type Ball, isSettled, type Plan } from '../../engine/plan/plan.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { blockOf, heldBy, knownIn } from './known.ts';
import { lotsOf, WINDOW } from './views.ts';

/*
 * The climate that the land of a globe shows: when a picture asks for its page, between which two maps its date lies, and how
 * the colours come over the land where that page is late.
 */

const world = tinyWorld('one');
const block = blockOf(world);
const known = knownIn(block);
const HOME = 'block:one/home';
const PAGE = known.outside(HOME)?.climate as PageName;

/** A view from which the home is a ball in the picture, at a date. */
function viewAt(date: ExactDate, lots = lotsOf(world, 9100n)): View {
  const view = { ...lots.viewOf(HOME), layers: [], marks: [], width: 6.4e6 * lots.between(3, 200) };
  const { away: _, kept: __, ...still } = view;
  return { ...still, date };
}

function homeIn({ things }: Plan): Ball | undefined {
  return things.find(({ thing }) => thing === HOME)?.ball;
}

/** The dates of the maps of the climate, in the recipe. */
const maps = world.climates[0]?.maps.map(({ date }) => date?.date as ExactDate) ?? [];

describe('a globe with a climate', () => {
  test('tells it wherever a layer of its map is there, and only there', () => {
    const lots = lotsOf(world, 9101n);
    const count = { told: 0, 'not told': 0 };
    for (let at = 0; at < 400; at += 1) {
      const view = viewAt(lots.date(HOME), lots);
      const ball = homeIn(planOf(known, view, WINDOW));
      if (!ball) continue;
      const isShown = world.parts.some((part) => {
        if (part.kind !== 'map on a globe' || part.of !== HOME || !part.life) return false;
        return compareDates(part.life.start.date, view.date) <= 0;
      });
      expect(ball.climate?.page, JSON.stringify(view)).toBe(isShown ? PAGE : undefined);
      count[isShown ? 'told' : 'not told'] += 1;
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(50);
  });

  test('tells the two maps that a date lies between, and how far it has gone from one to the next', () => {
    const lots = lotsOf(world, 9102n);
    const [first, last] = maps as [ExactDate, ExactDate];
    for (let at = 0; at < 100; at += 1) {
      const day = Math.round(lots.between(first.day, world.release.present.day));
      const seen = homeIn(planOf(known, viewAt({ day, nanoseconds: 0 }, lots), WINDOW))?.climate;
      const gone = Math.min(1, (day - first.day) / (last.day - first.day));
      const [before, after] = gone === 1 ? [1, 1] : [0, 1];
      expect(seen).toMatchObject({ page: PAGE, before, after, come: 1 });
      if (gone < 1) expect(seen?.gone).toBeCloseTo(gone, 9);
    }
  });

  test('asks for its page, and rests on it once it is held', () => {
    const view = viewAt({ day: maps[1]?.day ?? 0, nanoseconds: 0 });
    const whole = planOf(known, view, WINDOW);
    expect(isSettled(whole)).toBe(true);
    expect(whole.restsOn.pages).toContain(PAGE);
    const held = heldBy(whole);
    const without = knownIn(block, {
      ...held,
      pages: new Set([...held.pages].filter((page) => page !== PAGE)),
    });
    const plan = planOf(without, view, WINDOW);
    expect(plan.needs).toEqual([{ climate: PAGE }]);
    expect(homeIn(plan)).toEqual({ ...homeIn(whole), climate: undefined });
    expect(outlookOf(without, view, WINDOW).besides).toContainEqual({ climate: PAGE });
  });

  test('comes over the land evenly where its page was late, and until then the picture is not settled', () => {
    const view = viewAt({ day: maps[1]?.day ?? 0, nanoseconds: 0 });
    const came = (seconds: number): Known => ({ ...known, late: new Map([[PAGE, seconds]]) });
    for (const out of [-0.5, 0, 0.25, 0.5, 0.99, 1, 7]) {
      const plan = planOf(came(BEGINS_AFTER + out * COMES_OUT), view, WINDOW);
      expect(homeIn(plan)?.climate?.come, `${out}`).toBeCloseTo(Math.min(1, Math.max(0, out)), 9);
      expect(isSettled(plan), `${out}`).toBe(out >= 1);
    }
  });
});
