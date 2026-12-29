import { expect, test } from 'vitest';
import { type RecipeFile, readWorld } from '../../contract/world.ts';
import { noDeadEnds } from '../../cook/dead-ends.ts';
import { filesOf, WORLDS } from '../worlds/worlds.ts';

/* Whoever zooms into anything on a ground comes into what it is made of. */

const street = filesOf('street');

/** What is wrong in the small street once one of its files has been changed. */
function wrongIn(change: (text: string) => string, files: readonly RecipeFile[] = street): string[] {
  const changed = files.map(({ path, text }) => ({
    path,
    text: path === 'release.yaml' ? change(text) : text,
  }));
  return (readWorld(changed, noDeadEnds).faults ?? []).map(({ path, said }) => `${path}: ${said}`);
}

/** The street with nothing left in it that leads nowhere. */
function mended(text: string): string {
  return text
    .replace('look: gravel\n', 'look: gravel\n    material: gravel\n')
    .replace('look: metal }', 'look: metal, material: steel }')
    .replaceAll('material: tin,', 'material: copper,')
    .replace('name: tank, material: tin', 'name: tank, material: copper');
}

test('what nobody has said the material of is told, and so is a material without a sample, once', () => {
  expect(wrongIn((text) => text)).toEqual([
    'release.yaml: Nobody says what the layer "path" on the ground of "block:street/corner" is made of, so whoever zooms into it comes to an end. Give it a "material".',
    'release.yaml: Nobody says what a roof of the style "shed" on the ground of "block:street/corner" is made of, so whoever zooms into it comes to an end. Give it a "material".',
    'release.yaml: The material "tin" leads nowhere when it is "solid", so whoever zooms into a wall of the style "shed" on the ground of "block:street/corner" comes to an end. Give this state a "sample". A plain block is enough to begin with.',
  ]);
});

test('a street where everything leads somewhere is sound', () => {
  expect(wrongIn(mended)).toEqual([]);
});

test('each state of a material needs a sample of its own, and no fault is told where nothing is in that state', () => {
  // Tin has a sample here as long as it is solid.
  const withTin = (text: string) => {
    const sample = 'states: [{ state: solid, sample: block:matter/copper/block }, { state: molten }]';
    return mended(text).replace('states: [{ state: solid }]', sample);
  };
  expect(wrongIn(withTin)).toEqual([]);
  const [fault, ...others] = wrongIn((text) => {
    return withTin(text).replace('name: tank, material: copper', 'name: tank, material: tin, state: molten');
  });
  expect(fault).toMatch(
    /release\.yaml: The material "tin" leads nowhere when it is "molten", .* the part "tank"/,
  );
  expect(others).toEqual([]);
});

test('a part that has no material with a sample is told as well', () => {
  const [fault, ...others] = wrongIn((text) => {
    return mended(text).replace('name: tank, material: copper', 'name: tank, material: tin');
  });
  expect(fault).toContain('whoever zooms into the part "tank" on the ground');
  expect(others).toEqual([]);
});

test('what fills a thing leads somewhere on each date, or nothing is there', () => {
  const filled = (...fills: readonly string[]) => {
    const list = fills.map((fill) => `\n  - { ${fill} }`).join('');
    return wrongIn((text) => mended(text).replace('reach: 1e11\n', `reach: 1e11\nfilled with:${list}\n`));
  };
  const water = 'after: 2 years, material: water';
  expect(filled('material: brick', 'after: 1 years, material: nothing', water)).toEqual([]);
  const [fault, ...others] = filled('material: brick', 'after: 1 years, material: tin', water);
  expect(fault).toBe(
    'release.yaml: The material "tin" leads nowhere when it is "solid", so whoever zooms into what fills "block:street/space" comes to an end. Give this state a "sample". A plain block is enough to begin with.',
  );
  expect(others).toEqual([]);
});

test('what fills a thing has a first sample that is small enough to be asked for in time', () => {
  const large = `
specimen: block:street/large
names: [{ name: A large block, language: en }]
reach: 0.5
medium: { dark: "#101418", light: "#90989c" }
pieces: [{ made of: [{ ball: { radius: 0.4 }, wash: "#808080" }] }]
evidence: [{ source: block:street/made-up, sure: made up }]
---
material: jelly
names: [{ name: Jelly, language: en }]
states: [{ state: soft, sample: block:street/large }]
evidence: [{ source: block:street/made-up, sure: made up }]
`;
  const files = [...street, { path: 'large.yaml', text: large }];
  const [fault, ...others] = wrongIn((text) => {
    const list = '\n  - { material: brick }\n  - { after: 1 years, material: jelly }';
    return mended(text).replace('reach: 1e11\n', `reach: 1e11\nfilled with:${list}\n`);
  }, files);
  expect(fault).toMatch(
    /^release\.yaml: The first sample of the material "jelly" reaches 0\.5 m when it is "soft"/,
  );
  expect(others).toEqual([]);
});

test.each(WORLDS)('tiny world %s has no sample at all, and is let be', (name) => {
  expect(readWorld(filesOf(name), noDeadEnds).faults).toBeUndefined();
});
