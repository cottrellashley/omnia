import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { addSpan, type ExactDate, type Span, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, made } from './known.ts';
import { WINDOW } from './views.ts';

/* How the marks of things come and go where those begin and end. */

const STILL: Span = { days: 0, nanoseconds: 0 };
/** A million years for each second of watching. */
const FAST: Span = { days: 365_250_000, nanoseconds: 0 };
/** So many pictures a mark takes to come, and to go. */
const PICTURES = 60 * limits.fastTime.comesAndGoes.seconds;

/** How strong the mark of a thing, its line and its point of light are in the picture of a view. */
type Strength = readonly [mark: number, line: number, light: number];

describe.for(WORLDS)('where something in tiny world %s begins or ends', (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const furthest = made(
    zoomTo(known, { ...world.release.firstView, release: name }, world.release.ruler.largest),
  );
  const strengthOf = (view: View, id: Id): Strength => {
    const { things, orbits, points } = planOf(known, view, WINDOW);
    const seen = things.find(({ thing }) => thing === id);
    return [
      seen?.drawn === 'mark' ? seen.strength : 0,
      orbits.find(({ of }) => of === id)?.strength ?? 0,
      points.find(({ of }) => of === id)?.strength ?? 0,
    ];
  };
  /** The date so many pictures after another one, or before it, at that pace. */
  const picturesOn = (date: ExactDate, pictures: number) => {
    return addSpan(date, spanOf(toNanoseconds(FAST) * BigInt(pictures), 60n));
  };
  /** Every start and end that is seen from the thing it happens in, and the view of that. */
  const instants = world.things.flatMap(({ id, parent, life }) => {
    return [life.start.date, life.end?.date].flatMap((at, which) => {
      if (!parent || !at) return [];
      const inLife = picturesOn(at, which === 0 ? PICTURES : -PICTURES);
      // What goes round so fast is its ring alone, and that has no mark.
      const isOut = (view: View) => {
        const [mark, line] = strengthOf({ ...view, pace: FAST }, id);
        return strengthOf(view, id)[0] > 0.9 && Math.max(mark, line) > 0.999;
      };
      const clicked = choose(known, { ...furthest, date: inLife, pace: STILL }, parent);
      // Nothing is left over of what was looked at before the click.
      const { kept: _, away: __, ...chosen } = clicked ?? furthest;
      // Somewhere on the way in its mark is out, and it is no ball yet.
      for (let width = furthest.width; clicked && width > 1; width /= 2) {
        const view = zoomTo(known, chosen, width);
        if (view && isOut(view)) return [{ id, view, at, on: which === 0 ? 1 : -1 }];
      }
      return [];
    });
  });

  test('its mark is there from its first tick to its last while time stands still', () => {
    expect(instants.length).toBeGreaterThan(2);
    for (const { id, view, at, on } of instants) {
      const [first, before] = [
        addSpan(at, spanOf(on > 0 ? 0n : -1n)),
        addSpan(at, spanOf(on > 0 ? -1n : 0n)),
      ];
      expect(strengthOf({ ...view, date: first }, id)[0], id).toBeGreaterThan(0.9);
      expect(strengthOf({ ...view, date: before }, id), id).toEqual([0, 0, 0]);
    }
  });

  test('its mark, its line and its light come and go without a step while time runs', () => {
    for (const { id, view, at, on } of instants) {
      let last: Strength = [0, 0, 0];
      for (let picture = -2; picture <= PICTURES + 2; picture += 1) {
        const now = strengthOf({ ...view, date: picturesOn(at, on * picture), pace: FAST }, id);
        for (const [part, strength] of now.entries()) {
          expect(Math.abs(strength - (last[part] ?? 0)), `${id}, ${picture}`).toBeLessThan(2.5 / PICTURES);
        }
        if (picture <= 0) expect(now, id).toEqual([0, 0, 0]);
        if (picture === PICTURES) expect(Math.max(now[0], now[1]), id).toBeGreaterThan(0.999);
        last = now;
      }
    }
  });
});
