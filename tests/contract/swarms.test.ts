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

test('a thing may have several swarms and clouds, each by a name of its own', () => {
  const both = `${RUBBLE}\n---\n${RUBBLE.replace('name: rubble', 'name: more rubble')}`;
  expect(partsWith(both).filter(({ of }) => of === 'block:good/ball')).toHaveLength(5);
  expect(() => partsWith(`${RUBBLE}\n---\n${RUBBLE}`)).toThrow(
    'There is a part "rubble" of "block:good/ball" already',
  );
});
