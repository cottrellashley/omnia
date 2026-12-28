import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { packsAsked } from '../../cook/command/pack.ts';

/*
 * Beside the map of New York lies a file that points to packs with all of the city. Nothing but a build reads it, and a
 * build goes on without a pack where the file is wrong. So this test says so.
 */

test('the file that points to the packs of New York is sound', async () => {
  const asked = await packsAsked(resolve(import.meta.dirname, '../../content/cosmos'));
  expect(asked).toEqual([
    {
      of: 'block:new-york/town',
      address: 'https://github.com/cottrellashley/omnia/releases/download/new-york/',
      licence: expect.stringContaining('Open Database License'),
      key: expect.stringMatching(/^[\da-f]{16}$/),
    },
  ]);
});
