import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { widthOfArrival } from '../../engine/brain/arrival.ts';
import { calledIn } from '../../engine/brain/called.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { withClearRings } from '../../engine/brain/signs.ts';
import { SIGN, type ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { gone } from '../oracles/picture.ts';
import { filesOf, type TinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { chances, lotsOf, WINDOW } from './views.ts';

/* Which rings stand in a picture, and which places on the ground the picture is said to lie in. */

describe('rings that would lie on each other', () => {
  const lots = chances(401n);

  /** Some marks round the middle of a picture, most of them close together. */
  function marks(): readonly ThingSeen[] {
    const wide = 10 ** lots.between(-3, 0);
    return Array.from({ length: lots.whole(1, 12) }, (_, at): ThingSeen => {
      return {
        thing: `block:made-up/${at}`,
        drawn: 'mark',
        at: [lots.between(-wide, wide), lots.between(-wide, wide), lots.between(-wide, 0.5)],
        radius: 0,
        strength: lots.isSo(3) ? lots.share() : 1,
        sign: lots.isSo(5) ? 0 : 1,
        rank: lots.whole(0, 100),
        marks: [],
      };
    });
  }

  const extent = { width: 1, perspective: 0.8 };
  const spotOf = ([right, up, toward]: ThingSeen['at']) => {
    const away = 1 - extent.perspective * toward;
    return [right / away, up / away] as const;
  };
  const apart = (one: ThingSeen, other: ThingSeen) => {
    const [[x, y], [across, high]] = [spotOf(one.at), spotOf(other.at)];
    return Math.hypot(x - across, y - high) / SIGN;
  };

  test('no two of them stand on each other, and what is clear of all others stays as it is', () => {
    let [made, stayed] = [0, 0];
    for (let at = 0; at < 2000; at += 1) {
      const things = marks();
      const chosen = lots.oneOf(things).thing;
      const clear = withClearRings(things, extent, { chosen }, () => undefined);
      expect(clear.map(({ clear: _, ...seen }) => seen)).toEqual(things);
      const standing = clear.filter(({ sign }) => sign > 0);
      const ringOf = ({ strength, clear = 1 }: ThingSeen) => strength * clear;
      for (const one of standing) {
        const others = standing.filter((other) => other !== one);
        if (one.thing === chosen) expect(one.clear).toBeUndefined();
        if (others.every((other) => apart(one, other) >= 2)) {
          expect(one.clear).toBeUndefined();
          stayed += 1;
        }
        for (const other of others) {
          if (apart(one, other) > 1) continue;
          // Of two that lie on each other, the weaker one leaves at most what the stronger one does not fill.
          const [strong, weak] = [ringOf(one), ringOf(other)].sort((a, b) => b - a) as [number, number];
          expect(weak).toBeLessThanOrEqual(Math.max(1 - strong, 0) + 1e-9 + (strong === weak ? strong : 0));
          made += 1;
        }
      }
    }
    expect(made).toBeGreaterThan(1000);
    expect(stayed).toBeGreaterThan(200);
  });

  test('a ring goes gently while two marks come together, and the one that counts for more never does', () => {
    const [first, second] = [chances(7n), 0.0001];
    let last = 1;
    for (let far = 3 * SIGN; far > 0; far -= second) {
      const mark = (thing: Id, at: number, rank: number): ThingSeen => {
        return { thing, drawn: 'mark', at: [at, 0, 0], radius: 0, strength: 1, sign: 1, rank, marks: [] };
      };
      const things = [mark('block:made-up/low', far, 1), mark('block:made-up/high', 0, 2)];
      const [low, high] = withClearRings(
        first.isSo() ? things : things.toReversed(),
        extent,
        { chosen: 'block:made-up/nobody' },
        () => undefined,
      ).toSorted((one, other) => one.rank - other.rank);
      expect(high?.clear).toBeUndefined();
      const clear = low?.clear ?? 1;
      expect(clear).toBeLessThanOrEqual(last);
      expect(last - clear).toBeLessThan(0.02);
      last = clear;
    }
    expect(last).toBe(0);
  });

  test('that of what a thing lies in comes first, even where the thing itself is chosen', () => {
    const inside = new Map<Id, Id>([
      ['block:made-up/moon', 'block:made-up/world'],
      ['block:made-up/world', 'block:made-up/sun'],
    ]);
    for (let at = 0; at < 200; at += 1) {
      const mark = (thing: Id): ThingSeen => {
        const [spot, rank] = [[0, 0, 0] as const, lots.whole(0, 100)];
        return { thing, drawn: 'mark', at: spot, radius: 0, strength: 1, sign: 1, rank, marks: [] };
      };
      const things = [mark('block:made-up/moon'), mark('block:made-up/other'), mark('block:made-up/world')];
      const chosen = lots.oneOf(things.filter(({ thing }) => thing !== 'block:made-up/other')).thing;
      const seen = withClearRings(at % 2 ? things : things.toReversed(), extent, { chosen }, (thing) =>
        inside.get(thing),
      );
      const standing = seen.filter(({ clear = 1 }) => clear > 0).map(({ thing }) => thing);
      expect(standing).toEqual(['block:made-up/world']);
    }
  });
});

/** A globe with a ground in each tiny world. */
const GLOBES: Readonly<Record<TinyWorld, Id>> = { one: 'block:one/home', two: 'block:two/सूखा' };

describe.for(WORLDS)('towns on the ground of tiny world %s', { timeout: 60_000 }, (name) => {
  const globe = GLOBES[name];
  const lots = lotsOf(worldIn(filesOf(name)), 402n);
  const places = Array.from({ length: 24 }, (_, at) => ({
    id: `block:${name}/place-${at}` as Id,
    side: lots.side(),
    size: 10 ** lots.between(1, 6),
  }));
  const world: World = worldIn([
    ...filesOf(name),
    { path: 'places.yaml', text: places.map(asRecipe).join('\n---\n') },
  ]);
  const known = knownIn(blockOf(world));

  function asRecipe({ id, side, size }: (typeof places)[number], at: number): string {
    return `
thing: ${id}
names: [{ name: Place ${at}, language: en }]
life: { start: 300 }
parent: ${globe}
place: { ground: [${side.join(', ')}], plate: none }
reach: ${size}
rank: ${at + 1}
evidence: [{ source: block:${name}/made-up, sure: made up }]
`;
  }

  test('a place loses its sign and its name once the picture lies in it, and has both before', () => {
    const date = world.release.present;
    for (const { id, side } of places) {
      const view = (width: number): View => ({
        ...lots.viewOf(globe),
        away: undefined as never,
        pin: { follows: 'body' },
        angles: { stars: [0, 0], ground: side },
        date,
        width,
      });
      const way = known.thing(id);
      if (way === 'none' || !way) throw new Error('Every place is known.');
      const arrives = widthOfArrival(way.way, date);
      const isCalled = (width: number) => {
        const { away: _, kept: __, ...plain } = view(width);
        const plan = planOf(known, plain, WINDOW);
        return calledIn(known, plan, plain).some(({ thing }) => thing === id);
      };
      expect(isCalled(arrives / 2.1), `${id} from within`).toBe(false);
      const seen = planOf(known, view(1.01 * arrives), WINDOW).things.find(({ thing }) => thing === id);
      // From far out what lies on a globe is not out of its mark yet.
      if (seen) expect(seen.sign, `${id} from outside`).toBe(1);
    }
  });
});

describe.for(WORLDS)('names on the globe of tiny world %s', { timeout: 60_000 }, (name) => {
  const globe = GLOBES[name];
  const files = filesOf(name);
  const lots = lotsOf(worldIn(files), 404n);
  const side = lots.side();
  const [city, spot] = ['city', 'spot'].map((called) => `block:${name}/${called}` as Id) as [Id, Id];
  const recipes = [city, spot].map((id) => {
    return `
thing: ${id}
names: [{ name: ${id.split('/')[1]}, language: en }]
life: { start: 300 }
parent: ${globe}
place: { ground: [${side.join(', ')}], plate: none }
${id === city ? 'reach: 9000' : ''}
rank: 50
evidence: [{ source: block:${name}/made-up, sure: made up }]
`;
  });
  const world = worldIn([...files, { path: 'names.yaml', text: recipes.join('\n---\n') }]);
  const known = knownIn(blockOf(world));
  const date = world.release.present;
  const radius = Math.max(
    ...world.parts
      .flatMap((part) => ('phases' in part && part.of === globe ? part.phases : []))
      .map((phase) => phase.radius),
  );

  /** How strong the sign of a place is drawn in a view so many radii wide, before one makes room for another. */
  function signOf(id: Id, radii: number, chosen: Id = globe): number {
    const { away: _, kept: __, picked: ___, ...any } = lots.viewOf(globe);
    const angles = { stars: any.angles.stars, ground: side };
    const view: View = { ...any, chosen, pin: { follows: 'body' }, angles, date, width: radii * radius };
    const { strength = 0, sign = 0 } =
      planOf(known, view, WINDOW).things.find(({ thing }) => thing === id) ?? {};
    return strength * sign;
  }

  test('a place that is only a name comes out once the globe fills the picture, and one that has a size is there from space', () => {
    for (let radii = 12; radii > 2.5; radii /= 1.05) {
      expect(signOf(spot, radii), `${radii} radii`).toBe(0);
      expect(signOf(city, radii), `${radii} radii`).toBe(1);
      // Whoever has chosen it sees it from as far.
      expect(signOf(spot, radii, spot), `${radii} radii`).toBe(1);
    }
    let last = 0;
    for (let radii = 2.5; radii > 0.4; radii /= 1.01) {
      const sign = signOf(spot, radii);
      expect(sign).toBeGreaterThanOrEqual(last);
      expect(sign - last, `${radii} radii`).toBeLessThan(0.05);
      last = sign;
    }
    expect(last).toBe(1);
  });
});

describe.for(WORLDS)('places in a town on tiny world %s', { timeout: 60_000 }, (name) => {
  const globe = GLOBES[name];
  const files = filesOf(name);
  const lots = lotsOf(worldIn(files), 403n);
  const side = lots.side();
  const TOWN = { id: `block:${name}/new-town` as Id, size: 9000, parent: globe };
  // From a brick up to a county that reaches further than the town, and one that nothing is said of.
  const inIt = [0.1, 15, 400, 3000, 40_000, undefined].map((size, at) => {
    return { id: `block:${name}/in-town-${at}` as Id, size, parent: TOWN.id };
  });
  const recipes = [TOWN, ...inIt].map(({ id, size, parent }) => {
    return `
thing: ${id}
names: [{ name: ${id.split('/')[1]}, language: en }]
life: { start: 300 }
parent: ${parent}
place: { ground: [${side.join(', ')}], plate: none }
${size === undefined ? '' : `reach: ${size}`}
rank: 50
evidence: [{ source: block:${name}/made-up, sure: made up }]
`;
  });
  const world = worldIn([...files, { path: 'town.yaml', text: recipes.join('\n---\n') }]);
  const known = knownIn(blockOf(world));
  /** A view with all of them in its middle. */
  const over = (chosen: Id, width: number): View => {
    const { away: _, kept: __, picked: ___, ...any } = lots.viewOf(globe);
    const angles = { stars: any.angles.stars, ground: side };
    return { ...any, chosen, pin: { follows: 'body' }, angles, date: world.release.present, width };
  };
  /** How strong the sign of each of them is drawn, before one makes room for another. */
  const signsIn = (view: View) => {
    const { things } = planOf(known, view, WINDOW);
    return inIt.map(({ id }) => {
      const { strength = 0, sign = 0 } = things.find(({ thing }) => thing === id) ?? {};
      return strength * sign;
    });
  };

  test('come out by how large they are, and none of them before the town does', () => {
    const { groundJoin, arrival } = limits.pictures;
    for (let width = 1e6; width > 0.05; width /= 1.1) {
      const signs = signsIn(over(TOWN.id, width));
      for (const [at, { id, size }] of inIt.entries()) {
        const from = groundJoin.atRadii * Math.min(size ?? TOWN.size, TOWN.size);
        // Once one of them fills the picture, its sign goes.
        const filled = (2 * (size ?? 0)) / (arrival.percentOfPicture / 100);
        const left = size === undefined ? 1 : 1 - gone(width, filled, filled / 2);
        const sign = gone(width, from, from / 2) * left;
        expect(signs[at], `${id} in a view ${width} m wide`).toBeCloseTo(sign, 9);
      }
    }
  });

  test('have their signs over all that stands on the ground, and nothing in space has', () => {
    let seen = 0;
    for (let width = 1e9; width > 1; width /= 3) {
      const { eye, things } = planOf(known, over(TOWN.id, width), WINDOW);
      const radius = things.find(({ thing }) => thing === globe)?.radius ?? 0;
      for (const { thing, over = 0 } of things) {
        const isOnGround = thing === TOWN.id || inIt.some(({ id }) => id === thing);
        // Nothing is built higher than a thousandth of the radius of its ball.
        const high = isOnGround && eye?.perspective === 0 ? radius / 1000 : 0;
        expect(over, `${thing} in a view ${width} m wide`).toBeCloseTo(high, 9);
        if (high > 0) seen += 1;
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  test('stay after a click on something else, and go gently', () => {
    const [brick] = inIt.map(({ id }) => id) as [Id];
    // What is chosen itself is there from far out.
    const before = over(brick, 3000);
    expect(signsIn(before)[0]).toBe(1);
    const after = choose(known, before, TOWN.id);
    if (!after) throw new Error('The town is known.');
    expect(signsIn(after)).toEqual(signsIn(before));
    for (const times of [1.01, 1 / 1.01]) {
      let [view, last] = [after, signsIn(after)];
      for (let step = 0; step < 400; step += 1) {
        const next = zoomTo(known, view, view.width * times);
        if (!next) throw new Error('All of it is known.');
        const signs = signsIn(next);
        for (const [at, sign] of signs.entries()) {
          expect(Math.abs(sign - (last[at] ?? 0)), `${next.width} m`).toBeLessThan(0.04);
        }
        [view, last] = [next, signs];
      }
      if (times > 1) expect(last[0]).toBe(0);
    }
  });
});
