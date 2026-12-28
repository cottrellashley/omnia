import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Thing } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Plan, Spot, ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { ballAt } from '../oracles/ground.ts';
import { inFull, leftSince, middleIn, pictureOf, seenAt } from '../oracles/picture.ts';
import { lengthOf, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { subtract, type Vector } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, heldBy, isIn, knownIn, wayTo, withoutOthers } from './known.ts';
import { flattened, type Lots, lotsOf, sideWith, WINDOW, wayToGo } from './views.ts';

/*
 * Gate 5: a parent stands alone. What nobody has chosen is drawn from what its parent holds of it. Nothing that lies in it
 * is asked for, and the first picture after it is chosen is made from what is held already.
 */

/** How many pixels a planet is across, from the first at which it is close enough to show more than its coarse look. */
const ACROSS = [32, 128, 192, 256] as const;

/** What a picture may be off by, in widths of it, from what is rounded off. It is far less than a pixel. */
const HAIR = limits.pictures.pin.atMostPixels / 720 / 1000;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const block = blockOf(world);
  const known = knownIn(block);
  const planets = world.things.filter(({ id }) => (known.outside(id)?.maps.length ?? 0) > 0);
  const bodies = new Set(world.parts.flatMap((part) => (part.kind === 'body' ? [part.of] : [])));

  test('nothing that lies in anything else is asked for, and the picture is whole without it', () => {
    const lots = lotsOf(world, 121n);
    const count = { any: 0, planet: 0 };
    for (let at = 0; at < 2000; at += 1) {
      const planet = lots.oneOf(planets).id;
      const isBeside = lots.isSo();
      const view = isBeside
        ? viewBeside(lots, lots.thing(), planet, lots.between(8, 600))
        : lots.oneOf([lots.view, lots.viewInto, lots.viewOfGround])();
      const plan = planOf(withoutOthers(known, world, view), view, WINDOW);
      expect(plan, JSON.stringify(view)).toEqual(planOf(known, view, WINDOW));
      expect(plan.needs).toEqual([]);
      const seen = plan.things.find(({ thing }) => thing === planet);
      count[isBeside && seen && !isOpen(view, planet) ? 'planet' : 'any'] += 1;
    }
    expect(count.planet).toBeGreaterThan(200);
  });

  /** Whether a view may look into a thing. */
  function isOpen({ chosen, kept, date, width }: View, id: Id): boolean {
    const isKept = kept !== undefined && leftSince(kept.since, width) > 0;
    const named = [chosen, ...(isKept ? [kept.thing] : [])];
    return named.some((thing) => wayTo(world, aboutAt(world, thing, date).about).includes(id));
  }

  /**
   * A view of one thing, in which another one lies somewhere in the picture and is so many pixels across. The eye looks
   * along the line through both. In a flat picture each hides the other or is hidden, however far apart they are. In one
   * with depth the chosen thing stands behind the other: from as close by, all else is far away.
   */
  function viewBeside(lots: Lots, chosen: Id, other: Id, pixels: number, isFlat = lots.isSo()): View {
    const date = lots.date(lots.isSo() ? chosen : other);
    const { radius } = ballAt(world, other, date) ?? { radius: 1 };
    const { about } = aboutAt(world, chosen, date);
    /** How wide the view is at the other one. */
    const wide = (2 * radius * WINDOW.down) / pixels;
    const [first, second] = isFlat ? [about, other] : [other, about];
    // Counted from the side of the other one that faces the eye, which is as far from the eye as the width at it says.
    const apart = isFlat ? 0 : radius + distanceBetween(about, other, date);
    const width = wide + inFull() * apart;
    const [right, up] = [lots.between(-0.4, 0.4), lots.between(-0.4, 0.4)];
    const view: View = {
      release: world.release.name,
      chosen,
      pin: { follows: 'body' },
      angles: { stars: sideWith(world, chosen, first, second, date) },
      away: { since: width, by: [(right * wide) / width, (up * wide) / width, 0], turned: 0 },
      width,
      date,
      pace: STILL,
      layers: [],
      marks: [],
    };
    return isFlat ? flattened(view) : view;
  }

  /** How many metres the middles of two things lie apart. */
  function distanceBetween(one: Id, other: Id, date: ExactDate): number {
    const [from, to] = [one, other].map((id) => middleOf(world, id, date)) as [Vector, Vector];
    return toNumber(lengthOf(subtract(to, from)));
  }

  test.for(ACROSS)(
    'a planet chosen late, when it is %i pixels across, has a picture of its date at once',
    (pixels) => {
      const lots = lotsOf(world, 122n);
      let count = 0;
      for (let at = 0; at < 300; at += 1) {
        const planet = lots.oneOf(planets);
        const view = viewBeside(lots, lots.thing(), planet.id, pixels);
        const words = JSON.stringify(view);
        const plan = planOf(known, view, WINDOW);
        const seen = plan.things.find(({ thing }) => thing === planet.id);
        if (isOpen(view, planet.id) || !seen?.ball) continue;
        count += 1;
        // The picture shows the planet by what its parent holds of it, and rests on nothing else of it.
        const held = heldBy(plan);
        expect(isIn(held, insideOf(planet.id)), words).toBe(false);
        expect(
          plan.restsOn.directory.some(({ of }) => of === planet.id),
          words,
        ).toBe(false);
        expectRight(view, seen, words);

        const only = knownIn(block, held);
        const next = choose(only, view, planet.id);
        if (!next) throw new Error(`"${planet.id}" cannot be chosen in ${words}.`);
        const late = planOf(only, next, WINDOW);
        expect(late.chosen, words).toMatchObject({ thing: planet.id, state: 'there', about: planet.id });
        // It stands where it stood, and looks as it looked.
        const again = late.things.find(({ thing }) => thing === planet.id);
        const digits = HAIR + wayToGo(next, pictureOf(world, view)) * 1e-15;
        expectSamePlace(seen, again, { digits, words });
        expect(
          again?.ball?.layers.map(({ faces }) => faces),
          words,
        ).toEqual(seen.ball.layers.map(({ faces }) => faces));
        if (isMapped(planet, view.date)) expect(again?.ball?.layers.length, words).toBeGreaterThan(0);
        // Everything else that was there is still there.
        const ids = ({ things }: Plan) => things.map(({ thing }) => thing).sort();
        expect(ids(late), words).toEqual(ids(plan));
        // Now the page that says where it lies is asked for, and then what lies in it.
        const own = { directory: { release: name, holds: 'thing', of: planet.id } };
        const first = [...(planet.id === world.release.firstView.chosen ? [] : [own]), insideOf(planet.id)];
        expect(late.needs.slice(0, first.length), words).toEqual(first);
      }
      expect(count).toBeGreaterThan(50);
    },
  );

  function isMapped({ id, life }: Thing, date: ExactDate): boolean {
    return known.outside(id)?.maps.some((map) => isThere(date, map.life ?? life)) ?? false;
  }

  function insideOf(id: Id) {
    return { outsides: known.outside(id)?.inside ?? '' };
  }

  /** Holds a thing in a picture against the oracles: its place, its size and what it is at the date. */
  function expectRight(view: View, { thing, at, radius, ball }: ThingSeen, words: string): void {
    const { date } = view;
    const picture = pictureOf(world, view);
    const digits = HAIR + wayToGo(view, picture) * 1e-15;
    expectSameSpot(at, seenAt(picture, middleIn(world, view, thing)), { digits, words });
    const { phase, radius: large = 0 } = ballAt(world, thing, date) ?? {};
    expect(radius / (large / picture.width), words).toBeCloseTo(1, 12);
    if (!ball) return;
    expect(ball, words).toMatchObject({ look: phase?.look, material: phase?.material });
    expect(ball.state, words).toBe(phase?.state);
  }

  function expectSamePlace(seen: ThingSeen, again: ThingSeen | undefined, off: Off): void {
    expectSameSpot(again?.at ?? [Number.NaN, 0, 0], seen.at, off);
    const [radius, strength] = [seen.radius, seen.strength].map((size) => expect.closeTo(size, 9));
    expect(again, off.words).toMatchObject({ radius, strength, sign: seen.sign });
  }

  function expectSameSpot(spot: Spot, exact: Spot, { digits, words }: Off): void {
    const off = Math.hypot(...spot.map((share, on) => share - (exact[on] ?? 0)));
    expect(off, words).toBeLessThan(digits + Math.hypot(...exact) * 1e-9);
  }

  test('a moon that crosses a planet stands before it, while nothing of the ground is held', () => {
    const lots = lotsOf(world, 123n);
    let count = 0;
    for (let at = 0; at < 1500; at += 1) {
      const thing = lots.oneOf(planets);
      const planet = thing.id;
      const moons = world.things.filter(({ id, parent }) => parent === planet && bodies.has(id));
      const moon = lots.oneOf(moons).id;
      // The eye is on the side of the moon. Either of the two is chosen.
      const isFlat = lots.isSo();
      const [one, other] = isFlat ? [moon, planet] : [planet, moon];
      const beside = viewBeside(lots, one, other, lots.oneOf(ACROSS), isFlat);
      const view = lots.isSo() ? beside : choose(known, beside, other);
      if (!view || ![moon, planet].every((id) => ballAt(world, id, view.date))) continue;
      count += 1;
      const words = JSON.stringify(view);
      const bare = planOf(withoutTiles(known), view, WINDOW);
      const [before, behind] = [moon, planet].map((id) => bare.things.find(({ thing }) => thing === id));
      if (!before || !behind) throw new Error(`One of the two is missing in ${words}.`);
      for (const one of [before, behind]) expectRight(view, one, words);
      expect(before.at[2], words).toBeGreaterThan(behind.at[2] + behind.radius);
      expect(Math.hypot(before.at[0] - behind.at[0], before.at[1] - behind.at[1])).toBeLessThan(HAIR);
      // The coarse look of the ground stands in for all of its tiles.
      if (isMapped(thing, view.date)) expect(behind.ball?.layers.length, words).toBeGreaterThan(0);
      // With the tiles, all of the picture is the same but for the globe itself.
      const whole = planOf(known, view, WINDOW);
      const { lamps, shadows, orbits, crossings, eye, chosen, centre } = whole;
      expect(bare, words).toMatchObject({ lamps, shadows, orbits, crossings, eye, chosen });
      expect(bare.centre?.thing).toBe(centre?.thing);
      expect(bare.things.map(({ thing, at }) => ({ thing, at }))).toEqual(
        whole.things.map(({ thing, at }) => ({ thing, at })),
      );
    }
    expect(count).toBeGreaterThan(100);
  });
});

/** How far a place may be off, in widths of the picture, and what a message says of it. */
interface Off {
  readonly digits: number;
  readonly words: string;
}

/** What is known while no tile is held, and no page of the directory that speaks of any. */
function withoutTiles(known: Known): Known {
  return { ...known, tiles: () => undefined, isHeld: () => false };
}
