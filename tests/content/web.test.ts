import { expect, test } from 'vitest';
import { amountOfAll, crowdOf, type Fall, fallOf } from '../../contract/crowds.ts';
import { howManyOver } from '../../contract/members.ts';
import type { SwarmOutside } from '../../contract/outside.ts';
import { shareThere } from '../../engine/brain/by-date.ts';
import type { SwarmSeen } from '../../engine/plan/plan.ts';
import { FAINTEST } from '../../engine/plan/space.ts';
import { lookAt, PERSPECTIVE } from '../brain/strewn.ts';
import { WINDOW } from '../brain/views.ts';
import { pointsNamed } from '../oracles/strewn.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/* The galaxies of our own universe, held against what surveys have counted, and what a picture shows of them. */

/** As the Planck satellite measured it, against 100 km a second for each million parsecs. */
const HUBBLE = 0.674;
const MEGAPARSEC = 3.0857e22;

/** How many cubes of a million parsecs lie in all that can be seen. */
const CUBES = (4 / 3) * Math.PI * (4.4e26 / MEGAPARSEC) ** 3;

/**
 * The law that P. Schechter found, with the numbers of Blanton and others (2003): so many galaxies in each cube as bright as
 * the brightest common ones, and this power for how the fainter ones grow in number. Such a bright one gives 26 billion times
 * the red light of the Sun. In all colours, and with the warmth of its dust, that is taken as 2 x 10^37 W.
 */
const [PER_CUBE, POWER, COMMON] = [0.0149 * HUBBLE ** 3, -1.05, 2e37];

const swarmsOf = cosmos.parts.flatMap((part) => {
  return part.kind === 'swarm' && part.of === inCosmos('universe') ? [part] : [];
});
const galaxies = ['great galaxies', 'small galaxies'].map((name): Fall => {
  const swarm = swarmsOf.find((one) => one.name === name);
  if (!swarm?.each.light) throw new Error(`There are no ${name} that shine.`);
  return fallOf(swarm.each.light.watts, crowdOf(swarm));
});

test('at every depth the two gases and the two populations follow the same web through time', () => {
  const all = cosmos.parts.flatMap((part) => {
    if ((part.kind !== 'swarm' && part.kind !== 'cloud') || part.of !== inCosmos('universe')) return [];
    if (!('web' in part.spread)) return [];
    return [{ seed: part.seed, spread: part.spread, kind: part.kind }];
  });
  const seeds = new Set(all.map(({ seed }) => seed));
  expect(seeds.size).toBe(3);
  const byScale = [...seeds]
    .map((seed) => {
      const group = all.filter((one) => one.seed === seed);
      expect(group.map(({ kind }) => kind).sort()).toEqual(['cloud', 'cloud', 'swarm', 'swarm']);
      const first = group[0]?.spread;
      if (!first?.web.gathering) throw new Error('Missing history');
      for (const part of group) expect(part.spread).toEqual(first);
      const at = (date: string) => shareThere(first.web.gathering, dateOf(date));
      expect(at('-13700000000')).toBeLessThan(0.1);
      expect(at('-11500000000')).toBeGreaterThan(0.4);
      expect(at('2026-09-22')).toBe(1);
      return { size: first.web.voids, gathered: at('-13000000000') };
    })
    .sort((a, b) => a.size - b.size);
  expect(byScale.map(({ gathered }) => gathered)).toEqual(
    byScale.map(({ gathered }) => gathered).sort((a, b) => b - a),
  );
});

test('there are as many galaxies of each brightness as have been counted, to within a factor of two', () => {
  for (const times of [5, 3, 2, 1, 0.5, 0.25, 0.1, 0.03, 0.01]) {
    const counted = CUBES * PER_CUBE * howManyAbove(times);
    const told = galaxies.reduce((sum, fall) => sum + howManyOver(fall, times * COMMON), 0);
    expect(told / counted, `${times} times as bright as the common ones`).toBeGreaterThan(0.5);
    expect(told / counted, `${times} times as bright as the common ones`).toBeLessThan(2);
  }
});

test('all of them together give as much light as has been measured', () => {
  // Driver and others, 2016: 1.5 x 10^35 W for each cube, give or take 0.3.
  const each = galaxies.reduce((sum, fall) => sum + amountOfAll(fall), 0) / CUBES;
  expect(each).toBeGreaterThan(1.1e35);
  expect(each).toBeLessThan(1.8e35);
});

test('a picture of the web has a few bright points and very many faint ones, at every width', {
  timeout: 60_000,
}, () => {
  for (const width of [1.1e27, 1e26, 2.4e25, 8e24, 4e24, 1.4e24]) {
    const looking = { width, from: [116, 41] as const, date: dateOf('2026-09-22') };
    const { strewn, ...seen } = lookAt({ swarms: swarmsOf as unknown as SwarmOutside[] }, looking, WINDOW);
    // The slow oracle looks at one cell of every sixteen.
    const some = strewn.map((thing) => ({
      ...thing,
      swarms: thing.swarms.map((swarm) => ({
        ...swarm,
        cells: swarm.cells.filter((_, at) => at % 16 === 0),
      })),
    }));
    const { across, down } = WINDOW.quality;
    const lights = pointsNamed({ strewn: some, ...seen }, PERSPECTIVE)
      .filter(({ on: [right, up] }) => Math.abs(right) < 0.5 * (across / down) && Math.abs(up) < 0.5)
      .map(({ light }) => light)
      .filter((light) => light > 0.01)
      .toSorted((one, other) => other - one);
    const at = (share: number) => lights[Math.floor(share * lights.length)] as number;
    const said = `a picture ${width} m wide`;
    expect(lights.length * 16, said).toBeGreaterThan(5000);
    expect(at(0.5), said).toBeLessThan(0.2);
    expect(at(0.01) / at(0.5), said).toBeGreaterThan(5);
    expect(lights.filter((light) => light > 1).length / lights.length, said).toBeLessThan(1 / 8);
  }
});

test('a picture of the web has room for nearly all that shows by itself', () => {
  for (let power = 23.6; power < 27.1; power += 0.1) {
    const looking = { width: 10 ** power, from: [116, 41] as const, date: dateOf('2026-09-22') };
    const { strewn } = lookAt({ swarms: swarmsOf as unknown as SwarmOutside[] }, looking, WINDOW);
    // Of the swarm that makes up most of the picture. The others are on their way in or out.
    const laid = ({ cells }: SwarmSeen) => cells.reduce((sum, { members }) => sum + members, 0);
    const [most] = strewn.flatMap(({ swarms }) => swarms).toSorted((one, other) => laid(other) - laid(one));
    expect((most as SwarmSeen).faintest / FAINTEST, `a picture 10^${power.toFixed(1)} m wide`).toBeLessThan(
      4,
    );
  }
});

/** How many galaxies are over so many times as bright as the common ones, by that law, for each of those that it counts by. */
function howManyAbove(times: number): number {
  const [steps, most] = [4000, 60];
  const step = Math.log(most / times) / steps;
  let sum = 0;
  for (let one = 0; one < steps; one += 1) {
    const at = times * Math.exp((one + 0.5) * step);
    sum += at ** (POWER + 1) * Math.exp(-at) * step;
  }
  return sum;
}
