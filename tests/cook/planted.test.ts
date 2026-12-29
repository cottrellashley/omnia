import { beforeAll, describe, expect, test } from 'vitest';
import type { CoverEntry, Entries, TileEntry } from '../../contract/directory.ts';
import type { CatalogueOutside, Outside } from '../../contract/outside.ts';
import { nameAt, tileOver, tilesUnder } from '../../contract/pages.ts';
import type { MapLayer } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { NOTHING } from '../../contract/things.ts';
import { pixelAt, type Tile } from '../../contract/tiles.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import { blockOf } from '../../cook/block.ts';
import { wholeOf } from '../../cook/cover/promises.ts';
import { type Hole, holesInCover } from '../../cook/cover/proof.ts';
import { faultsInTiles } from '../../cook/cover/tiles.ts';
import { directoryOn, type InRelease } from '../../cook/directory/reader.ts';
import { tilePagesOf } from '../../cook/directory/tiles.ts';
import { type MapToCut, mapsToCut } from '../../cook/map/sheets.ts';
import { type DirectoryPage, directoryPage } from '../../cook/page.ts';
import { faultsIn } from '../../cook/prove.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { withoutOneKey } from './changes.ts';
import { type Cooked, coarser, cooked, copyOf, entriesAt, fileOf, smallWorld, withPage } from './cooked.ts';
import { matterWorld } from './samples.ts';

/*
 * Holes put into the directory of a cooked world by hand. The proof of cover has to find each, and to name the thing,
 * the dates and the widths, and nothing beside.
 */

const TICK = 1n;

type Cut = TileEntry['cuts'][number];

/** The world with one page of its directory changed, and nothing else. */
async function planted<Sort extends keyof Entries>(
  world: Cooked,
  address: InRelease<Sort>,
  change: (entries: readonly Entries[Sort][]) => readonly Entries[Sort][],
): Promise<Cooked> {
  const entries = change(await entriesAt(world.directory, address));
  const page = {
    address: { ...address, release: world.directory.release },
    entries,
  } as unknown as DirectoryPage;
  const shelf = await withPage(world, page);
  return { ...world, shelf, directory: directoryOn(shelf, world.directory.release) };
}

function holesOf({ block, directory }: Cooked): Promise<Hole[]> {
  return holesInCover(block, directory);
}

/** The date of a tick in the middle of a stretch, and that of the next one. */
function oneTickIn({ from, to }: Stretch): Stretch {
  const middle = (inOne(from) + inOne(to)) / 2n;
  return { from: dateIn(middle), to: dateIn(middle + TICK) };
}

/** A hole of one nanosecond and one step of zoom in what the index of cover says, and what it says round that. */
function pierced({ shows, dates, widths }: CoverEntry): {
  hole: Omit<CoverEntry, 'shows'>;
  round: CoverEntry[];
} {
  const [tick, least] = [oneTickIn(dates), widths.from * 1.2];
  return {
    hole: { dates: tick, widths: { from: least, to: 2 * least } },
    round: [
      { shows, widths, dates: { from: dates.from, to: tick.from } },
      { shows, widths: { from: widths.from, to: least }, dates: tick },
      { shows, widths: { ...widths, from: 2 * least }, dates: tick },
      { shows, widths, dates: { from: tick.to, to: dates.to } },
    ],
  };
}

const NO_RECIPE = /^The index of cover says "(picture|diagram)", and no recipe gives one\.$/;
const PROMISED = /^The index of cover says "(diagram|nothing|not made yet)", and the recipes promise .+\.$/;
const A_DIAGRAM =
  /^The index of cover says "(picture|nothing|not made yet)", and the recipes promise a diagram there, on the way down into ".+"\.$/;

/** What is said of each wrong answer, by what is true. The middle of a rock is never "nothing". */
const WRONG: Readonly<Record<CoverEntry['shows'], Readonly<Partial<Record<CoverEntry['shows'], RegExp>>>>> = {
  picture: { diagram: PROMISED, nothing: PROMISED, 'not made yet': PROMISED },
  diagram: { picture: A_DIAGRAM, nothing: A_DIAGRAM, 'not made yet': A_DIAGRAM },
  nothing: {
    picture: NO_RECIPE,
    diagram: NO_RECIPE,
    'not made yet': /says "not made yet", and a recipe says that nothing is there, so "nothing" is due\.$/,
  },
  'not made yet': {
    picture: NO_RECIPE,
    diagram: NO_RECIPE,
    nothing: /says "nothing", and something is there, so "not made yet" is due\.$/,
  },
};

const CASES = [
  { name: 'the small world', worldOf: smallWorld },
  { name: 'the world of matter', worldOf: () => matterWorld() },
  ...WORLDS.map((name) => ({ name: `world ${name}`, worldOf: () => coarser(tinyWorld(name), 4) })),
];

describe.each(CASES)('in $name', ({ worldOf }) => {
  let world: Cooked;
  beforeAll(async () => {
    world = await cooked(worldOf());
  });

  test('a hole of one nanosecond and one step of zoom is found, and only the true answer fills it', async () => {
    const random = randomWholes(43n);
    const met = new Set<CoverEntry['shows']>();
    for (const id of world.block.things) {
      const address = { holds: 'cover', of: id } as const;
      const claims = await entriesAt(world.directory, address);
      const wide = claims.filter(({ widths: { from, to = Number.MAX_VALUE } }) => to > 2.5 * from);
      for (const [truth, alike] of Map.groupBy(wide, ({ shows }) => shows)) {
        met.add(truth);
        const claim = alike[random(0, alike.length)] as CoverEntry;
        const others = claims.filter((other) => other !== claim);
        const { hole, round } = pierced(claim);
        const open = await planted(world, address, () => [...others, ...round]);
        expect(await holesOf(open)).toEqual([
          { thing: id, ...hole, said: 'The index of cover says nothing of it at all.' },
        ]);
        for (const [shows, said] of Object.entries(WRONG[truth]) as [CoverEntry['shows'], RegExp][]) {
          const filled = await planted(world, address, () => [...others, ...round, { shows, ...hole }]);
          expect(await holesOf(filled)).toEqual([{ thing: id, ...hole, said: expect.stringMatching(said) }]);
        }
        const mended = await planted(world, address, () => [...others, ...round, { shows: truth, ...hole }]);
        expect(await holesOf(mended)).toEqual([]);
      }
    }
    const saysNothing = world.block.things.some((id) => world.block.thing(id).material === NOTHING);
    const hasDiagram = world.world.specimens.some(({ shows }) => shows === 'diagram');
    const others = [...(saysNothing ? ['nothing'] : []), ...(hasDiagram ? ['diagram'] : [])];
    expect(met).toEqual(new Set(['picture', 'not made yet', ...others]));
  });

  test('a page of a thing that lacks what lies round it, or what stands in for it, is found', async () => {
    for (const id of world.block.things) {
      const address = { holds: 'thing', of: id } as const;
      const [entry] = await entriesAt(world.directory, address);
      if (!entry) throw new Error('Each thing has its page.');
      const lacks = [
        { ...entry, way: entry.way.slice(0, -1) },
        { ...entry, way: entry.way.map((outside) => ({ ...outside, rank: outside.rank - 1 })) },
        ...entry.standIns.map((one) => ({
          ...entry,
          standIns: entry.standIns.filter((other) => other !== one),
        })),
      ];
      for (const lack of lacks) {
        const holes = await holesOf(await planted(world, address, () => [lack]));
        expect(holes.length).toBeGreaterThan(0);
        for (const { said, ...hole } of holes) {
          expect(hole).toEqual({ thing: id, ...wholeOf(world.block, id) });
          expect(said).toMatch(/^Its page does not hold ".+" as the recipe of that has it\.$/);
        }
      }
    }
  });
});

test.each(CASES)(
  'in $name, an outside that names no page with what it has to is found',
  async ({ worldOf }) => {
    const world = await cooked(worldOf());
    let maps = 0;
    for (const id of world.block.things) {
      const address = { holds: 'thing', of: id } as const;
      const [entry] = await entriesAt(world.directory, address);
      const own = entry?.way.at(-1);
      if (!entry || !own) throw new Error('Each thing has its page.');
      const saidWith = async (other: Outside) => {
        const way = [...entry.way.slice(0, -1), other];
        const holes = await holesOf(await planted(world, address, () => [{ ...entry, way }]));
        return holes.map(({ said }) => said);
      };
      const { inside, ...alone } = own;
      expect(await saidWith(alone)).toEqual(
        inside === undefined ? [] : [`Its page names no page with what lies in "${id}".`],
      );
      const { climate, ...dull } = own;
      expect(await saidWith(dull)).toEqual(
        climate === undefined ? [] : [`Its page names no page with the climate of "${id}".`],
      );
      const bare = own.maps.map(({ outlines: _, ...map }) => map);
      const named = own.maps.filter(({ outlines }) => outlines !== undefined);
      maps += named.length;
      expect(await saidWith({ ...own, maps: bare })).toEqual(
        named.map(({ name }) => `Its page names no page with the outlines of the map "${name}" of "${id}".`),
      );
    }
    // The land of both tiny worlds moves, and what is on the other two globes does not.
    expect(maps).toBe(['small', 'matter'].includes(world.world.release.name) ? 0 : 1);
  },
);

test('a message names the thing, the dates and the widths in words', async () => {
  const world = await cooked(smallWorld());
  const other = await planted(world, { holds: 'cover', of: 'block:small/space' }, (claims) => {
    const { dates, ...rest } = claims.at(-1) as CoverEntry;
    return [
      ...claims.slice(0, -1),
      { ...rest, dates: { from: dates.from, to: dateIn(inOne(dates.to) - TICK) } },
    ];
  });
  expect(await faultsIn(world.world, other.shelf)).toEqual([
    [
      'While "block:small/space" is chosen, there is a hole in what the zoom shows',
      '  for the one nanosecond that begins on 2000-12-31 12:00:00,',
      '  where the view is 6,494,000 km wide or more.',
      '  The index of cover says nothing of it at all.',
    ].join('\n'),
  ]);
});

/*
 * The tiles of the small world. The width of a view that is drawn from the tiles of a level goes from 720 of its pixels
 * to twice that, so what is wrong with a tile is one step of zoom wide.
 */
test.each(WORLDS)('a cook of world %s that forgot any one key of a layer is found', async (name) => {
  const world = coarser(tinyWorld(name), 8);
  for (const { said, world: without } of withoutOneKey(world)) {
    const { directory } = await cooked(without);
    const holes = await holesInCover(blockOf(world), directory);
    const layer = said.replace(/ without.*/, '');
    const others = holes.filter((hole) => !hole.said.includes(`, ${layer}`));
    expect(holes.length, said).toBeGreaterThan(others.length);
    // An outside gives a circle round each outline of a layer, so that of the thing may be another one too.
    for (const { said } of others)
      expect(said).toMatch(/^Its page does not hold ".*" as the recipe of that has it\.$/);
  }
});

describe.each(WORLDS)('in the tiles of world %s', (name) => {
  let world: Cooked;
  let maps: readonly MapToCut[];
  beforeAll(async () => {
    world = await cooked(coarser(tinyWorld(name), 4));
    maps = mapsToCut(world.block);
  });

  /** Says something else of every cut that has one after it, in all layers that change in some way, and what is found. */
  async function withCuts(changes: readonly MapLayer['change'][], other: (cut: Cut) => Cut) {
    const shelf = copyOf(world.shelf);
    let altered = 0;
    for (const { map, finest } of maps) {
      const { of, name: part, layers } = map;
      const changing = new Set(
        layers.flatMap(({ name, change }) => (changes.includes(change) ? [name] : [])),
      );
      for (const { over: tile, entries = [] } of await tilePagesOf(world.directory, {
        of,
        name: part,
        finest,
        pieces: undefined,
      })) {
        const others = entries.map((entry): TileEntry => {
          if (!changing.has(entry.layer)) return entry;
          const cuts = entry.cuts.map((cut, at) => (at < entry.cuts.length - 1 ? other(cut) : cut));
          altered += cuts.filter((cut, at) => cut !== entry.cuts[at]).length;
          return { ...entry, cuts };
        });
        const address = { release: world.directory.release, holds: 'tiles', of, part, tile } as const;
        shelf.put(await directoryPage({ address, entries: others }));
      }
    }
    const directory = directoryOn(shelf, world.directory.release);
    const faults = await Promise.all(maps.map((map) => faultsInTiles(directory, map)));
    return { altered, said: faults.flat().map(({ said }) => said) };
  }

  test('a layer that grows, and jumps from key to key instead, is found at every cut and level in time', async () => {
    const { altered, said } = await withCuts(['grows'], (cut) => {
      const { blends, ...rest } = cut;
      return blends ? rest : cut;
    });
    expect(altered).toBeGreaterThan(100);
    expect(said).toHaveLength(altered);
    expect(new Set(said)).toContain(
      'It jumps to what comes next, and its layer goes over into that bit by bit.',
    );
  });

  test('a layer that moves or jumps, and goes over from key to key instead, is found at every cut', async () => {
    const { altered, said } = await withCuts(['moves', 'jumps'], (cut) => ({ ...cut, blends: true }));
    expect(altered).toBeGreaterThan(10);
    expect(said).toHaveLength(altered);
    expect(new Set(said)).toContain('It goes over into what comes next, and its layer keeps still then.');
  });
});

describe('in the tiles of the small world', () => {
  const of = 'block:small/globe';
  const address = { holds: 'tiles', of, part: 'ground', tile: { face: 0, level: 0, x: 0, y: 0 } } as const;
  let world: Cooked;
  beforeAll(async () => {
    world = await cooked(smallWorld());
  });

  /** The first tile of a level that has a page, as the directory speaks of it when nothing is left out in time. */
  async function tileAt(level: number): Promise<TileEntry> {
    const pages = await tilePagesOf(world.directory, {
      of,
      name: 'ground',
      finest: 5,
      pieces: undefined,
    });
    const entries = pages.flatMap(({ entries = [] }) => entries);
    const found = entries.find(({ tile, cuts, halved }) => {
      return tile.level === level && halved === 0 && cuts.some((cut) => 'page' in cut);
    });
    if (found) return found;
    throw new Error(`No tile of level ${level} has a page.`);
  }

  /** The world with something else said of one tile, or nothing. */
  function withTile(
    { tile, halved }: TileEntry,
    others: readonly TileEntry[],
    from = world,
  ): Promise<Cooked> {
    const word = JSON.stringify([tile, halved]);
    return planted(from, { ...address, tile: tileOver(tile) }, (entries) => {
      return entries.flatMap((one) => (JSON.stringify([one.tile, one.halved]) === word ? others : [one]));
    });
  }

  /** Whether a cut or the one after it has a page. */
  const hasPage = (cuts: readonly Cut[], at: number) => cuts.slice(at, at + 2).some((cut) => 'page' in cut);

  const widthsOf = ({ tile }: TileEntry) => {
    const least = 720 * pixelAt(1e6, tile.level);
    return { from: least, to: 2 * least };
  };
  const nameOf = ({ tile: { x, y, level } }: TileEntry) =>
    `Tile ${x}, ${y} of face 0 at level ${level}, layer "land"`;
  const born = () => world.block.thing(of).life.start.date;

  /** What a tile says when it shows nothing for one nanosecond after its last key. */
  function withoutOneTick(entry: TileEntry) {
    const last = entry.cuts.at(-1) as Cut;
    const dates = oneTickIn({ from: last.from, to: entry.end });
    const cuts: Cut[] = [...entry.cuts, { from: dates.from, nothing: true }, { ...last, from: dates.to }];
    return { dates, entry: { ...entry, cuts } };
  }

  test('one nanosecond without its page is found, at just the widths that are drawn from its level', async () => {
    for (const level of [1, 2, 3]) {
      const tile = await tileAt(level);
      const { dates, entry } = withoutOneTick(tile);
      const said = `${nameOf(tile)}: An outline passes through it, and the directory says "nothing".`;
      const holes = await holesOf(await withTile(tile, [entry]));
      expect(holes).toEqual([{ thing: of, dates, widths: widthsOf(tile), said }]);
    }
  });

  test('a tile that serves from one nanosecond too late, or to one too early, is found', async () => {
    const tile = await tileAt(3);
    const [next, last] = [dateIn(inOne(born()) + TICK), dateIn(inOne(tile.end) - TICK)];
    const [first, ...cuts] = tile.cuts as [Cut, ...Cut[]];
    const hole = (dates: Stretch, said: string) => ({
      thing: of,
      dates,
      widths: widthsOf(tile),
      said: `${nameOf(tile)}: ${said}`,
    });
    const late = await withTile(tile, [{ ...tile, cuts: [{ ...first, from: next }, ...cuts] }]);
    expect(await holesOf(late)).toEqual([hole({ from: born(), to: next }, 'Nothing serves it yet.')]);
    const early = await withTile(tile, [{ ...tile, end: last }]);
    expect(await holesOf(early)).toEqual([hole({ from: last, to: tile.end }, 'Nothing serves it any more.')]);
    const never = await withTile(tile, []);
    expect(await holesOf(never)).toEqual([
      hole({ from: born(), to: tile.end }, 'The directory says nothing of it.'),
    ]);
  });

  test('a tile that another page speaks of than the one over it is found', async () => {
    const tile = await tileAt(3);
    const elsewhere = await planted(await withTile(tile, []), address, (entries) => [...entries, tile]);
    const said = `${nameOf(tile)}: The directory says nothing of it.`;
    expect(await holesOf(elsewhere)).toEqual([
      { thing: of, dates: { from: born(), to: tile.end }, widths: widthsOf(tile), said },
    ]);
  });

  test('a tile that goes over past a key, or shows the wrong side, is found', async () => {
    const tile = await tileAt(3);
    const key = tile.cuts.findIndex((cut) => 'page' in cut);
    const [before, after] = [tile.cuts[key - 1], tile.cuts[key + 1]] as [Cut, Cut];
    const passes = await withTile(tile, [
      { ...tile, cuts: [{ ...before, blends: true }, ...tile.cuts.slice(key + 1)] },
    ]);
    const past = `${nameOf(tile)}: It goes past a date at which the outlines are to be shown.`;
    expect((await holesOf(passes)).map(({ dates, said }) => [dates, said])).toEqual([
      [{ from: before.from, to: after.from }, past],
    ]);
    const covers = await withTile(tile, [
      { ...tile, cuts: tile.cuts.map((cut) => ('nothing' in cut ? { from: cut.from, whole: true } : cut)) },
    ]);
    const wrong = `${nameOf(tile)}: It lies outside the outlines, and the directory says "whole".`;
    expect((await holesOf(covers)).map(({ said }) => said)).toEqual([wrong]);
  });

  test('a word that goes over into another, or that holds on when an outline has come, is found', async () => {
    const entries = await entriesAt(world.directory, address);
    const bare = entries.find(({ tile, halved, cuts }) => {
      return tile.level === 2 && halved === 0 && cuts.every((cut) => 'nothing' in cut);
    });
    const [cut] = bare?.cuts ?? [];
    const { from: key } = (await tileAt(2)).cuts[1] ?? {};
    if (!bare || !cut || !key) throw new Error('The island leaves some of its face bare.');
    const cuts: Cut[] = [
      { ...cut, blends: true },
      { ...cut, from: key },
    ];
    const goesOver = await withTile(bare, [{ ...bare, cuts }]);
    const hole = { thing: of, dates: { from: born(), to: key }, widths: widthsOf(bare) };
    const word = `${nameOf(bare)}: It goes over from one word to another.`;
    expect(await holesOf(goesOver)).toEqual([{ ...hole, said: word }]);

    const tile = await tileAt(3);
    const holdsOn = await withTile(tile, [{ ...tile, cuts: tile.cuts.slice(0, 1) }]);
    const said = `${nameOf(tile)}: An outline passes through it, and the directory says "nothing".`;
    expect(await holesOf(holdsOn)).toEqual([
      { thing: of, dates: { from: key, to: tile.end }, widths: widthsOf(tile), said },
    ]);
  });

  test('a tile that is covered in one step is right in a coarser level in time, and is found in the finest', async () => {
    // The island covers all of the face within ten years, and takes six hundred to shrink again. So a coarser level in
    // time lets go of all that it was on the way out.
    const swelling = smallWorld({
      'date: 1800': [
        'date: 1210',
        '        shapes: [{ outline: [[-76, -44], [76, -44], [76, 44], [-76, 44]] }]',
        '      - date: 1800',
      ].join('\n'),
    });
    const swells = await cooked(coarser(swelling, 16));
    const entries = await entriesAt(swells.directory, address);
    const inOneStep = ({ cuts }: TileEntry) => cuts.some((cut, at) => cut.blends && !hasPage(cuts, at));
    const levels = new Set(entries.filter(inOneStep).map(({ halved }) => halved));
    expect(levels.size).toBeGreaterThan(0);
    expect(levels.has(0)).toBe(false);
    expect(await holesOf(swells)).toEqual([]);

    const coarse = entries.find((entry) => entry.halved > 0 && inOneStep(entry)) as TileEntry;
    const finest = entries.find(({ tile, halved }) => {
      return halved === 0 && JSON.stringify(tile) === JSON.stringify(coarse.tile);
    }) as TileEntry;
    const holes = await holesOf(await withTile(finest, [{ ...coarse, halved: 0 }], swells));
    expect(holes.map(({ said }) => said)).toContain(
      `${nameOf(finest)}: It goes over from one word to another.`,
    );
  });

  test('a layer that blends may cover a tile in one step at every level in time, and may not jump there', async () => {
    // The same island, which covers all of the face at its second key, and is two islands at its third.
    const small = smallWorld({
      'change: grows': 'change: blends',
      'date: 1800': [
        'date: 1210',
        '        shapes: [{ outline: [[-76, -44], [76, -44], [76, 44], [-76, 44]] }]',
        '      - date: 1500',
        '        shapes: [{ outline: [[2, 2], [8, 2], [8, 8], [2, 8]] }, { outline: [[-9, 2], [-4, 2], [-4, 8]] }]',
        '      - date: 1800',
      ].join('\n'),
    });
    const blends = await cooked(coarser(small, 16));
    const entries = await entriesAt(blends.directory, address);
    const finest = entries.filter(({ halved }) => halved === 0);
    const inOneStep = finest.find(({ cuts }) => cuts.some((cut, at) => cut.blends && !hasPage(cuts, at)));
    if (!inOneStep)
      throw new Error('Some tile lies inside the outlines at one key, and outside at the next.');
    expect(await holesOf(blends)).toEqual([]);

    const cuts = inOneStep.cuts.map(({ blends: _, ...cut }) => cut);
    const holes = await holesOf(await withTile(inOneStep, [{ ...inOneStep, cuts }], blends));
    const word = 'It jumps to what comes next, and its layer goes over into that bit by bit.';
    expect(new Set(holes.map(({ said }) => said))).toEqual(new Set([`${nameOf(inOneStep)}: ${word}`]));
  });

  test('a tile that an outline only comes through on its way between two keys, and that shows none, is found', async () => {
    // By its second key the island has gone 24 degrees to the east, over a tile that it is in at neither key.
    const drifting = smallWorld({
      '[[11, 11], [13.1, 11], [13.1, 13.1], [11, 13.1]]': '[[35, 11], [37, 11], [37, 13], [35, 13]]',
    });
    const drifts = await cooked(coarser(drifting, 4));
    const over = tileOver({ face: 0, level: 3, x: 6, y: 5 });
    const entries = await entriesAt(drifts.directory, { ...address, tile: over });
    const passed = entries.find(({ tile, halved }) => tile.x === 6 && tile.y === 5 && halved === 0);
    const comes = passed?.cuts.find((cut) => 'page' in cut);
    const [before, gone] = [passed?.cuts[0], passed?.cuts.at(-1)];
    if (!passed || !before || !comes || !gone) throw new Error('The island comes through this tile.');
    expect(['nothing' in before, 'nothing' in gone]).toEqual([true, true]);
    const holes = await holesOf(await withTile(passed, [{ ...passed, cuts: [before] }], drifts));
    expect(holes).toEqual([
      {
        thing: of,
        dates: { from: expect.anything(), to: passed.end },
        widths: expect.objectContaining({ to: widthsOf(passed).to }),
        said: `${nameOf(passed)}: An outline passes through it, and the directory says "nothing".`,
      },
    ]);
    const from = inOne((holes[0] as Hole).dates.from);
    expect(from).toBeGreaterThanOrEqual(inOne(comes.from));
    expect(from).toBeLessThan(inOne(gone.from));
  });

  test('tiles that are wrong in the same way on the same dates are told together, and any others apart', async () => {
    const entries = await entriesAt(world.directory, address);
    const bare = entries.filter(({ tile, halved, cuts }) => {
      return tile.level === 2 && halved === 0 && cuts.every((cut) => 'nothing' in cut);
    });
    const [one, two, three] = bare as [TileEntry, TileEntry, TileEntry];
    const covered = (entry: TileEntry): TileEntry => {
      return { ...entry, cuts: entry.cuts.map(({ from }) => ({ from, whole: true })) };
    };
    const goesOver = { ...three, cuts: three.cuts.map((cut) => ({ ...cut, blends: true as const })) };
    const both = await withTile(two, [covered(two)], await withTile(one, [covered(one)]));
    const holes = await holesOf(await withTile(three, [goesOver], both));
    const { x, y } = one.tile;
    expect(holes.map(({ said }) => said)).toEqual([
      `Tile ${x}, ${y} of face 0 at level 2, and 1 more beside it, layer "land": It lies outside the outlines, and the directory says "whole".`,
      `${nameOf(three)}: It goes over from one word to another.`,
    ]);
    const { from: key } = (await tileAt(2)).cuts[1] as Cut;
    const later = { ...two, cuts: [...two.cuts, { from: key, whole: true as const }] };
    const twice = await withTile(two, [later], await withTile(one, [covered(one)]));
    expect((await holesOf(twice)).map(({ dates }) => dates.from)).toEqual([born(), key]);
  });

  test('a hole that the index of cover and the tiles agree on is found all the same', async () => {
    const tile = await tileAt(3);
    const { dates, entry } = withoutOneTick(tile);
    const widths = widthsOf(tile);
    const lie = await planted(await withTile(tile, [entry]), { holds: 'cover', of }, (claims) => {
      const claim = claims.at(-1) as CoverEntry;
      return [
        ...claims.slice(0, -1),
        { ...claim, dates: { from: claim.dates.from, to: dates.from } },
        { ...claim, dates, widths: { from: claim.widths.from, to: widths.from } },
        { dates, widths, shows: 'nothing' },
        { ...claim, dates, widths: { ...claim.widths, from: widths.to } },
        { ...claim, dates: { from: dates.to, to: claim.dates.to } },
      ];
    });
    const holes = await holesOf(lie);
    expect(holes.map(({ said: _, ...hole }) => hole)).toEqual([
      { thing: of, dates, widths },
      { thing: of, dates, widths },
    ]);
  });

  test('a page of the directory that is not there is found', async () => {
    const shelf = copyOf(world.shelf);
    shelf.take(await nameAt({ ...address, release: 'small' }));
    const [fault] = await faultsIn(world.world, shelf);
    expect(fault).toContain(`While "${of}" is chosen`);
    expect(fault).toContain('The directory has no page for');
    // One further down is missed at just the widths that are drawn from the 16 tiles that it speaks of.
    const entry = await tileAt(4);
    const over = tileOver(entry.tile);
    const { x, y } = tilesUnder(over)[0] as Tile;
    const further = copyOf(world.shelf);
    further.take(await nameAt({ ...address, tile: over, release: 'small' }));
    const missed = `Tile ${x}, ${y} of face 0 at level 4, and 15 more beside it, layer "land": The directory has no page for `;
    expect(await holesOf({ ...world, directory: directoryOn(further, 'small') })).toEqual([
      {
        thing: of,
        dates: { from: born(), to: entry.end },
        widths: widthsOf(entry),
        said: expect.stringContaining(missed),
      },
    ]);
    for (const holds of ['thing', 'cover'] as const) {
      const shelf = copyOf(world.shelf);
      shelf.take(await nameAt({ holds, of, release: 'small' }));
      const said = `The directory has no page for {"holds":"${holds}","of":"${of}"}.`;
      expect(await holesOf({ ...world, directory: directoryOn(shelf, 'small') })).toEqual([
        { thing: of, ...wholeOf(world.block, of), said },
      ]);
    }
  });
});

test('an outline that moves by less than a page can show keeps its page, and that is no fault', async () => {
  const small = smallWorld();
  const parts = small.parts.map((part) => {
    if (part.kind !== 'map on a globe') return part;
    const layers = part.layers.map((layer) => {
      const [first] = layer.keys;
      // Each key shows the outlines of the first, moved two centimetres further to the east.
      const movedBy = (degrees: number) => {
        return (first?.shapes ?? []).map((shape) => {
          return { ...shape, outline: shape.outline.map(([x, y]): Pair => [x + degrees, y]) };
        });
      };
      const keys = layer.keys.map((key, at) => ({ ...key, shapes: movedBy(at * 1e-6) }));
      return { ...layer, change: 'jumps' as const, keys };
    });
    return { ...part, layers };
  });
  const world = await cooked({ ...small, parts });
  const tile = { face: 0, level: 0, x: 0, y: 0 };
  const address = { holds: 'tiles', of: 'block:small/globe', part: 'ground', tile } as const;
  const entries = await entriesAt(world.directory, address);
  const pages = entries.map(({ cuts }) => cuts.filter((cut) => 'page' in cut).length);
  expect(new Set(pages)).toEqual(new Set([0, 1]));
  expect(await faultsIn(world.world, world.shelf)).toEqual([]);
});

test('a map is cut down to the level that its smallest thing needs, whichever that is, and has no hole', async () => {
  for (const [level, times] of [32, 16, 8, 4, 2].entries()) {
    const world = await cooked(coarser(smallWorld(), times));
    const [globe] = await entriesAt(world.directory, { holds: 'thing', of: 'block:small/globe' });
    expect(globe?.way.at(-1)?.maps[0]?.finest).toBe(level);
    expect(await faultsIn(world.world, world.shelf)).toEqual([]);
  }
});

test('a page that nothing leads to, and one that is named and not there, are found', async () => {
  const world = await cooked(smallWorld());
  const shelf = copyOf(world.shelf);
  const [tile = ''] = world.record.makings.flatMap(({ sort, pages }) => (sort === 'tile' ? pages : []));
  const other = 'f'.repeat(32);
  shelf.put({ name: other, file: fileOf(shelf, tile) });
  shelf.take(tile);
  expect(await faultsIn(world.world, shelf)).toEqual([
    `Nothing in the directory leads to page ${other}.`,
    `The directory leads to page ${tile}, and there is none.`,
  ]);
});

test('a page that only a stand-in names, and that is not there, is found', async () => {
  const world = await cooked(coarser(tinyWorld('one'), 8));
  const inside = 'f'.repeat(32);
  // Since its end, the globe that it fell on stands in for the striker.
  const other = await planted(world, { holds: 'thing', of: 'block:one/striker' }, (entries) => {
    return entries.map((entry) => ({
      ...entry,
      standIns: entry.standIns.map((outside) => (outside.inside ? { ...outside, inside } : outside)),
    }));
  });
  expect(await faultsIn(world.world, other.shelf)).toEqual([
    `The directory leads to page ${inside}, and there is none.`,
  ]);
});

test('a thing whose page leads to no lights of its catalogue, or tells of others, is found', async () => {
  const world = await cooked(coarser(tinyWorld('one'), 8));
  const of = 'block:one/system';
  const told = async (change: (outside: Outside, catalogue: CatalogueOutside) => Outside) => {
    const other = await planted(world, { holds: 'thing', of }, (entries) => {
      return entries.map((entry) => ({
        ...entry,
        way: entry.way.map((one) => (one.catalogue ? change(one, one.catalogue) : one)),
      }));
    });
    return (await holesOf(other)).map(({ thing, said }) => `${thing}: ${said}`);
  };
  expect(await told((outside) => outside)).toEqual([]);
  expect(await told(({ catalogue, ...outside }) => outside)).toContain(
    `${of}: Its page names no page with the lights in the catalogue of "${of}".`,
  );
  // One light less would be missing from every picture, and nobody would know.
  const less = await told((outside, catalogue) => {
    return { ...outside, catalogue: { ...catalogue, count: catalogue.count - 1 } };
  });
  expect(less).toEqual([`${of}: Its page does not hold "${of}" as the recipe of that has it.`]);
});

test('tiles that are too heavy for a steady zoom are found, with their date', async () => {
  const world = await cooked(smallWorld());
  const tile = { face: 0, level: 0, x: 0, y: 0 };
  const address = { holds: 'tiles', of: 'block:small/globe', part: 'ground', tile } as const;
  const heavy = await planted(world, address, (entries) => {
    return entries.map((entry) => ({
      ...entry,
      cuts: entry.cuts.map((cut) =>
        'page' in cut && entry.tile.level === 2 ? { ...cut, bytes: 400_000 } : cut,
      ),
    }));
  });
  // On its way from one key to the next a tile needs the pages of both.
  expect(await faultsIn(world.world, heavy.shelf)).toEqual([
    [
      'A picture of the map "ground" of "block:small/globe" can need 800.0 KB over the line for one level, all its layers together.',
      '  A steady zoom leaves room for about 720.0 KB, which is 24.0 KB for each of 30 tiles.',
      '  That is what one tile takes at level 2 on 1200-07-02 00:00:00.',
      '  The heaviest tile of all takes 800.0 KB. It is tile 2, 2 of face 0 at level 2,',
      '  on 1200-07-02 00:00:00. Its heaviest layer is "land", with 800.0 KB.',
      '  Give the map fewer layers, or simpler outlines there.',
    ].join('\n'),
  ]);
});
