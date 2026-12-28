import { describe, expect, test } from 'vitest';
import type { ExactDate } from '../../contract/time/dates.ts';
import { randomWholes } from '../random.ts';
import { materialsOf, tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { HAND, midnight, near, noon } from './by-hand.ts';
import { ballAt, bodyUnder, comeTo, groundUnder } from './ground.ts';
import { dateIn, inOne } from './time.ts';

/*
 * A lamp whose phases can be worked out by hand. It is a dark cloud at first. In the ten days from the eleventh of
 * January it shrinks, begins to shine and gets a surface. On the first of February it turns to iron. In the ten days
 * from the eleventh it grows and shines hotter, and in the four from the first of March it goes out and falls apart. The
 * mist round it never has a surface.
 */
const LAMP = worldIn([
  {
    path: 'lamp.yaml',
    text: `
release: lamp
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1e-3, largest: 1e6 }
account: made up
first view: { chosen: block:lamp/lamp, angles: { stars: [0, 0] }, width: 100 }

---
source: block:lamp/source
title: Worked by hand
licence: made for a test
credit: Nobody

---
thing: block:lamp/lamp
names: [{ name: Lamp, language: en }]
life: { start: 2000-01-01 00:00 }
rank: 1
evidence: [{ source: block:lamp/source, sure: made up }]

---
part: body
of: block:lamp/lamp
life: { start: 2000-01-02 00:00, end: 2000-04-01 00:00 }
phases:
  - { radius: 50, look: cloud, material: gas, surface: not stable }
  - { date: 2000-01-11 00:00, takes: 10 days, radius: 10, look: star, material: plasma, light: { watts: 400, kelvin: 3000 } }
  - { date: 2000-02-01 00:00, radius: 10, look: star, material: iron, light: { watts: 400, kelvin: 3000 } }
  - { date: 2000-02-11 00:00, takes: 10 days, radius: 20, look: star, material: iron, light: { watts: 800, kelvin: 5000 } }
  - { date: 2000-03-01 00:00, takes: 4 days, radius: 40, look: cloud, material: gas, surface: not stable }
evidence: [{ source: block:lamp/source, sure: made up }]

---
thing: block:lamp/mist
names: [{ name: Mist, language: en }]
life: { start: 2000-01-02 00:00 }
parent: block:lamp/lamp
place: { point: [100, 0, 0] }
rank: 1
evidence: [{ source: block:lamp/source, sure: made up }]

---
part: body
of: block:lamp/mist
phases: [{ radius: 5, look: cloud, material: gas, surface: not stable }]
evidence: [{ source: block:lamp/source, sure: made up }]
`,
  },
  materialsOf('block:lamp/source', 'gas', 'plasma', 'iron'),
]);
const [FEBRUARY, MARCH, APRIL] = [31, 60, 91];

test.for<[day: number, radius: number | undefined, light: [number, number] | undefined, hasGround: boolean]>([
  // Its thing is there from the first of January, and its ball a day later.
  [0, undefined, undefined, false],
  [1, 50, undefined, false],
  [10, 50, [0, 3000], true],
  [15, 30, [200, 3000], true],
  [19, 14, [360, 3000], true],
  [20, 10, [400, 3000], true],
  [FEBRUARY, 10, [400, 3000], true],
  [FEBRUARY + 10, 10, [400, 3000], true],
  // Half of the 400 W at 3000 K, and half of the 800 W at 5000 K.
  [FEBRUARY + 15, 15, [600, 13000 / 3], true],
  [FEBRUARY + 20, 20, [800, 5000], true],
  [MARCH, 20, [800, 5000], true],
  [MARCH + 1, 25, [600, 5000], true],
  [MARCH + 3, 35, [200, 5000], true],
  [MARCH + 4, 40, undefined, false],
  [APRIL, undefined, undefined, false],
])('day %i of the lamp', ([day, radius, light, hasGround]) => {
  const ball = ballAt(LAMP, 'block:lamp/lamp', midnight(day));
  const [watts, kelvin] = light ?? [];
  expect(ball?.radius).toEqual(radius);
  expect(ball?.light).toEqual(light && { watts, kelvin });
  expect(groundUnder(LAMP, 'block:lamp/lamp', midnight(day))?.body).toBe(
    hasGround ? 'block:lamp/lamp' : undefined,
  );
});

test('a ball on its way has two looks, and each has its share', () => {
  const at = (date: ExactDate) => {
    const { from, phase, share } = ballAt(LAMP, 'block:lamp/lamp', date) ?? {};
    return [from?.look, phase?.look, share];
  };
  expect(at(midnight(9))).toEqual([undefined, 'cloud', 1]);
  expect(at(midnight(10))).toEqual(['cloud', 'star', 0]);
  expect(at(noon(12))).toEqual(['cloud', 'star', 0.25]);
  expect(at(midnight(20))).toEqual([undefined, 'star', 1]);
});

test('what a ball is made of changes in one step, at the date', () => {
  const madeOf = (day: number) => {
    const { from, phase } = ballAt(LAMP, 'block:lamp/lamp', midnight(day)) ?? {};
    return [from?.material, phase?.material];
  };
  expect(madeOf(10)).toEqual(['gas', 'plasma']);
  expect(madeOf(FEBRUARY - 1)).toEqual([undefined, 'plasma']);
  expect(madeOf(FEBRUARY)).toEqual([undefined, 'iron']);
});

test('a ball has a ground of its own if its surface is stable at some date', () => {
  expect(bodyUnder(LAMP, 'block:lamp/lamp')).toBe('block:lamp/lamp');
  expect(bodyUnder(LAMP, 'block:lamp/mist')).toBeUndefined();
  expect(ballAt(LAMP, 'block:lamp/mist', midnight(50))?.radius).toBe(5);
  expect(groundUnder(LAMP, 'block:lamp/mist', midnight(50))).toBeUndefined();
});

test('what lies on a ground that is still coming goes out with it', () => {
  const [before, during, after] = [4, 9, 13].map((day) => groundUnder(HAND, 'block:hand/hut', midnight(day)));
  expect(before).toBeUndefined();
  expect([during?.body, during?.radius, during?.share]).toEqual(near(['block:hand/young', 0.15, 0.5]));
  expect([after?.body, after?.radius, after?.share]).toEqual(['block:hand/young', 0.2, 1]);
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const { things, parts } = tinyWorld(name);
  const balls = parts.flatMap((part) => (part.kind === 'body' ? part : []));

  test('no ball jumps where its recipe says that a change takes time', () => {
    const whole = randomWholes(48n);
    let changes = 0;
    for (const { of, phases } of balls) {
      for (const [at, phase] of phases.entries()) {
        const [from, end] = [phases[at - 1], comeTo(phase)];
        if (!from || !phase.date || !phase.takes || !end) continue;
        changes += 1;
        const [first, last] = [inOne(phase.date.date), inOne(end)];
        const radiusAt = (time: bigint) => ballAt(tinyWorld(name), of, dateIn(time))?.radius ?? 0;
        expect(radiusAt(first - 1n)).toBe(from.radius);
        expect(radiusAt(last)).toBe(phase.radius);
        for (const [before, after] of [
          [first - 1n, first],
          [last - 1n, last],
        ] as const) {
          expect(radiusAt(before) / radiusAt(after)).toBeCloseTo(1, 12);
        }
        const between = first + ((last - first) * BigInt(whole(0, 1000))) / 1000n;
        const [least, most] = [from.radius, phase.radius].toSorted((a, b) => a - b) as [number, number];
        expect(radiusAt(between)).toBeGreaterThanOrEqual(least);
        expect(radiusAt(between)).toBeLessThanOrEqual(most);
      }
    }
    expect(changes).toBeGreaterThan(0);
  });

  test('holds a ball for each way in which one can change', () => {
    const changes = balls.flatMap(({ phases }) => {
      return phases.slice(1).map(({ takes, surface }, at) => {
        const before = phases[at]?.surface;
        if (surface !== before) return surface === 'stable' ? 'gets a ground' : 'loses it';
        return takes ? 'looks another way' : 'is made of something else';
      });
    });
    const lives = balls.flatMap(({ of, life }) => {
      const thing = things.find(({ id }) => id === of);
      return life && thing ? [[life, thing.life] as const] : [];
    });
    if (name === 'one') {
      expect(new Set(changes)).toEqual(new Set(['looks another way', 'loses it', 'gets a ground']));
    } else {
      const ways = ['looks another way', 'is made of something else', 'gets a ground'];
      expect(new Set(changes)).toEqual(new Set(ways));
      // One ball comes after its thing, and another goes before it.
      const comes = lives.filter(([ball, thing]) => inOne(ball.start.date) > inOne(thing.start.date));
      const goes = lives.filter(([{ end }, thing]) => {
        return end && (!thing.end || inOne(end.date) < inOne(thing.end.date));
      });
      expect([comes.length, goes.length]).toEqual([1, 1]);
    }
  });
});
