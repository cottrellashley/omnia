import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { packsAsked } from '../../cook/command/pack.ts';

/*
 * Beside the map of New York lies a file that points to packs with all of the city. Nothing but a build reads it, and a
 * build goes on without a pack where the file is wrong, or where no pack fits. So these tests say so.
 */

const asked = packsAsked(resolve(import.meta.dirname, '../../content/cosmos'));

test('the file that points to the packs of New York is sound', async () => {
  expect(await asked).toEqual([
    {
      of: 'block:new-york/town',
      address: 'https://github.com/cottrellashley/omnia/releases/download/new-york/',
      made: expect.stringMatching(/^[\da-f]{16}$/),
      licence: expect.stringContaining('Open Database License'),
      key: expect.stringMatching(/^[\da-f]{16}$/),
    },
  ]);
});

test('the pack that was made last still fits', async () => {
  for (const one of await asked) {
    if ('fault' in one || one.made === undefined) continue;
    expect(
      one.key,
      `The pack with all of New York for ${one.address} has the key ${one.made}. With this change a build needs one with the key ${one.key}, because its pages would come out otherwise. If this goes into main as it is, the five boroughs go off the public page, and only the middle of the city is left. Either undo what changes the pages of a town, or wait until several such changes can go in together with one new pack. CONTRIBUTING.md, "A whole city in a pack", says how one is made. Then write its key into content/new-york/town.pack.`,
    ).toBe(one.made);
  }
});
