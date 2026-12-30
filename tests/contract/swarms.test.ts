import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Part } from '../../contract/parts.ts';
import { readWorld } from '../../contract/world.ts';

const GOOD = readFileSync(new URL('./good.yaml', import.meta.url), 'utf8');

/** The parts of the good world, with one more recipe beside them. */
function partsWith(recipe: string): readonly Part[] {
  const files = [
    { path: 'good.yaml', text: GOOD },
    { path: 'more.yaml', text: recipe },
  ];
  const { world, faults } = readWorld(files);
  if (!world) throw new Error(faults.map(({ line, said }) => `${line}: ${said}`).join('\n'));
  return world.parts;
}

const RUBBLE = `
part: swarm
name: rubble
of: block:good/ball
look: rubble
material: rock
seed: 7
count: 1e12
greatest: 2e6
each: { radius: { least: 0.01, most: 10 } }
spread: { disc: { radius: 1.4e7, hole: 7e6, thick: 10 } }
evidence: [{ source: block:good/source, sure: example }]
`;

test('a swarm holds what its recipe says, and nothing that it leaves out', () => {
  const rubble = partsWith(RUBBLE).find(({ name }) => name === 'rubble');
  expect(rubble).toEqual({
    kind: 'swarm',
    of: 'block:good/ball',
    name: 'rubble',
    look: 'rubble',
    material: 'rock',
    seed: 7,
    count: 1e12,
    greatest: 2e6,
    each: { radius: { least: 0.01, most: 10 } },
    spread: { disc: { radius: 1.4e7, hole: 7e6, thick: 10 } },
    evidence: [{ source: 'block:good/source', sure: 'example' }],
    account: 'first',
  });
});

test('a member may stand for many', () => {
  const each = (is: string) => RUBBLE.replace('each: {', `each: { is: ${is},`);
  expect(partsWith(each('crowd')).find(({ name }) => name === 'rubble')).toMatchObject({
    each: { is: 'crowd', radius: { least: 0.01, most: 10 } },
  });
  expect(() => partsWith(each('haze'))).toThrow('Give one of these: crowd.');
  const light = 'light: { watts: { least: 1, most: 2 }, kelvin: { least: 4000, most: 5000 } }';
  expect(() => partsWith(each('crowd').replace(/radius: \{ least: 0.01, most: 10 \}/, light))).toThrow(
    'A crowd has a size. Give its "radius" too.',
  );
});

test('a cloud that says nothing of rags is an even haze', () => {
  const haze = partsWith(`
part: cloud
name: haze
of: block:good/all
look: gas
material: gas
seed: 0
spread: { ball: { radius: 1e20 } }
light: { watts: 1e30, kelvin: 4000 }
evidence: [{ source: block:good/source, sure: made up }]
`).find(({ name }) => name === 'haze');
  expect(haze).toMatchObject({ kind: 'cloud', rags: 0, spread: { ball: { radius: 1e20 } } });
  expect(haze).not.toHaveProperty('dims');
  expect(haze).not.toHaveProperty('there');
});

test('the gas of a web lies in a web, and its knots have a colour of their own', () => {
  const gas = partsWith(`
part: cloud
name: gas of the threads
of: block:good/all
look: gas
material: gas
seed: 5
rags: 1
spread: { web: { radius: 1e20, voids: 1e18 } }
light: { watts: 1e30, kelvin: 40000, knots: 3200 }
evidence: [{ source: block:good/source, sure: made up }]
`).find(({ name }) => name === 'gas of the threads');
  expect(gas).toMatchObject({
    kind: 'cloud',
    spread: { web: { radius: 1e20, voids: 1e18 } },
    light: { watts: 1e30, kelvin: 40000, knots: 3200 },
  });
});

test('a web can gather while its light fades and refuses time running backwards in the recipe', () => {
  const gas = `
part: cloud
name: gathering
of: block:good/all
look: gas
material: gas
seed: 5
rags: 1
spread:
  web:
    radius: 1e20
    voids: 1e18
    gathering: [{ date: 1900, share: 0.3 }, { date: 1910, share: 0.8 }]
there: [{ date: 1900, share: 1 }, { date: 1910, share: 0 }]
light: { watts: 1e30, kelvin: 40000 }
evidence: [{ source: block:good/source, sure: made up }]
`;
  expect(partsWith(gas).find(({ name }) => name === 'gathering')).toMatchObject({
    spread: { web: { gathering: [{ share: 0.3 }, { share: 0.8 }] } },
  });
  expect(() => partsWith(gas.replace('0.8', '0.2'))).toThrow('cannot fall');
  expect(() => partsWith(gas.replace('0.8', '1.2'))).toThrow();
  expect(() => partsWith(gas.replace('1910', '1890'))).toThrow();
});

test('a field needs a dated volume at each temperature in a glowing ball', () => {
  const grid = 'A_'.repeat(2048);
  const gas = `
part: cloud
name: measured field
of: block:good/all
look: gas
material: gas
seed: 5
spread: { ball: { radius: 1e20 } }
light: { watts: 1e30, kelvin: 40000 }
field:
  - { date: 1800, kelvin: 40000, grid: "${grid}" }
  - { date: 1900, kelvin: 20000, grid: "${grid}" }
evidence: [{ source: block:good/source, sure: made up }]
`;
  expect(partsWith(gas).find(({ name }) => name === 'measured field')).toMatchObject({
    field: [
      { kelvin: 40000, grid },
      { kelvin: 20000, grid },
    ],
  });
  expect(() => partsWith(gas.replace(grid, grid.slice(1)))).toThrow('4096');
  expect(() => partsWith(gas.replace(grid, `/${grid.slice(1)}`))).toThrow('4096');
  expect(() => partsWith(gas.replace('1800', '1910'))).toThrow('in order');
  expect(() => partsWith(gas.replace('40000', '20000'))).toThrow('temperature');
  expect(() => partsWith(gas.replace('ball:', 'web:').replace('1e20', '1e20, voids: 1e18'))).toThrow(
    'ball glowing',
  );
});

test('a thing may have several swarms and clouds, each by a name of its own', () => {
  const both = `${RUBBLE}\n---\n${RUBBLE.replace('name: rubble', 'name: more rubble')}`;
  expect(partsWith(both).filter(({ of }) => of === 'block:good/ball')).toHaveLength(5);
  expect(() => partsWith(`${RUBBLE}\n---\n${RUBBLE}`)).toThrow(
    'There is a part "rubble" of "block:good/ball" already',
  );
});

/** What is wrong with a swarm of rubble in some spread, round a ball of the good world. */
function wrongWith(of: string, more: string): string | undefined {
  const text = RUBBLE.replace('good/ball', `good/${of}`)
    .replace('most: 10', 'most: 1')
    .replace(/spread: .*/, more);
  return readWorld([
    { path: 'good.yaml', text: GOOD },
    { path: 'more.yaml', text },
  ]).faults?.[0]?.said;
}

test('what lies round a ball is held against it only while both are there', () => {
  const eleven = 'spread: { ball: { radius: 11 } }';
  // This one is 10 m large until the year 1200, and 12 m after it. At first it was a cloud of 1e15 m.
  expect(wrongWith('restless', eleven)).toBeUndefined();
  expect(wrongWith('restless', `life: { start: 1300 }\n${eleven}`)).toMatch(/radius of 12 m/);
  expect(wrongWith('restless', `life: { start: 1190, end: 1300 }\n${eleven}`)).toBeUndefined();
  expect(wrongWith('restless', 'spread: { ball: { radius: 9 } }')).toMatch(/radius of 10 m/);
  // This one is a ball of 10 m from 600 to 1700, and there from 500 to 1800. Its first phase has a date.
  const small = (life: string) => wrongWith('gathering', `life: ${life}\nspread: { ball: { radius: 10 } }`);
  expect(small('{ start: 550, end: 1600 }')).toBeUndefined();
  expect(small('{ start: 650, end: 1750 }')).toBeUndefined();
  expect(small('{ start: 650, end: 690 }')).toMatch(/radius of 10 m/);
  expect(small('{ start: 650, end: 1600 }')).toMatch(/radius of 10 m/);
});

test('nothing in a swarm goes round faster than light, and all that is slower may', () => {
  const light = 299_792_458;
  const disc = 'spread: { disc: { radius: 1e15, hole: 1e13, thick: 1e12 } }';
  /** The days in which something comes round once at a distance, at so many times the speed of light. */
  const days = (far: number, times: number) => ((2 * Math.PI * far) / (times * light) / 86_400).toFixed(9);
  const rounds = (way: string, period: string, radius?: number) => {
    const held = radius === undefined ? '' : `, radius: ${radius}`;
    return `${disc}\nrounds: { way: ${way}, period: ${period} days${held} }`;
  };
  // As planets do, the speed goes with one over the root of the distance: 100 times as near is 10 times as fast.
  const ways = [
    (times: number) => rounds('as one piece', days(1e15, times)),
    (times: number) => rounds('at one speed', days(3e13, times), 3e13),
    (times: number) => rounds('as planets do', days(1e15, times / 10), 1e15),
  ];
  for (const at of ways) {
    expect(wrongWith('all', at(0.999))).toBeUndefined();
    expect(wrongWith('all', at(1.001))).toMatch(/go round faster than light, and nothing can/);
    expect(wrongWith('all', at(3))).toMatch(/go round 3 times as fast as light, and nothing can/);
  }
});
