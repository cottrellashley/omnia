import { beforeAll, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { samplesFor } from '../../cook/cover/matter.ts';
import { faultsIn } from '../../cook/prove.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type Cooked, cooked } from './cooked.ts';

/* The real samples of matter, which lie in `content/matter`, in a small world that holds nothing else. */

let matter: Cooked;
beforeAll(async () => {
  const asked = worldAsked('check', ['tests/worlds/matter']);
  if ('fault' in asked) throw new Error(asked.fault);
  matter = await cooked(asked.world);
});

test('they are sound, and every page of them fits into its room', async () => {
  expect(await faultsIn(matter.world, matter.shelf)).toEqual([]);
  const { block, directory } = matter;
  const links = await Promise.all(
    block.materials.map(async (part) => (await directory.read({ holds: 'material', part })).value ?? []),
  );
  const pages = links.flat().flatMap(({ steps }) => steps);
  expect(pages.length).toBeGreaterThan(20);
  const most = limits.line.firstPage.atMostKiB * 1024;
  for (const { specimen, bytes } of pages) expect(bytes, specimen).toBeLessThanOrEqual(most);
});

test.each([
  ['granite', 'block:samples/granite'],
  ['water', 'block:samples/water'],
  ['brick', 'block:samples/brick'],
  ['leaf', 'block:samples/leaf'],
  ['cloth', 'block:samples/cloth'],
  ['skin', 'block:samples/skin'],
  ['hair', 'block:samples/hair'],
  ['leather', 'block:samples/leather'],
  ['rubber', 'block:samples/rubber'],
] as const)(
  '%s has a picture or a labelled diagram at every width down to the end of the ruler',
  (_, id: Id) => {
    const { block } = matter;
    const shown = samplesFor(block, id).toSorted((a, b) => b.widths.from - a.widths.from);
    const [first] = shown;
    expect(first?.shows).toBe('picture');
    // Each stretch begins where the one above it ends, and the last one goes on past the end of the ruler.
    for (const [at, { widths }] of shown.entries()) {
      const above = shown[at - 1];
      if (above) expect(widths.to).toBe(above.widths.from);
    }
    expect(shown.at(-1)?.widths.from).toBeLessThanOrEqual(block.release.ruler.smallest);
  },
);

test('a block of brick shows from 22 cm down, and a pond from half a metre', () => {
  const widest = (id: Id) => Math.max(...samplesFor(matter.block, id).map(({ widths }) => widths.to ?? 0));
  expect(widest('block:samples/brick')).toBeCloseTo(0.225, 6);
  expect(widest('block:samples/water')).toBeCloseTo(0.5625, 6);
});
