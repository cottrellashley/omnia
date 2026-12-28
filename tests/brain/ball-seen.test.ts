import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Body } from '../../contract/parts.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { inFull } from '../../engine/brain/widths.ts';
import { ballAt } from '../oracles/ground.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, type Held, knownIn, NOTHING_HELD, withAll } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/* What a plan says of a body that it draws as a ball: its shape, its light, and whether its coarse looks are here. */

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

  test('a ball is as flat as its recipe says, and round where the view lies flat on its ground', () => {
    const parts = world.parts.map((part) => {
      return part.kind === 'body'
        ? { ...part, phases: part.phases.map((phase) => ({ ...phase, flat: 0.2 })) }
        : part;
    });
    const flattened = knownIn(blockOf({ ...world, parts }));
    const lots = lotsOf(world, 163n);
    const count = { flat: 0, 'on its way': 0, round: 0 };
    for (let at = 0; at < 600; at += 1) {
      const view = anyView(lots);
      const { eye, things } = planOf(flattened, view, WINDOW);
      const share = Math.min(1, (eye?.perspective ?? 0) / inFull());
      for (const { thing, ball } of things) {
        if (!ball) continue;
        const words = `${thing} in ${JSON.stringify(view)}`;
        if (share === 0) expect(ball, words).not.toHaveProperty('flat');
        else expect(ball.flat, words).toBeCloseTo(0.2 * share, 12);
        count[share === 0 ? 'round' : share < 1 ? 'on its way' : 'flat'] += 1;
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(5);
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

  test('a mark and the line of an orbit know the look and the light of their body, and no more of it', () => {
    const lots = lotsOf(world, 163n);
    const count = { marks: 0, orbits: 0, 'on its way': 0, 'no body': 0 };
    for (let at = 0; at < 1500; at += 1) {
      const view = anyView(lots);
      const { things, orbits } = planOf(known, view, WINDOW);
      const words = JSON.stringify(view);
      /** What the oracle says that a body shows from afar. */
      const fromAfar = (id: Id) => {
        const exact = ballAt(world, id, view.date);
        if (!exact) return undefined;
        const { phase, from, share, light } = exact;
        return {
          look: phase.look,
          ...(from &&
            from.look !== phase.look && { from: { look: from.look, gone: expect.closeTo(share, 9) } }),
          ...(light && {
            light: { watts: expect.closeTo(light.watts, -15), kelvin: expect.closeTo(light.kelvin, 6) },
          }),
        };
      };
      for (const { thing, ball, afar } of things) {
        if (ball) {
          expect(afar, words).toBeUndefined();
          expect(ball, words).toMatchObject(fromAfar(thing) as object);
          continue;
        }
        expect(afar, words).toEqual(fromAfar(thing));
        count[afar ? 'marks' : 'no body'] += 1;
        if (afar?.from) count['on its way'] += 1;
      }
      for (const { of, afar } of orbits) {
        expect(afar, words).toEqual(fromAfar(of));
        count.orbits += 1;
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(10);
  });

  test('a lamp shows as much as its body does, and gives its light all the same', () => {
    const lots = lotsOf(world, 164n);
    const count = { whole: 0, partly: 0 };
    for (let at = 0; at < 3000; at += 1) {
      const view = anyView(lots);
      const { things, lamps } = planOf(known, view, WINDOW);
      for (const { thing, shows, watts } of lamps) {
        const words = `${thing} in ${JSON.stringify(view)}`;
        expect(shows, words).toBeGreaterThanOrEqual(0);
        expect(shows, words).toBeLessThanOrEqual(1);
        expect(watts, words).toBeGreaterThan(0);
        const body = things.find((other) => other.thing === thing);
        if (!body) continue;
        expect(shows, words).toBeCloseTo(body.strength, 12);
        count[shows === 1 ? 'whole' : 'partly'] += 1;
      }
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(10);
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
