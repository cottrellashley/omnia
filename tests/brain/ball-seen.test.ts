import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Body } from '../../contract/parts.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { ballAt } from '../oracles/ground.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, type Held, knownIn, NOTHING_HELD, withAll } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/* What a plan says of a body that it draws as a ball: the light that it gives, and whether its coarse looks are here. */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const block = blockOf(world);
  const known = knownIn(block);

  function anyView(lots: Lots): View {
    return lots.oneOf([lots.view, lots.viewInto, lots.viewOfGround])();
  }

  /** Whether the ground of a body has any layer that a view would show. */
  function hasLayers(id: Id, { layers }: View): boolean {
    const shown = known.outside(id)?.maps.flatMap((map) => map.layers) ?? [];
    return shown.some((layer) => layer.shown === 'always' || layers.includes(layer.name));
  }

  test('a ball says whether its looks are held, so that "not here yet" is told from "nothing there"', () => {
    const lots = lotsOf(world, 161n);
    const count = { 'not here yet': 0, 'here, and shown': 0, 'nothing there': 0 };
    for (let at = 0; at < 400; at += 1) {
      const view = anyView(lots);
      let held: Held = NOTHING_HELD;
      for (let round = 0; round < 4; round += 1) {
        const plan = planOf(knownIn(block, held), view, WINDOW);
        for (const { thing, ball } of plan.things) {
          if (!ball) continue;
          const { parent } = known.outside(thing) ?? {};
          const page = parent === undefined ? undefined : known.outside(parent)?.inside;
          const isHere = page !== undefined && held.pages.has(page);
          const words = `${thing} after ${round} answers in ${JSON.stringify(view)}`;
          if (isHere || !hasLayers(thing, view)) expect(ball.areLooksHeld, words).toBe(true);
          if (ball.areLooksHeld) {
            count[ball.layers.length > 0 ? 'here, and shown' : 'nothing there'] += 1;
          } else {
            expect(isHere, words).toBe(false);
            expect(ball.layers, words).toEqual([]);
            count['not here yet'] += 1;
          }
        }
        held = withAll(held, plan.needs);
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(20);
  });

  test('a ball says what light it gives at the date', () => {
    const lots = lotsOf(world, 162n);
    const count = { shines: 0, dark: 0 };
    for (let at = 0; at < 1000; at += 1) {
      const view = anyView(lots);
      for (const { thing, ball } of planOf(known, view, WINDOW).things) {
        if (!ball) continue;
        const { light } = ballAt(world, thing, view.date) ?? {};
        const isLit = light !== undefined && light.watts > 0;
        const words = `${thing} in ${JSON.stringify(view)}`;
        expect(ball.light !== undefined, words).toBe(isLit);
        count[isLit ? 'shines' : 'dark'] += 1;
        if (!light || !ball.light) continue;
        expect(ball.light.watts / light.watts, words).toBeCloseTo(1, 9);
        expect(ball.light.kelvin / light.kelvin, words).toBeCloseTo(1, 9);
      }
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(20);
  });

  test('a sun that is none of the four lamps shines as well', () => {
    const { suns, among } = withSuns(6);
    const { release } = world;
    const { radius } = ballAt(among, suns[0] as Id, release.present) as { radius: number };
    const view: View = { ...release.firstView, chosen: suns[0] as Id, width: 60 * radius };
    const { things, lamps } = planOf(knownIn(blockOf(among)), view, WINDOW);
    const shining = things.filter(({ ball }) => ball?.light).map(({ thing }) => thing);
    expect(lamps).toHaveLength(4);
    expect(shining).toEqual(expect.arrayContaining(suns));
    for (const { thing, watts, kelvin } of lamps) {
      expect(things.find((other) => other.thing === thing)?.ball?.light).toEqual({ watts, kelvin });
    }
  });

  /** The same world with one of its suns so many times, side by side. */
  function withSuns(count: number): { readonly suns: Id[]; readonly among: World } {
    const { present } = world.release;
    const isSun = (id: Id) => (ballAt(world, id, present)?.light?.watts ?? 0) > 0;
    const sun = world.things.find(({ id }) => isSun(id)) as World['things'][number];
    const body = world.parts.find((part) => part.kind === 'body' && part.of === sun.id) as Body;
    const { radius } = ballAt(world, sun.id, present) as { radius: number };
    const suns = Array.from({ length: count }, (_, at) => `${sun.id}-${at}`);
    const things = suns.map((id, at) => {
      const angle = (2 * Math.PI * at) / count;
      const point = [15 * radius * Math.cos(angle), 15 * radius * Math.sin(angle), 0] as const;
      return { ...sun, id, place: { point } };
    });
    return {
      suns,
      among: {
        ...world,
        things: [...world.things, ...things] as World['things'],
        parts: [...world.parts, ...suns.map((of) => ({ ...body, of }))],
      },
    };
  }
});
