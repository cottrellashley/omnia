import { describe, expect, test } from 'vitest';
import { goalOfClick, goalOfTwoClicks, spotIn } from '../../apps/omnia/clicks.ts';
import { type Room, spotsOf } from '../../apps/omnia/spots.ts';
import type { Around, Shown } from '../../engine/act/notices.ts';

/* Where a click into the picture leads that hits nothing with a name. */

const ROOM: Room = { across: 1200, down: 800, taken: [] };
const HOME: Around = { thing: 'block:made/home', name: 'Home', width: 2e7 };
const TOWN: Around = { thing: 'block:made/town', name: 'Town', width: 9000, isOnGround: true };
const AT = [0.25, -0.1] as const;

/** A picture so many metres wide, with so much round it. */
function shown(width: number, around: readonly Around[] = [HOME, TOWN]): Shown {
  return { view: { width }, around } as unknown as Shown;
}

test('a place on the page is told as the engine tells where a name stands', () => {
  for (const at of [[0, 0], AT, [-0.7, 0.45]] as const) {
    const [spot] = spotsOf(
      [{ thing: 'block:made/mark', name: 'Mark', at, radius: 0, strength: 1 }],
      ROOM,
      () => [32, 16],
      new Map(),
    );
    const [right, up] = spotIn(ROOM, spot?.x ?? 0, spot?.y ?? 0);
    expect([right, up]).toEqual([expect.closeTo(at[0], 12), expect.closeTo(at[1], 12)]);
  }
});

describe('one click', () => {
  test('among houses flies to what it hits, and the front of a house fills the picture', () => {
    for (const width of [2100, 300, 29]) {
      expect(goalOfClick(shown(width), AT)).toEqual({ spot: { at: AT, width: 28 } });
    }
  });

  test('closer than that takes it to the middle, and comes no closer', () => {
    for (const width of [28, 5, 2]) {
      expect(goalOfClick(shown(width), AT)).toEqual({ spot: { at: AT, width } });
    }
  });

  test('leads nowhere from high up, from right before a wall, and where no town is', () => {
    for (const nowhere of [
      shown(2200),
      shown(1.9),
      shown(300, [HOME]),
      shown(300, [HOME, { ...TOWN, isElsewhere: true }]),
      shown(300, []),
    ]) {
      expect(goalOfClick(nowhere, AT)).toBeUndefined();
    }
  });
});

describe('two clicks', () => {
  test('come closer to what they hit', () => {
    for (const wide of [shown(1e26, []), shown(2e7, [HOME]), shown(5000), shown(28), shown(0.5)]) {
      const width = expect.closeTo(0.36 * wide.view.width, -Math.log10(wide.view.width) + 9);
      expect(goalOfTwoClicks(wide, AT)).toEqual({ spot: { at: AT, width } });
    }
  });

  test('leave it at the flight on which the first one has set off', () => {
    for (const width of [2100, 300, 29]) expect(goalOfTwoClicks(shown(width), AT)).toBeUndefined();
  });
});
