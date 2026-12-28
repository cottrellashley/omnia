import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Lean } from '../../contract/places.ts';
import type { Thing } from '../../contract/things.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { isSettled, type Plan, type Spot, type ThingSeen } from '../../engine/plan/plan.ts';
import { aboutAt } from '../oracles/about.ts';
import { shownInFront } from '../oracles/front.ts';
import { bodyUnder, placeOnGround } from '../oracles/ground.ts';
import { widestOn } from '../oracles/growth.ts';
import { clicked } from '../oracles/moves.ts';
import { alwaysAt, tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, heldBy, knownIn, wayTo, widthTo, withAll } from './known.ts';
import { extentOf, flattened, lotsOf, WINDOW, wayToGo } from './views.ts';

/*
 * A click leaves the picture whole. It draws all that it drew before, where it was, as strong as it was and as sharp as it
 * was, out of the pages that are held already. The thing just chosen may show more of itself, as its pages come.
 */

/** What a picture may be off by after a click, from what is rounded off, in widths of it. */
const HAIR = 1e-9;

/** What the last digits of a place on a ground stand for, in metres. */
const NANOMETRE = 1e-9;

/** Nobody sees a thing that is drawn as faintly as this, nor a crossing that has only gone so far. */
const HARDLY = 1e-6;

/** The first tiny world, with something more that goes round each of its bodies. So three things can be in detail at once. */
function crowded(): World {
  const world = tinyWorld('one');
  const moon = world.things.find(({ id }) => id === 'block:one/moon');
  if (!moon?.place || !('orbit' in moon.place)) throw new Error('The first tiny world has a moon.');
  // Not every body goes round something itself, so the orbit is counted from the axes of each.
  const lean: Lean = { by: 28.6, toward: 90, against: 'axes' };
  const place = { orbit: { ...alwaysAt(3e10, moon.place.orbit), lean } };
  const bodies = new Set(world.parts.flatMap(({ kind, of }) => (kind === 'body' ? [of] : [])));
  const more = world.things
    .filter(({ id }) => bodies.has(id))
    .map(({ id, life }): Thing => ({ ...moon, id: `${id}-by`, life, parent: id, place }));
  return { ...world, things: [...world.things, ...more] };
}

const CROWDED = 'a crowded world';
const CASES: readonly [string, () => World][] = [
  ...WORLDS.map((name): [string, () => World] => [`tiny world ${name}`, () => tinyWorld(name)]),
  [CROWDED, crowded],
];

describe.each(CASES)('%s', { timeout: 60_000 }, (name, worldOf) => {
  const world = worldOf();
  const block = blockOf(world);
  const { name: release, ruler } = world.release;
  /** All of it, held at once. */
  const all = knownIn(block);

  test('a click leaves all that is drawn as it was, with nothing held but what the picture rests on', () => {
    const lots = lotsOf(world, 91n);
    const count = { 'a thing': 0, 'a ball': 0, 'a globe': 0, 'an orbit': 0 };
    let third = 0;
    for (let walk = 0; walk < 700; walk += 1) {
      const first = lots.oneOf([lots.view, lots.viewInto, lots.viewOfGround])();
      const { away: _a, kept: _k, ...rest } = first;
      let view: View = lots.isSo(3) ? flattened(rest) : rest;
      for (let clicks = 0; clicks < 3; clicks += 1) {
        const before = planOf(all, view, WINDOW);
        const held = heldBy(before);
        expect(planOf(knownIn(block, held), view, WINDOW), JSON.stringify(view)).toEqual(before);
        const seen = before.things.map(({ thing }) => thing).filter((id) => id !== view.chosen);
        const isFromList = seen.length === 0 || lots.isSo(3);
        const id = isFromList ? lots.thing() : lots.oneOf(seen);
        // What is seen can be chosen at once. What stands on a list comes with its page.
        const page = { directory: { release, holds: 'thing', of: id } } as const;
        const known = knownIn(block, isFromList ? withAll(held, [page]) : held);
        const next = choose(known, view, id);
        if (!next) throw new Error(`Nothing came of a click on ${id} in ${JSON.stringify(view)}`);
        // What lies further away than this is not reached from the picture as it stands. The view opens there anew.
        const extent = extentOf(before);
        if (wayToGo(clicked(world, view, id), extent) > 1e7) break;
        // Where a picture is on its way beyond an end of the ruler, a click tells it from that end.
        if (extent.width < ruler.smallest || extent.width > widestOn(world, id, view.date)) break;
        const after = planOf(known, next, WINDOW);
        const words = `${id} in ${JSON.stringify(view)} to ${JSON.stringify(next)}`;
        // After a click, all places are counted from what it chose, however far away that is. What the two things lie in
        // says how far it is from the one to the other, to the last digit of how far out they lie in that.
        const far = wayToGo(view, extent) + wayToGo(next, extent);
        const out = farOut(before, [view.chosen, id]);
        const off = HAIR + far * 2e-15 + out * 2e-16 + (4 * NANOMETRE) / before.width;
        const dropped = expectAllStays(before, after, { view, next, off, words });
        // No more than two things are in detail at once. So where there were two before the click, one of them may go.
        if (dropped > 0) expect(view.kept, words).toBeDefined();
        count['a thing'] += before.things.length;
        count['a ball'] += before.things.filter(({ ball }) => ball).length;
        count['a globe'] += before.globes.length;
        count['an orbit'] += before.orbits.length;
        third += dropped;
        view = lots.isSo() ? next : widthTo(all, next, next.width * 2 ** lots.between(-0.5, 0.5));
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(10);
    if (name === CROWDED) expect(third).toBeGreaterThan(5);
  });

  /** Holds a plan after a click against the one before. It gives how many things are not drawn any more. */
  function expectAllStays(before: Plan, after: Plan, { view, next, off, words }: Click): number {
    // The click may have measured the width anew. All that is drawn is still told in shares of the width before it.
    expect(after.width / before.width, words).toBeCloseTo(1, 11);
    expect(after.eye?.perspective, words).toBeCloseTo(before.eye?.perspective ?? Number.NaN, 11);
    const ways = [next.chosen, next.kept?.thing ?? next.chosen].map((id) => {
      return wayTo(world, aboutAt(world, id, next.date).about);
    }) as [Id[], Id[]];
    const [first, second] = ways;
    // What an earlier click had kept had begun to fade. Where this one keeps it anew, it comes back in full.
    const isRenewed = view.kept?.thing === next.kept?.thing && view.kept?.since !== next.kept?.since;
    const isKnown = (id: Id) => ways.some((way) => way.includes(wayTo(world, id).at(-2) ?? id));
    // Of what was chosen or kept, the one that is neither any more stands in front like all else, with all that lies on it.
    const letGo = inSight(view).filter((id) => !inSight(next).includes(id));
    let dropped = 0;
    for (const thing of before.things) {
      const again = after.things.find((seen) => seen.thing === thing.thing);
      const inSpace = placeOnGround(world, thing.thing) ? bodyUnder(world, thing.thing) : thing.thing;
      // What the picture lies in is never in the way.
      const isLetGo = inSpace !== undefined && letGo.includes(inSpace) && thing.drawn !== 'contents';
      const front = isLetGo ? shownInFront(world, next, inSpace) : 1;
      if (front < 1) dropped += 1;
      if (!again) {
        // What has only just come out of the mark round it may be in there again by the last digit of the width at that.
        if (thing.strength < HARDLY) continue;
        expect(isKnown(thing.thing) && front > 0, `${thing.thing} is gone after ${words}`).toBe(false);
        dropped += 1;
        continue;
      }
      expectSameSpot(thing.at, again.at, off, words);
      expect(Math.abs(again.radius / thing.radius - 1) || 0, words).toBeLessThan(1e-11);
      // What lies on the way to the chosen thing is shown in full, and more of it than before.
      const isOnWay = first.includes(thing.thing);
      const inside = wayTo(world, thing.thing).at(-2) ?? thing.thing;
      const isMore = first.includes(inside) || (isRenewed && second.includes(inside));
      const drawn = isOnWay ? expect.stringMatching(MORE[thing.drawn]) : thing.drawn;
      // Right at the width at which a thing opens, the last digit of that width says whether it has.
      const isAtEdge = hasHardlyOpened(before, thing) || hasHardlyOpened(after, again);
      // Whether a globe stays one is asked below.
      if (thing.drawn !== 'globe' && !isAtEdge) expect(again.drawn, words).toEqual(drawn);
      if (isMore) expect(again.strength, words).toBeGreaterThan(thing.strength * front - 1e-6);
      else expect(again.strength, words).toBeCloseTo(thing.strength * front, 6);
      if (!isOnWay) expect(again.sign, words).toBeCloseTo(thing.sign, 6);
      expectSameBall(thing, again, words);
    }
    for (const globe of before.globes) {
      const again = after.globes.find(({ of }) => of === globe.of);
      if (!again && (dropped > 0 || globe.gone < HARDLY)) continue;
      expect(again?.gone, words).toBeGreaterThan(globe.gone - HARDLY);
      // Closer in, those digits say on which side of an edge between two tiles the middle lies.
      if (before.width < 1000 * NANOMETRE) continue;
      expect(again?.layers.map(tilesOf), words).toEqual(globe.layers.map(tilesOf).map(asClose));
    }
    for (const orbit of before.orbits) {
      const again = after.orbits.find(({ of }) => of === orbit.of);
      if (!again && !isKnown(orbit.of)) continue;
      expectSameSpot(orbit.at, again?.at, off, words);
      expect(again?.strength, words).toBeGreaterThan(orbit.strength - 1e-6);
    }
    for (const { of, on, lamp, strength } of before.shadows) {
      const again = after.shadows.find((shadow) => {
        return shadow.of === of && shadow.on === on && shadow.lamp === lamp;
      });
      if (!again && dropped > 0) continue;
      expect(again?.strength, `the shadow of ${of} on ${on} after ${words}`).toBeGreaterThan(strength - 1e-6);
    }
    for (const { thing } of before.lamps) {
      const isStill = after.lamps.some((lamp) => lamp.thing === thing);
      if (dropped === 0) expect(isStill, `${thing} gives no light after ${words}`).toBe(true);
    }
    expect(isSettled(before)).toBe(true);
    return dropped;
  }

  /** Whether a thing has only just begun to be drawn by what lies in it. */
  function hasHardlyOpened({ crossings }: Plan, { thing, drawn }: ThingSeen): boolean {
    return drawn === 'contents' && crossings.some(({ into, gone }) => into === thing && gone < HARDLY);
  }

  /** How many widths of a picture lie between its middle and that of the narrowest thing that all of these lie in. */
  function farOut({ things }: Plan, ids: readonly Id[]): number {
    const [way = [], ...others] = ids.map((id) => wayTo(world, id));
    const inner = way.findLast((id) => others.every((other) => other.includes(id)));
    return Math.hypot(...(things.find(({ thing }) => thing === inner)?.at ?? [0]));
  }

  /** What a picture is about, and what a click has kept, each with the body that it lies on. */
  function inSight({ chosen, kept, date }: View): Id[] {
    return [chosen, ...(kept ? [kept.thing] : [])].flatMap((id) => {
      const { about } = aboutAt(world, id, date);
      return [about, bodyUnder(world, about) ?? about];
    });
  }

  function expectSameBall(before: ThingSeen, after: ThingSeen, words: string): void {
    if (!before.ball) return;
    expect(after.ball, words).toMatchObject({ look: before.ball.look, material: before.ball.material });
    // The coarse looks go only where tiles cover all of them.
    if (after.ball?.layers.length === 0) return;
    const looks = (thing: ThingSeen) => thing.ball?.layers.map(({ axes: _, ...layer }) => layer);
    if (before.ball.layers.length > 0) expect(looks(after), words).toEqual(looks(before));
  }
});

/** A click: the views before and after it, how far places may be off, and what a message says of it. */
interface Click {
  readonly view: View;
  readonly next: View;
  readonly off: number;
  readonly words: string;
}

/** What more a click may show of the thing that it chooses, and of what that lies in. */
const MORE = { mark: /mark|contents/, ball: /ball|globe/, globe: /globe/, contents: /contents/ } as const;

function expectSameSpot(spot: Spot, again: Spot | undefined, off: number, words: string): void {
  const [aside, deep] = [Math.hypot(spot[0], spot[1]), Math.abs(spot[2])];
  const [right, up, toward] = spot.map((share, at) => share - (again?.[at] ?? Number.NaN)) as [
    number,
    number,
    number,
  ];
  // A turn that counts for nothing in the picture moves what lies far beside it by more.
  expect(Math.hypot(right, up), words).toBeLessThan(off + aside * HAIR + deep * 1e-14);
  expect(Math.abs(toward), words).toBeLessThan(off + (aside + deep) * HAIR);
}

/** All of a layer but for its axes, which are rounded off in another way after a click. */
function tilesOf({ axes: _, tiles, ...layer }: Plan['globes'][number]['layers'][number]) {
  return { ...layer, tiles: new Set(tiles.map((tile) => JSON.stringify(tile))) };
}

/** The same layer, with room for what is rounded off in the width at its globe. */
function asClose({ stretched, counts, ...layer }: ReturnType<typeof tilesOf>) {
  return { ...layer, stretched: expect.closeTo(stretched, 6), counts: expect.closeTo(counts, 6) };
}
