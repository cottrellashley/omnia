import { describe, expect, test } from 'vitest';
import { amountOfAll, crowdOf, fallOf } from '../../contract/crowds.ts';
import type { Id } from '../../contract/names.ts';
import type { CloudOutside, SwarmOutside } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import { radiusOf } from '../../contract/spreads.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { PointSeen, SmallDisc, Spot } from '../../engine/plan/plan.ts';
import { ROOM } from '../../engine/plan/space.ts';
import { inArms } from '../oracles/strewn.ts';
import { lights, lookAt, lookAtAll, type SpaceSeen, type Strewn } from './strewn.ts';
import { chances, WINDOW } from './views.ts';

/* Galaxies that are seen from so far off that they show none of their stars: each goes over into one small disc. */

const YEAR = 365;
const ARMS = {
  number: 3,
  pitch: 14,
  strength: 0.8,
  turn: { period: { days: 9 * YEAR, nanoseconds: 0 }, zero: { day: 40, nanoseconds: 0 } },
};
const DISC = { disc: { radius: 5e20, half: 1.5e20, thick: 8e18, arms: ARMS } };
const STARS = lights({ seed: 1, count: 1e11, greatest: 100, spread: DISC });
const MIDDLE = lights({ seed: 2, count: 1e10, greatest: 50, spread: { ball: { radius: 1e20, half: 2e19 } } });
const GLOW = {
  name: 'glow',
  look: 'gas',
  material: 'gas',
  seed: 3,
  light: { watts: 6e36, kelvin: 9000 },
  spread: DISC,
} as CloudOutside;
/** A web of galaxies, which lie so far apart. */
const WEB = {
  radius: { least: 3e20, most: 1.2e21 },
  light: { watts: { least: 1.4e37, most: 1.25e38 }, kelvin: { least: 3900, most: 11_000 } },
};
const SPREAD = { web: { radius: 4.4e26, voids: 1.6e24 } };
const GALAXY: Strewn = { swarms: [STARS, MIDDLE], clouds: [GLOW] };

const wattsOf = (swarm: SwarmOutside) => {
  return swarm.each.light ? amountOfAll(fallOf(swarm.each.light.watts, crowdOf(swarm))) : 0;
};

const isDisc = (one: PointSeen): one is PointSeen & { readonly disc: SmallDisc } => one.disc !== undefined;
const discIn = ({ points }: SpaceSeen) => points.find(isDisc);
/** How strong a galaxy is drawn in full, and how strong as a small disc. */
const drawnAs = (seen: SpaceSeen, of: Id = 'block:strewn') => {
  const full = seen.strewn.find((one) => one.of === of)?.strength ?? 0;
  return [full, seen.points.filter(isDisc).find((one) => one.of === of)?.strength ?? 0] as const;
};

describe('a galaxy that looks smaller and smaller', () => {
  test('goes over evenly into one small disc, and gives all of its light all the while', () => {
    let before = 0;
    for (let width = 5e21; width < 2e23; width *= 1.01) {
      const seen = lookAt(GALAXY, { width, from: [30, 50] }, WINDOW);
      const [full, disc] = drawnAs(seen);
      expect(full + disc, `${width}`).toBeCloseTo(1, 9);
      expect(disc, `${width}`).toBeGreaterThanOrEqual(before);
      expect(disc - before, `${width}`).toBeLessThan(0.02);
      before = disc;
    }
    expect(before).toBe(1);
    expect(drawnAs(lookAt(GALAXY, { width: 5e21, from: [30, 50] }, WINDOW))).toEqual([1, 0]);
  });

  test('gives as much light as all that is in it, and lies as far across as most of that', () => {
    const width = 2e23;
    const { watts = 0, radius = 0 } = discIn(lookAt(GALAXY, { width, from: [30, 50] }, WINDOW)) ?? {};
    expect(watts / (wattsOf(STARS) + wattsOf(MIDDLE) + 6e36)).toBeCloseTo(1, 3);
    expect(radius * width).toBeGreaterThan(2e19 * 2);
    expect(radius * width).toBeLessThan(5e20);
  });

  test('never makes the brightness of a picture jump, with others beside it or alone', () => {
    const others = [
      { id: 'block:near', at: [9e21, 0, 0] },
      { id: 'block:far', at: [0, 4e22, -3e22] },
    ] as const;
    const all = [{ id: 'block:strewn', at: [0, 0, 0] } as const, ...others].map((one) => {
      return { ...one, strewn: GALAXY };
    });
    const web = {
      ...lights({ seed: 5, count: 2e10, greatest: 1e8, each: WEB, spread: SPREAD }),
      look: 'galaxies',
    };
    const amid = { id: 'block:all', at: [0, 0, 0], strewn: { swarms: [web] } } as const;
    for (const [name, some, most] of [
      ['amid a web', [amid, ...all], 1.1],
      ['three of them', all, 1.25],
      ['one alone', all.slice(0, 1), 1.25],
    ] as const) {
      let before: number | undefined;
      for (let width = 5e21; width < 2e24; width *= 1.01) {
        const { exposure } = lookAtAll(some, { width, from: [30, 50] }, WINDOW);
        const times = exposure / (before ?? exposure);
        expect(Math.max(times, 1 / times), `${name}, ${width}`).toBeLessThan(most);
        before = exposure;
      }
    }
  });
});

describe('the small disc', () => {
  const far = (from: Pair, date?: ExactDate, strewn = GALAXY) => {
    const disc = discIn(lookAt(strewn, { width: 2e23, from, ...(date && { date }) }, WINDOW))?.disc;
    if (!disc) throw new Error('It is not there.');
    return disc;
  };

  test('leans as the galaxy does', () => {
    for (const [from, up] of [
      [
        [70, 90],
        [0, 0, 1],
      ],
      [
        [-20, 0],
        [0, 1, 0],
      ],
      [
        [50, -90],
        [0, 0, -1],
      ],
      [
        [50, 30],
        [0, Math.cos(Math.PI / 6), 0.5],
      ],
    ] as const) {
      for (const [side, part] of far(from).up.entries()) expect(part).toBeCloseTo(up[side] as number, 9);
    }
  });

  test('is flat as far as its light lies in a disc, and all of a ball is round', () => {
    const [disc, ball] = [wattsOf(STARS) + 6e36, wattsOf(MIDDLE)];
    expect(far([0, 0]).flat).toBeCloseTo(disc / (disc + ball), 3);
    const round = far([0, 0], undefined, { swarms: [MIDDLE] });
    expect(round.flat).toBe(0);
    expect(round.armed).toBe(0);
    expect(round.arm).toBeUndefined();
  });

  test('has one of its arms where the galaxy in full has one, from every side and at every date', () => {
    const lot = chances(3n);
    for (let one = 0; one < 200; one += 1) {
      const from = [lot.between(-180, 180), lot.between(-90, 90)] as const;
      const date = { day: lot.whole(-900_000, 900_000), nanoseconds: 0 };
      const { arm } = far(from, date);
      const { radius } = discIn(lookAt(GALAXY, { width: 2e23, from, date }, WINDOW)) as PointSeen;
      const [full] = lookAt(GALAXY, { width: 1e21, from, date }, WINDOW).strewn;
      const [swarm] = full?.swarms ?? [];
      if (!arm || !full || !swarm) throw new Error('They are not there.');
      // Back into the disc itself, in radii of all its stars.
      const along = full.axes.map((axis: Spot) =>
        axis.reduce((sum, part, at) => sum + part * (arm[at] as number), 0),
      );
      const place = along.map((far) => (far * radius * 2e23) / radiusOf(DISC)) as [number, number, number];
      expect(place[2]).toBeCloseTo(0, 9);
      expect(inArms(DISC, place, swarm.arms), JSON.stringify({ from, date })).toBeGreaterThan(0.75);
      // Halfway to the next arm it is dark. No arm runs quite evenly, so neither is ever the very most.
      const turned = swarm.arms + 180 / ARMS.number;
      expect(inArms(DISC, place, turned)).toBeLessThan(0.6);
    }
  });
});

describe('a picture of many galaxies', () => {
  const lot = chances(11n);
  const all = Array.from({ length: 60 }, (_, one) => {
    const at = [lot.between(-2e23, 2e23), lot.between(-1e23, 1e23), lot.between(-1e23, 1e23)] as const;
    return { id: `block:galaxy-${one}` as Id, at, strewn: GALAXY };
  });

  test('shows every one of them, and not only as many as it has room for in full', () => {
    const { strewn, points } = lookAtAll(all, { width: 6e23, from: [90, 20] }, WINDOW);
    expect(all.length).toBeGreaterThan(ROOM.things);
    expect(strewn).toEqual([]);
    expect(
      points
        .filter(isDisc)
        .map(({ of }) => of)
        .toSorted(),
    ).toEqual(all.map(({ id }) => id).toSorted());
    for (const { watts, strength } of points) expect([watts > 0, strength]).toEqual([true, 1]);
  });

  test('shows the one that is near in full, amid the small discs of the others', () => {
    const [near] = all as [(typeof all)[number]];
    const { strewn, points } = lookAtAll(all, { width: 1e21, from: [90, 20], at: near.at }, WINDOW);
    expect(strewn.find(({ of }) => of === near.id)?.strength).toBe(1);
    expect(points.some(({ of }) => of === near.id)).toBe(false);
    expect(points.filter(isDisc).length).toBeGreaterThan(0);
  });
});

describe('what is no galaxy', () => {
  test('never goes over into a disc, however small it looks', () => {
    const web = lights({ seed: 5, count: 1e9, spread: { web: { radius: 1e22, voids: 1e21 } } });
    const each = {
      is: 'crowd',
      light: { watts: { least: 1e20, most: 1e22 }, kelvin: { least: 3000, most: 6000 } },
    };
    const belt = lights({ seed: 6, count: 1e9, spread: DISC, each: each as SwarmOutside['each'] });
    for (const [name, strewn] of Object.entries<Strewn>({
      'a web': { swarms: [web] },
      'what goes round one thing': { swarms: [belt] },
      'a cloud without any star': { clouds: [GLOW] },
    })) {
      for (const width of [1e21, 1e22, 1e23, 1e24]) {
        const seen = lookAt(strewn, { width, from: [30, 50] }, WINDOW);
        expect(seen.points, name).toEqual([]);
        expect(
          seen.strewn.map(({ strength }) => strength),
          name,
        ).toEqual([1]);
      }
    }
  });

  test('shows nothing at all before the first of its stars is there', () => {
    const at = (day: number) => ({ date: { date: { day, nanoseconds: 0 } } });
    const there = [
      { ...at(0), share: 0 },
      { ...at(1000), share: 1 },
    ] as unknown as SwarmOutside['there'];
    const young = { swarms: [{ ...STARS, there } as SwarmOutside] };
    const seen = (day: number) => {
      return lookAt(young, { width: 2e23, from: [30, 50], date: { day, nanoseconds: 0 } }, WINDOW);
    };
    expect(discIn(seen(-1))).toBeUndefined();
    expect((discIn(seen(500))?.watts ?? 0) / wattsOf(STARS)).toBeCloseTo(0.5, 3);
    expect((discIn(seen(2000))?.watts ?? 0) / wattsOf(STARS)).toBeCloseTo(1, 3);
  });
});
