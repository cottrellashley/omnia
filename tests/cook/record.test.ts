import { beforeAll, describe, expect, test } from 'vitest';
import type { MapOnGlobe } from '../../contract/parts.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { cookWorld } from '../../cook/release.ts';
import { type Shelf, shelfInMemory } from '../../cook/shelf.ts';
import type { Crew } from '../../cook/work/crew.ts';
import { type CookRecord, changesSince, type Making, reachedFrom } from '../../cook/work/record.ts';
import { doStep } from '../../cook/work/steps.ts';
import { randomWholes } from '../random.ts';
import { filesOf, tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { everyChangeOf, type ShareOfChanges, sortsOfRecipe, withoutOneKey } from './changes.ts';
import { type Cooked, coarser, cooked, copyOf, fileOf, smallWorld } from './cooked.ts';
import { MATTER, matterWorld } from './samples.ts';

/*
 * Cook, change one recipe, and cook again. The record of the first cook lets the second leave out most of the work. The
 * result has to be that of a cook that knows nothing of the first, byte for byte. And of all its pages, only those that
 * the record names may differ from before.
 */

/** A crew that knows by heart what it has done before, so that many clean cooks take little longer than one. */
function byHeart(): Crew {
  const known = new Map<string, ReturnType<Crew['work']>>();
  return {
    work(name, given) {
      const word = JSON.stringify([name, given]);
      const done = known.get(word) ?? doStep(name, given);
      known.set(word, done);
      return done as ReturnType<typeof doStep<typeof name>>;
    },
    dismiss: async () => {},
  };
}

function expectAlike(one: Cooked, other: Cooked): void {
  expect([...one.shelf.names()].sort()).toEqual([...other.shelf.names()].sort());
  expect(newPages(one, other)).toEqual([]);
  expect(JSON.stringify(one.record) === JSON.stringify(other.record), 'the record').toBe(true);
}

/** The pages of a cook that another has not, or that say something else there. */
function newPages(before: Cooked, after: Cooked): string[] {
  return after.shelf.names().filter((name) => {
    const old = before.shelf.read(name);
    return !old || Buffer.compare(old, fileOf(after.shelf, name)) !== 0;
  });
}

/** Holds a cook that remembers against a clean one, and what is new in it against its record. Gives what that names. */
async function reachedBy(changed: World, before: Cooked, crew?: Crew): Promise<readonly Making[]> {
  const [partial, clean] = [await cooked(changed, crew, before), await cooked(changed, crew)];
  expectAlike(partial, clean);
  const pieces = changesSince(before.record, partial.record);
  // A change that no page rests on is noticed as well, so that whoever made it is told.
  expect(pieces.length > 0).toBe(JSON.stringify(changed) !== JSON.stringify(before.world));
  const reached = reachedFrom(partial.record, pieces);
  expect(newPages(before, partial).filter((page) => !reached.has(page))).toEqual([]);
  return partial.record.makings.filter(({ pages }) => pages.some((page) => reached.has(page)));
}

describe.each(WORLDS)('a cook of world %s that remembers gives what a clean one gives', (name) => {
  const files = filesOf(name);
  const crew = byHeart();
  // With only the coarsest tiles there is time to try everything that can be changed.
  const quick = (world: World) => cooked(coarser(world, 8), crew);
  let before: Cooked;
  beforeAll(async () => {
    before = await quick(tinyWorld(name));
  });

  // The changes in a thing take twice as long as those in any other recipe, so two tests share them out.
  const shares = sortsOfRecipe(files).flatMap((sort): [string, ShareOfChanges][] => {
    if (sort !== 'thing') return [[sort, { share: 0, of: 1 }]];
    return [0, 1].map((share) => [`${sort}, half ${share + 1}`, { share, of: 2 }]);
  });
  test.each(shares)('after any change in a recipe of this sort: %s', async (words, share) => {
    let count = 0;
    const [sort = ''] = words.split(',');
    for (const { said, world } of everyChangeOf(files, sort, randomWholes(61n), share)) {
      count += 1;
      await reachedBy(coarser(world, 8), before, crew).catch((fault: Error) => {
        fault.message = `${said}: ${fault.message}`;
        throw fault;
      });
    }
    expect(count).toBeGreaterThan(0);
  });

  test('after any one key of a layer is taken out', async () => {
    const others = withoutOneKey(tinyWorld(name));
    expect(others.length).toBeGreaterThan(3);
    for (const { world } of others) await reachedBy(coarser(world, 8), before, crew);
  });
});

describe('a cook of samples that remembers gives what a clean one gives', () => {
  const crew = byHeart();

  test.each(['material', 'specimen'])('after any change in a recipe of this sort: %s', async (sort) => {
    const before = await cooked(matterWorld(), crew);
    let count = 0;
    for (const { said, world } of everyChangeOf([MATTER], sort, randomWholes(16n), { share: 0, of: 1 })) {
      try {
        await reachedBy(world, before, crew);
        count += 1;
      } catch (fault) {
        // Some samples are sound as recipes, and no page can hold them. Those stop every cook alike.
        if (fault instanceof CannotCook) continue;
        if (fault instanceof Error) fault.message = `${said}: ${fault.message}`;
        throw fault;
      }
    }
    expect(count).toBeGreaterThan(sort === 'specimen' ? 40 : 5);
  });

  test.each<[string, readonly (readonly [Making['sort'], number])[], Readonly<Record<string, string>>]>([
    // Both ways down end in the idea, and only that of the rock goes through the grain.
    [
      'the colour of a bead reaches its page, and the one way that leads there',
      [
        ['material', 1],
        ['specimen', 1],
      ],
      { 'wash: "#caa46a"': 'wash: "#caa46b"' },
    ],
    [
      'the colour of a dot in the idea reaches both ways',
      [
        ['material', 2],
        ['specimen', 1],
      ],
      { 'within: 5e-8 }, wash: "#ffffff"': 'within: 5e-8 }, wash: "#fffffe"' },
    ],
    [
      'the words in a sample stand on no page but that of the material',
      [['material', 1]],
      { 'A bead': 'A pearl' },
    ],
    [
      'how sure a sample is stands on no page but that either',
      [['material', 1]],
      { 'sure: worked out': 'sure: disputed' },
    ],
    [
      'how far a sample reaches changes the widths at which it shows',
      [
        ['cover', 3],
        ['material', 1],
        ['specimen', 1],
      ],
      { 'reach: 1e-4': 'reach: 1.1e-4' },
    ],
  ])('%s', async (_, sorts, others) => {
    const reached = await reachedBy(matterWorld(others), await cooked(matterWorld(), crew), crew);
    const bySort = Map.groupBy(reached, ({ sort }) => sort);
    expect([...bySort].map(([sort, makings]) => [sort, makings.length]).sort()).toEqual(sorts);
  });

  test('no sample is laid out again but the one that has changed', async () => {
    const asked: string[] = [];
    const listening: Crew = {
      work: (name, given) => {
        asked.push('id' in given ? `${name}: ${given.id}` : name);
        return doStep(name, given);
      },
      dismiss: async () => {},
    };
    const before = await cooked(matterWorld(), crew);
    await cooked(matterWorld({ 'A bead': 'A pearl' }), listening, before);
    expect(asked).toEqual([]);
    await cooked(matterWorld({ 'wash: "#caa46a"': 'wash: "#caa46b"' }), listening, before);
    expect(asked).toEqual(['lay out a sample: block:matter/grain']);
  });
});

describe('the record names the pages that a change can reach, and few others', () => {
  type Thing = World['things'][number];
  type Change = (world: World) => World;
  const ofThings = (change: (thing: Thing) => Thing): Change => {
    return (world) => ({ ...world, things: world.things.map(change) });
  };
  const ofMaps = (change: (map: MapOnGlobe) => MapOnGlobe): Change => {
    return (world) => ({
      ...world,
      parts: world.parts.map((part) => (part.kind === 'map on a globe' ? change(part) : part)),
    });
  };
  const aDayLater = (given: DateWithDoubt): DateWithDoubt => {
    return { ...given, date: { ...given.date, day: given.date.day + 1 } };
  };

  test.each<[string, readonly Making['sort'][], Change]>([
    [
      'the title of a source reaches none',
      [],
      (world) => ({ ...world, sources: world.sources.map((one) => ({ ...one, title: 'Another' })) }),
    ],
    [
      'the rank of a happening reaches the two indexes',
      ['names', 'times'],
      (world) => ({ ...world, happenings: world.happenings.map((one) => ({ ...one, rank: 31 })) }),
    ],
    [
      'another thing beside one that is there reaches the names, what holds it, and no tile',
      ['cover', 'names', 'outsides', 'root', 'thing'],
      (world) => {
        const tower = world.things.filter(({ id }) => id === 'block:small/tower');
        return {
          ...world,
          things: [...world.things, ...tower.map((one) => ({ ...one, id: 'block:small/hut' as const }))],
        };
      },
    ],
    [
      'a thing that is taken away, with all that happened to it, reaches no tile',
      ['cover', 'names', 'outsides', 'root', 'thing', 'times'],
      (world) => ({
        ...world,
        things: world.things.filter(({ id }) => id !== 'block:small/tower'),
        happenings: [],
      }),
    ],
    [
      'the name of a thing reaches no tile',
      ['names', 'outsides', 'root', 'thing'],
      ofThings((thing) => ({ ...thing, names: thing.names.map((one) => ({ ...one, name: 'Another' })) })),
    ],
    [
      'the look of a layer reaches no tile',
      ['outsides', 'root', 'thing'],
      ofMaps((map) => ({ ...map, layers: map.layers.map((layer) => ({ ...layer, look: 'sand' })) })),
    ],
    [
      'a layer that no longer grows has other tiles, and the same cover',
      ['outsides', 'root', 'thing', 'tile', 'tiles'],
      ofMaps((map) => ({ ...map, layers: map.layers.map((layer) => ({ ...layer, change: 'jumps' })) })),
    ],
    [
      'a globe that begins later has tiles from then on',
      ['cover', 'outsides', 'root', 'thing', 'tile', 'tiles'],
      ofThings((thing) => ({ ...thing, life: { ...thing.life, start: aDayLater(thing.life.start) } })),
    ],
    [
      'a globe of another size has tiles of other levels',
      ['cover', 'outsides', 'root', 'thing', 'tile', 'tiles'],
      (world) => ({
        ...world,
        parts: world.parts.map((part) => {
          if (part.kind !== 'body') return part;
          return { ...part, phases: part.phases.map((phase) => ({ ...phase, radius: 5e5 })) };
        }),
      }),
    ],
    [
      'finer detail makes finer tiles',
      ['cover', 'outsides', 'root', 'thing', 'tile', 'tiles'],
      ofMaps((map) => ({ ...map, detail: 100 })),
    ],
    [
      'a globe that loses its map reaches no index of times or of names',
      ['cover', 'outsides', 'root', 'thing'],
      (world) => ({ ...world, parts: world.parts.filter(({ kind }) => kind !== 'map on a globe') }),
    ],
    [
      'a later present ends all that lasts until now',
      ['cover', 'outsides', 'root', 'thing', 'tile', 'tiles'],
      (world) => {
        const present = { ...world.release.present, day: world.release.present.day + 1 };
        return { ...world, release: { ...world.release, present } };
      },
    ],
  ])('%s', async (_, sorts, change) => {
    const world = smallWorld();
    const reached = await reachedBy(change(world), await cooked(world));
    expect([...new Set(reached.map(({ sort }) => sort))].sort()).toEqual(sorts);
    // The way back is a change as well, and what one of them adds the other takes away.
    await reachedBy(world, await cooked(change(world)));
  });

  test('an outline of a layer that moves reaches the page with the outlines, and all that names it', async () => {
    const world = tinyWorld('one');
    const before = await cooked(coarser(world, 8));
    const moved = (name: string) => {
      return ofMaps((map) => ({
        ...map,
        layers: map.layers.map((layer) => {
          if (layer.name !== name) return layer;
          const [first, ...others] = layer.keys;
          const [shape, ...shapes] = first?.shapes ?? [];
          if (!first || !shape) throw new Error('The first key of each layer shows something.');
          const outline = shape.outline.map(([longitude, latitude]) => [longitude + 1, latitude] as const);
          return { ...layer, keys: [{ ...first, shapes: [{ ...shape, outline }, ...shapes] }, ...others] };
        }),
      }));
    };
    const sortsAfter = async (change: Change) => {
      const reached = await reachedBy(coarser(change(world), 8), before);
      return [...new Set(reached.map(({ sort }) => sort))].sort();
    };
    expect(await sortsAfter(moved('land'))).toContain('outlines');
    expect(await sortsAfter(moved('borders'))).not.toContain('outlines');
  });

  test('one key of a layer reaches the tiles of that stretch, and of no other', async () => {
    const world = tinyWorld('one');
    const before = await cooked(coarser(world, 8));
    // The last key of the ice, which only the stretch before it leads to.
    const change = ofMaps((map) => {
      const layers = map.layers.map((layer) => {
        if (layer.name !== 'ice') return layer;
        const [last, ...others] = layer.keys.toReversed();
        const shapes = (last?.shapes ?? []).map((shape) => {
          const outline = shape.outline.map(([longitude, latitude]) => [longitude, latitude - 1] as const);
          return { ...shape, outline };
        });
        return { ...layer, keys: [...others.toReversed(), { ...last, shapes }] };
      });
      return { ...map, layers };
    });
    const reached = await reachedBy(coarser(change(world), 8), before);
    // Of the 12 stretches of outlines in the map, the one on the way to that key, and the one from it on. The land in the
    // south stays as it is all the while, so it has one alone. What covers the ground of the town is too small for the
    // map of it, so that has none.
    const ofTiles = (makings: readonly Making[]) => makings.filter(({ sort }) => sort === 'tile').length;
    expect([ofTiles(before.record.makings), ofTiles(reached)]).toEqual([12, 2]);
  });

  test('a town that leaves the shape that it shared with another reaches the pages of that shape', async () => {
    const world = tinyWorld('two');
    const [ground] = world.parts.flatMap((part) => (part.kind === 'ground' ? [part] : []));
    const town = world.things.find(({ id }) => id === ground?.of);
    if (!ground || !town?.place || !('ground' in town.place)) throw new Error('This world has a town.');
    const place = { ...town.place, ground: [40, -50] as const };
    const other: Thing = { ...town, id: 'block:two/other-town', place };
    const { builtUp: _, ...bare } = ground;
    const withOther = (its: Omit<typeof ground, 'of'>): World => {
      const parts = [...world.parts, { ...its, of: other.id }];
      return coarser({ ...world, things: [...world.things, other], parts }, 8);
    };
    const before = await cooked(withOther(ground));
    const reached = await reachedBy(withOther(bare), before);
    expect(reached.map(({ sort }) => sort)).toContain('years');
    await reachedBy(before.world, await cooked(withOther(bare)));
  });
});

test('another version of the cook makes every page anew, and leaves just what a clean cook leaves', async () => {
  const world = coarser(tinyWorld('one'), 8);
  const [crew, { shelf, record }] = [byHeart(), await cooked(world)];
  // Whatever the older cook has left is spoilt here, though no file is longer or shorter than it was.
  const spoilt = () => {
    return shelfInMemory(shelf.names().map((name) => ({ name, file: new Uint8Array(shelf.bytes(name)) })));
  };
  const cookOn = async (shelf: Shelf, cook: string, before?: CookRecord) => {
    const record = await cookWorld(world, { shelf, crew, cook, before });
    return JSON.stringify([
      record,
      shelf
        .names()
        .toSorted()
        .map((name) => [name, [...fileOf(shelf, name)]]),
    ]);
  };
  const clean = await cookOn(shelfInMemory(), 'a later cook');
  expect((await cookOn(spoilt(), 'a later cook', record)) === clean).toBe(true);
  // The same cook would have trusted what it left, so the version is what makes the difference.
  expect((await cookOn(spoilt(), record.cook, record)) === (await cookOn(shelfInMemory(), record.cook))).toBe(
    false,
  );
});

test('what another cook has made is made anew, and so is a page that is gone or was cut short', async () => {
  const world = smallWorld();
  const before = await cooked(world);
  const asked: string[] = [];
  const crew: Crew = {
    work: (name, given) => {
      asked.push(name);
      return doStep(name, given);
    },
    dismiss: async () => {},
  };
  const steps = Object.keys(before.record.steps).length;
  const again = await cooked(world, crew, before);
  expect(asked).toHaveLength(0);
  expectAlike(again, before);

  const shelf = copyOf(before.shelf);
  await cookWorld(world, { shelf, crew, cook: 'another cook', before: before.record });
  expect(asked).toHaveLength(steps);

  const { cook, makings } = before.record;
  const [name = ''] = makings.flatMap(({ sort, pages }) => (sort === 'tile' ? pages : []));
  const file = fileOf(before.shelf, name);
  for (const harm of [() => shelf.take(name), () => shelf.put({ name, file: file.slice(0, -1) })]) {
    asked.length = 0;
    harm();
    await cookWorld(world, { shelf, crew, cook, before: before.record });
    expect(asked).toHaveLength(1);
    expect(shelf.read(name)).toEqual(file);
  }
});
