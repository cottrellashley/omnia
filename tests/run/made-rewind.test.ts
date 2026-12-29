import { expect, test } from 'vitest';
import type { Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { TypicalTowns } from '../../contract/towns.ts';
import type { View } from '../../contract/view.ts';
import type { GroundOnBall } from '../../engine/brain/land.ts';
import { nextStays } from '../../engine/brain/lives-ahead.ts';
import { staysAsked } from '../../engine/brain/standing.ts';
import type { Known } from '../../engine/plan/known.ts';
import { coversOn, housesOnLevels } from '../../kit/templates/typical/sets.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { ballFrom } from '../brain/town.ts';
import { WINDOW } from '../brain/views.ts';
import { dateOf, RADIUS } from '../cook/town.ts';

// Two made grounds share the room for a picture. One still has covers from the date we left.
function ground(id: string, width: number): GroundOnBall {
  const ball = ballFrom({ id } as Outside, {
    spot: [0, 0],
    height: 0,
    width,
    heading: 0,
    tilt: 45,
    perspective: 0,
  });
  const levels = {
    covers: coversOn(RADIUS),
    houses: housesOnLevels({ towns: {} as TypicalTowns }, RADIUS),
    crowds: [11, 12, 13, 14, 15].map((level) => ({ level, largest: 15, reach: 45 })),
  };
  const pageFor = (sort: string, tile: Tile) => JSON.stringify([id, sort, tile]);
  const made = {
    rules: { levels },
    dates: { from: dateOf(1700), to: dateOf(1900) },
    pageFor,
    isSettled: () => true,
    shows: () => undefined,
    before: (sort: string, tile: Tile) =>
      id === 'one' && sort === 'covers' ? `later ${pageFor(sort, tile)}` : undefined,
  };
  return { ball, place: {}, there: 0, made } as unknown as GroundOnBall;
}

test.for([850, 1500])(
  'fading covers on rewind cannot leave a new request after the loader rests at %i m',
  (width) => {
    const view = { width, pace: STILL, date: dateOf(1800) } as View;
    const grounds = [ground('one', width), ground('two', width)];
    const picture = { view, balls: [], grounds };
    const held = new Set<PageName>();
    const late = new Map<PageName, number>();
    const known = {
      late,
      stays: (key: PageName) => (key.startsWith('later ') || held.has(key) ? {} : undefined),
    } as unknown as Known;
    const asked = () => staysAsked(known, view, WINDOW, [], grounds).flatMap(({ pages }) => pages);
    // Complete the order while the old covers are still here, then let every requested page arrive.
    const order = nextStays(
      known,
      WINDOW,
      { after: () => picture, wider: () => picture },
      (need) => 'stays' in need && !!known.stays(need.stays),
    );
    for (const need of [...order]) {
      if (typeof need === 'string' || !('stays' in need)) continue;
      held.add(need.stays);
      late.set(need.stays, 0);
    }
    expect(held.size).toBeGreaterThan(0);
    const fading = asked();
    expect(fading.length).toBeLessThanOrEqual(limits.line.stays.atMostPages);
    // The narrower picture still has room to borrow some covers.
    if (width === 850) expect(fading.some(({ isBeneath }) => isBeneath)).toBe(true);
    late.clear();
    const missing = asked().filter(({ page }) => !known.stays(page));
    expect(missing.map(({ page }) => page)).toEqual([]);
  },
);
