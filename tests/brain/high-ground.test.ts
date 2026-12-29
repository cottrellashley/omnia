import { beforeAll, describe, expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import { type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import { addSpan, type ExactDate, spanBetween } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { ballAt, bodyUnder } from '../oracles/ground.ts';
import { pictureOf, seenAt } from '../oracles/picture.ts';
import { middleOf } from '../oracles/pin.ts';
import { groundToMeet, lineOfSight, metUnder } from '../oracles/under-middle.ts';
import { randomWholes } from '../random.ts';
import { type TinyWorld, tinyWorld } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/*
 * Pictures from close over a ground that lies high over its ball. Such a view names a place on the ball, and knows nothing of
 * the high land there. The picture is told from where its line of sight comes to that land, and nothing in it moves.
 */

/** So many metres the ground of a tiny world is lifted. From close by that is many times the width of the picture. */
const LIFTED = 60;

/** A picture is told from the ground where that lies further from its middle than this share of its width. */
const OFF_THE_GROUND = 1 / 20;

describe.each<TinyWorld>(['one', 'two'])('high land in world %s', { timeout: 120_000 }, (name) => {
  const world = withLifted(coarser(tinyWorld(name), 4));
  const ground = world.parts.find((part) => part.kind === 'ground') as Ground;
  const date = duringThe(world, ground);
  const body = bodyUnder(world, ground.of) ?? ground.of;
  const radius = ballAt(world, body, date)?.radius ?? 0;
  const told = { ...groundToMeet(world, ground, radius, date), faces: [] };
  let known: Known;
  beforeAll(async () => {
    known = await knownFrom(await cooked(world));
  });

  const random = randomWholes(217n);
  const share = () => random(0, 1 << 30) / (1 << 30);
  const views = Array.from({ length: 200 }, (): View => {
    // From here the line of sight comes to the ground so far within it that it lies at its full height there.
    const place: Offset = [ground.across * 0.3 * (share() - 0.5), ground.across * 0.3 * (share() - 0.5)];
    const pair: Pair = pairOf(wayTo(told.compass, place, radius));
    const angles = { stars: pair, ground: pair };
    const width = 0.5 * 2 ** (9 * share());
    return { ...world.release.firstView, chosen: body, pin: { follows: 'body' }, angles, width, date };
  });

  test('the middle of the picture lies on it, or near enough', () => {
    let far = 0;
    for (const view of views) {
      const line = lineOfSight(world, view, ground);
      const { nearer = 0 } = metUnder(told, line) ?? {};
      const [x = 0, y = 0, z = 0] = line.at.map((axis, nth) => axis + nearer * (line.toEye[nth] ?? 0));
      const { at = [0, 0, 0] } = planned(view, body) ?? {};
      const off = Math.hypot(...at) * view.width - Math.hypot(x, y, z);
      expect(Math.abs(off), `at ${view.width} m`).toBeLessThan(0.1 + OFF_THE_GROUND * view.width);
      if (nearer > view.width) far += 1;
    }
    // Often enough the land stood more than a whole width before the middle that the view gives.
    expect(far).toBeGreaterThan(100);
  });

  test('nothing is seen anywhere else because of it, and all comes nearer by as much', () => {
    let towns = 0;
    for (const view of views) {
      const picture = pictureOf(world, view);
      const nearer = [body, ground.of].flatMap((thing) => {
        const { at } = planned(view, thing) ?? {};
        if (!at) return [];
        const [right, up, toward] = seenAt(picture, middleOf(world, thing, date));
        // The middle of the body lies millions of metres away, and that of the town right here.
        const near = 1e-3 / view.width + 1e-12 * Math.hypot(...at);
        expect(Math.hypot(at[0] - right, at[1] - up), `${thing} at ${view.width} m`).toBeLessThan(near);
        return [(toward - at[2]) * view.width];
      });
      const [first = 0, other = first] = nearer;
      expect(first).toBeGreaterThanOrEqual(0);
      expect(Math.abs(first - other)).toBeLessThan(0.01);
      if (nearer.length > 1) towns += 1;
    }
    // The mark of the town stood in some of them.
    expect(towns).toBeGreaterThan(10);
  });

  /** A thing as the plan of a view has it, if it does. */
  function planned(view: View, thing: Id) {
    return planOf(known, view, WINDOW).things.find((other) => other.thing === thing);
  }
});

/** A date in the life of a town, when most of it stands. */
function duringThe({ things, release: { present } }: World, { of }: Ground): ExactDate {
  const { life } = things.find(({ id }) => id === of) ?? {};
  const [start, end] = [life?.start.date ?? present, life?.end?.date ?? present];
  return addSpan(start, { days: Math.floor(0.8 * spanBetween(start, end).days), nanoseconds: 0 });
}

/** The same world with all of its ground so much higher. */
function withLifted(world: World): World {
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground' || !part.heights) return part;
    const { apart, rows } = part.heights;
    return { ...part, heights: { apart, rows: rows.map((row) => row.map((high) => high + LIFTED)) } };
  });
  return { ...world, parts };
}
