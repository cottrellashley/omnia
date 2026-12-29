import { beforeAll, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { samplesFor } from '../../cook/cover/matter.ts';
import { faultsIn } from '../../cook/prove.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { worldOfMatter } from '../worlds/worlds.ts';
import { type Cooked, cooked } from './cooked.ts';

/* What fills empty space, from the first instants to now: the real samples, in a small world that has each of them. */

const UNIVERSE: Id = 'block:young/universe';

let young: Cooked;
beforeAll(async () => {
  young = await cooked(worldOfMatter('young'));
}, 60_000);

test('every page of it is sound, and fits into its room', async () => {
  expect(await faultsIn(young.world, young.shelf)).toEqual([]);
  const { directory } = young;
  const most = limits.line.firstPage.atMostKiB * 1024;
  for (const part of ['plasma', 'gas']) {
    const links = (await directory.read({ holds: 'material', part })).value ?? [];
    const pages = links.flatMap(({ steps }) => steps);
    expect(pages.length).toBeGreaterThan(8);
    for (const { specimen, bytes } of pages) expect(bytes, specimen).toBeLessThanOrEqual(most);
  }
});

test('a zoom into it comes to a picture at every width and every date, down to the end of the ruler', () => {
  const { block } = young;
  const { filledWith = [], life } = block.thing(UNIVERSE);
  expect(filledWith).toHaveLength(7);
  const shown = samplesFor(block, UNIVERSE);
  for (const [at, { date, state = '' }] of filledWith.entries()) {
    const begins = date?.date ?? life.start.date;
    const { sample } =
      block.material(filledWith[at]?.material ?? '').states.find(({ name }) => name === state) ?? {};
    if (!sample) throw new Error(`Nothing shows what is there when it is "${state}".`);
    const own = shown
      .filter(({ dates }) => compareDates(dates.from, begins) <= 0 && compareDates(begins, dates.to) < 0)
      .toSorted((a, b) => b.widths.from - a.widths.from);
    // It begins to show long before the first sample fills the picture, and each stretch begins where the one above it ends.
    expect(own[0]?.shows, state).toBe('picture');
    expect(own[0]?.widths.to, state).toBeCloseTo(45 * block.specimen(sample).reach, 12);
    for (const [nth, { widths }] of own.entries()) {
      const above = own[nth - 1];
      if (above) expect(widths.to, state).toBe(above.widths.from);
    }
    expect(own.at(-1)?.widths.from, state).toBeLessThanOrEqual(block.release.ruler.smallest);
  }
});
