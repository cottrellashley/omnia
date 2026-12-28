import { beforeAll, describe, expect, test } from 'vitest';
import { nameAt } from '../../contract/pages.ts';
import type { MapPieces } from '../../contract/tiles-by-date.ts';
import { holesInCover } from '../../cook/cover/proof.ts';
import { directoryOn } from '../../cook/directory/reader.ts';
import { faultsIn } from '../../cook/prove.ts';
import { randomWholes } from '../random.ts';
import { type Cooked, cooked, copyOf, entriesAt, fileOf, withPage } from './cooked.ts';
import { holdPlaces } from './places.ts';
import { restless } from './restless.ts';

describe('a globe that has more dates than one page of the directory has room for', () => {
  const of = 'block:small/globe';
  const world = restless(100);
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world);
  });

  test('is cooked, and nothing is wrong with it', async () => {
    expect(await faultsIn(world, whole.shelf)).toEqual([]);
  });

  test('says in the outside of its map from when on each piece speaks, down to the ground', async () => {
    const { starts, together } = await piecesTold();
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of });
    const [map] = entry?.way.at(-1)?.maps ?? [];
    expect(starts[0]).toEqual(whole.block.thing(of).life.start.date);
    expect(starts.length).toBeGreaterThan(1);
    expect(together).toHaveLength((map?.finest ?? 0) - 1);
  });

  test('shows at 400 places and dates the layers that its recipes have there', async () => {
    const { besideAnOutline } = await holdPlaces(whole, randomWholes(53n), 400);
    expect(besideAnOutline).toBeGreaterThan(100);
  });

  /** What the map says of its pieces, in the page of the globe. */
  async function piecesTold(): Promise<MapPieces> {
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of });
    return entry?.way.at(-1)?.maps[0]?.pieces ?? { starts: [], together: [] };
  }

  test('a page for one piece of the dates that is not there is found, on just those dates', async () => {
    const { starts } = await piecesTold();
    const shelf = copyOf(whole.shelf);
    const tile = { face: 0, level: 0, x: 0, y: 0 };
    shelf.take(await nameAt({ holds: 'tiles', of, part: 'ground', tile, piece: 0, release: 'small' }));
    const holes = await holesInCover(whole.block, directoryOn(shelf, 'small'));
    expect(holes.length).toBeGreaterThan(0);
    for (const { thing, dates, said } of holes) {
      expect(said).toContain('The directory has no page for');
      expect({ thing, dates }).toEqual({ thing: of, dates: { from: starts[0], to: starts[1] } });
    }
  });

  test('pieces that begin out of order, or later than the map, are found', async () => {
    const { starts, together } = await piecesTold();
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of });
    if (!entry) throw new Error('The globe has a page.');
    for (const other of [starts.toReversed(), starts.slice(1), []]) {
      const way = entry.way.map((outside) => {
        const maps = outside.maps.map((map) => ({ ...map, pieces: { starts: other, together } }));
        return outside.id === of ? { ...outside, maps } : outside;
      });
      const address = { holds: 'thing', of, release: 'small' } as const;
      const shelf = await withPage(whole, { address, entries: [{ ...entry, way }] });
      const said = (await holesInCover(whole.block, directoryOn(shelf, 'small'))).map(({ said }) => said);
      expect(said).toContain(
        'The dates on which the pieces of the map "ground" begin are not in order from its start.',
      );
    }
  });

  test('one more date is cooked from what was there, and gives what a cook gives that knows nothing of it', async () => {
    const more = restless(101);
    const [partly, clean] = [await cooked(more, undefined, whole), await cooked(more)];
    expect([...partly.shelf.names()].sort()).toEqual([...clean.shelf.names()].sort());
    for (const name of clean.shelf.names()) {
      expect(Buffer.compare(fileOf(partly.shelf, name), fileOf(clean.shelf, name)), name).toBe(0);
    }
    expect(partly.record).toEqual(clean.record);
  });
});
