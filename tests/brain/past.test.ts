import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { gone } from '../oracles/picture.ts';
import { filesOf, worldIn } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { chances, lotsOf, WINDOW } from './views.ts';

/* How far out the things lie whose marks and names stand round a view. Decision note D-0127 gives the rule. */

const lots = chances(4270n);

/** Stars beside the system of the first tiny world, all round it. */
const stars = Array.from({ length: 80 }, (_, at) => {
  const [longitude, high] = [lots.between(0, 2 * Math.PI), lots.between(-1, 1)];
  const flat = Math.sqrt(1 - high * high);
  const far = 10 ** lots.between(16, 18);
  const way = [flat * Math.cos(longitude), flat * Math.sin(longitude), high].map((part) => part * far);
  return { id: `block:one/star-${at}` as Id, way };
});

const recipes = stars.map(({ id, way: [x = 0, y = 0, z = 0] }) => {
  // The system goes round its galaxy, so they stand round where it is at the start of its round.
  return `
thing: ${id}
names: [{ name: ${id.split('/')[1]}, language: en }]
life: { start: -5000000000 }
parent: block:one/galaxy
place: { point: [${2.5e20 + x}, ${y}, ${z}] }
rank: 40
evidence: [{ source: block:one/made-up, sure: made up }]

---
part: body
of: ${id}
phases: [{ radius: 7e8, look: star, material: plasma, light: { watts: 4e26, kelvin: 5000 } }]
evidence: [{ source: block:one/made-up, sure: made up }]
`;
});

const files = [...filesOf('one'), { path: 'stars.yaml', text: recipes.join('\n---\n') }];
const world: World = worldIn(files);
const known = knownIn(blockOf(world));
const views = lotsOf(world, 4271n);
const date = { day: 0, nanoseconds: 0 };
/** What they are beside is the galaxy. Two steps deeper than that lies the planet. */
const [SYSTEM, PLANET, MOON]: readonly Id[] = ['block:one/system', 'block:one/home', 'block:one/moon'];
const GROUND = 6.371e6;

function viewOf(chosen: Id, width: number, stars: readonly [number, number]): View {
  const { away: _, kept: __, ...plain } = views.viewOf(chosen);
  const angles = { ...plain.angles, stars };
  return { ...plain, pin: { follows: 'body' }, layers: [], marks: [], angles, date, width };
}

function marksIn(view: View): ReadonlyMap<Id, ThingSeen> {
  const { things } = planOf(known, view, WINDOW);
  return new Map(
    things.filter(({ thing }) => stars.some(({ id }) => id === thing)).map((seen) => [seen.thing, seen]),
  );
}

/** The same picture where somebody has marked every star. Then none of them goes. */
function allMarked(view: View): ReadonlyMap<Id, ThingSeen> {
  return marksIn({ ...view, marks: stars.map(({ id }) => ({ thing: id, style: 'a ring' })) });
}

describe('the marks of the stars round a system', { timeout: 60_000 }, () => {
  const { atRadii } = limits.pictures.groundJoin;

  test('they stand in the picture of the system, and go as the picture goes into a planet', () => {
    let [stood, went, between] = [0, 0, 0];
    for (let at = 0; at < 400; at += 1) {
      const side = [lots.between(-180, 180), lots.between(-80, 80)] as const;
      const width = 10 ** lots.between(7, 15);
      const view = viewOf(PLANET as Id, width, side);
      const [all, left] = [allMarked(view), marksIn(view)];
      const part = 1 - gone(width, atRadii * GROUND, (atRadii * GROUND) / 2);
      for (const [thing, seen] of all) {
        const words = `${thing} at ${width}`;
        // What is left of a mark that has all but gone may be nothing at all in the last digit.
        if (part < 1e-9) expect(left.get(thing)?.strength ?? 0, words).toBeLessThan(1e-9);
        else expect((left.get(thing)?.strength ?? 0) / seen.strength, words).toBeCloseTo(part, 6);
        if (part === 1) stood += 1;
        else if (part === 0) went += 1;
        else between += 1;
      }
    }
    expect(Math.min(stood, went)).toBeGreaterThan(100);
    expect(between).toBeGreaterThan(5);
  });

  test('they stand however close the picture is to the system itself, for nothing lies between', () => {
    let count = 0;
    for (let at = 0; at < 60; at += 1) {
      const side = [lots.between(-180, 180), lots.between(-80, 80)] as const;
      const view = viewOf(SYSTEM as Id, 10 ** lots.between(7, 15), side);
      const [all, left] = [allMarked(view), marksIn(view)];
      expect([...left.keys()]).toEqual([...all.keys()]);
      for (const [thing, { strength }] of all) expect(left.get(thing)?.strength).toBe(strength);
      count += all.size;
    }
    expect(count).toBeGreaterThan(50);
  });

  test('one that is picked keeps its mark, and so do the planets over a moon and the planet that it goes round', () => {
    let count = 0;
    for (let at = 0; at < 80; at += 1) {
      const side = [lots.between(-180, 180), lots.between(-80, 80)] as const;
      const view = viewOf(PLANET as Id, 5e7, side);
      const [some] = [...allMarked(view).keys()];
      if (!some) continue;
      const picked = marksIn({ ...view, picked: some });
      expect([...picked.keys()]).toEqual([some]);
      expect(picked.get(some)?.strength).toBe(1);
      count += 1;
    }
    expect(count).toBeGreaterThan(20);
    // On the way to the moon lies the planet. Whoever stands over the moon still reads its name in the sky.
    let named = 0;
    for (let at = 0; at < 80; at += 1) {
      const side = [lots.between(-180, 180), lots.between(-60, 60)] as const;
      const { things } = planOf(known, viewOf(MOON as Id, 1e7, side), WINDOW);
      const planet = things.find(({ thing }) => thing === PLANET);
      if (!planet) continue;
      expect(planet.strength).toBe(1);
      named += 1;
    }
    expect(named).toBeGreaterThan(0);
  });

  test('none goes at once while the picture zooms', () => {
    let [last, fading] = [new Map<Id, number>(), 0];
    for (let width = 1e10; width > 1e7; width /= 1.01) {
      const view = viewOf(PLANET as Id, width, [20, 10]);
      const [all, left] = [allMarked(view), marksIn(view)];
      const now = new Map([...all.keys()].map((id) => [id, left.get(id)?.strength ?? 0]));
      for (const [id, strength] of last) {
        // One that has gone out over the edge of the picture is no longer seen at all.
        const then = now.get(id);
        if (then === undefined) continue;
        expect(Math.abs(strength - then), `${id} at ${width}`).toBeLessThan(0.03);
        if (then > 0 && then < strength) fading += 1;
      }
      last = now;
    }
    expect(fading).toBeGreaterThan(50);
  });
});
