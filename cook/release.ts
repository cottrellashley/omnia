import type { LivesOutside } from '../contract/lives.ts';
import type { EarlierLooks, LooksLink } from '../contract/looks.ts';
import type { Id } from '../contract/names.ts';
import type { OutlinesLink } from '../contract/outlines.ts';
import type { MapOutside, Outside } from '../contract/outside.ts';
import type { PageLink, PageName } from '../contract/pages.ts';
import type { MapOnGlobe } from '../contract/parts.ts';
import type { Release } from '../contract/release.ts';
import { type Calendar, calendarOf } from '../contract/time/calendar.ts';
import type { World } from '../contract/world.ts';
import { type Block, blockOf, type MapInBlock } from './block.ts';
import { CannotCook } from './cannot.ts';
import { pageTooLarge } from './directory/heavy.ts';
import { IN_EVERY_ADDRESS, pageOfTiles, pagesOfBlock, sourcesOfTiles } from './directory/pages.ts';
import { drawnHeights, heightsRestOn } from './ground/heights.ts';
import { livesOn } from './lives/lives.ts';
import { type Stands, withShapes } from './lives/standing.ts';
import { standsOn } from './lives/stands.ts';
import { type Made, madeFrom } from './made.ts';
import { type PagesByDate, pagesByDate } from './map/by-date.ts';
import { drawn, type MapWithKeys, withKeys } from './map/draw.ts';
import type { DrawnLayer, TilePage } from './map/entries.ts';
import { mapsToCut, restsOf } from './map/sheets.ts';
import { type Looks, looksOf, looksTooLarge, pageOfLooks } from './outside/looks.ts';
import { outlinesIn, outlinesTooLarge, pageOfOutlines } from './outside/outlines.ts';
import { naming, outsideOf } from './outside/outside.ts';
import { type ChildToHold, pageOfChildren, tooLarge } from './outside/page.ts';
import { type DirectoryPage, directoryPage, type PageFile } from './page.ts';
import { calledRelease, fieldsIn, ofWhat, piecesOf } from './pieces.ts';
import type { Shelf } from './shelf.ts';
import { toLayOut } from './specimen/page.ts';
import { inShort } from './words.ts';
import type { Crew } from './work/crew.ts';
import { type CookRecord, type Making, type Memory, rememberedBy } from './work/record.ts';
import { type Builds, builtOn } from './years/plans.ts';
import { builtUpOn } from './years/years.ts';

/** What it takes to cook: where the pages go, who does the work, and what an earlier cook has left. */
export interface Kitchen {
  readonly shelf: Shelf;
  readonly crew: Crew;
  /** Which cook this is. Another one may make other pages out of the same recipes. */
  readonly cook: string;
  readonly before?: CookRecord | undefined;
  /** Hears of each stage of the work as it ends, and how many seconds it took. */
  readonly tell?: (stage: string, seconds: number) => void;
  /** What stands on the ground, and what of it shows as one shape from afar. A test puts a town of its own there. */
  readonly stands?: Stands;
  readonly builds?: Builds;
}

/**
 * Cooks a world: puts on the shelf every page that the engine will ask for, and nothing else. What the earlier cook has
 * left is used again where it still holds, and the pages come out the same as without it.
 */
export async function cookWorld(world: World, kitchen: Kitchen): Promise<CookRecord> {
  const { shelf, crew, cook, before, tell = () => {}, stands = standsOn, builds = builtOn } = kitchen;
  const block = blockOf(world);
  const memory = rememberedBy(crew, shelf, before?.cook === cook ? before : undefined);
  const makings: Making[] = [];
  const write = (sort: Making['sort'], { name, file }: PageFile, from: readonly string[]): PageName => {
    shelf.put({ name, file });
    makings.push({ sort, pages: [name], from });
    return name;
  };
  async function stage<Value>(called: string, work: () => Promise<Value>): Promise<Value> {
    const start = performance.now();
    const value = await work();
    tell(called, (performance.now() - start) / 1000);
    return value;
  }

  const maps = await stage('Count the keys of the layers that grow', () => {
    return Promise.all(mapsToCut(block).map((map) => withKeys(map, memory)));
  });
  const levels = await stage('Draw the tiles of the maps', () => {
    return Promise.all(maps.map((map) => drawn(map, memory)));
  });
  const heights = await stage('Cut the heights of the ground', () => {
    return Promise.all(maps.map(({ map }) => heightsBeside(block, map, memory)));
  });
  const tiles = await stage('List the tiles by date', async () => {
    return maps.map(({ map, lasts }, at): Made<PagesByDate> => {
      const beside = heights[at] ?? { levels: [], from: [] };
      return {
        value: pagesByDate(withHeights(levels[at] ?? [], beside.levels), lasts.from),
        from: [...sourcesOfTiles(block, map), ...beside.from],
      };
    });
  });
  const samples = await stage('Lay out the samples of matter', () => layOutSamples(block, memory));
  for (const { value, from } of samples.values()) {
    makings.push({ sort: 'specimen', pages: [value.page], from });
  }
  const directory = weighing(write, calendarOf(block.release.calendar).value);
  const lives = await stage('Share out what stands on the ground', () => {
    return writeLives(block, stands, memory, write, directory);
  });
  const builtUp = await stage('Draw all that is built as one shape', async () => {
    const drawn = new Map<Id, Made<MapOutside>>();
    for (const of of block.things) {
      const map = await builtUpOn(block, of, builds, memory);
      if (!map) continue;
      const from = [...new Set([...IN_EVERY_ADDRESS, ...map.drawn.flatMap((one) => one.from)])];
      for (const { value, from } of map.drawn) {
        makings.push({ sort: 'years', pages: value.tiles.map(({ page }) => page), from });
      }
      const { name } = map.outside;
      for (const page of map.pages) await directory.put(pageOfTiles(block, { of, name }, page), from);
      drawn.set(of, { value: map.outside, from });
    }
    return drawn;
  });
  const outsides = await stage('Make the outside of every thing', () => {
    return makeOutsides(block, maps, tiles, { lives, builtUp }, write);
  });
  await stage('Write the directory', async () => {
    for (const [at, map] of maps.entries()) {
      const { value: { pages } = { pages: [] }, from = [] } = tiles[at] ?? {};
      makings.push(...makingsOfTiles(block, map, levels[at] ?? [], pages));
      const beside = heights[at];
      if (beside && beside.levels.length > 0) makings.push(makingOfHeights(beside));
      for (const page of pages) await directory.put(pageOfTiles(block, map.map, page), from);
    }
    for (const { value, from } of pagesOfBlock(block, outsides, samples)) await directory.put(value, from);
    directory.end();
  });

  const named = new Set(makings.flatMap(({ pages }) => pages));
  for (const name of shelf.names()) if (!named.has(name)) shelf.take(name);
  return { cook, pieces: piecesOf(world), makings, steps: memory.steps() };
}

/** Lays out every sample of matter, and gives the page of each. A long step has put that on the shelf already. */
async function layOutSamples(block: Block, memory: Memory): Promise<ReadonlyMap<Id, Made<PageLink>>> {
  const all = await Promise.all(
    block.specimens.map(async (id) => {
      const { value: sample, from } = madeFrom(block, (block) => toLayOut(block.specimen(id)));
      return { id, from, laidOut: await memory.work('lay out a sample', sample) };
    }),
  );
  const wrong = all.flatMap(({ laidOut }) => ('fault' in laidOut ? [laidOut.fault] : []));
  if (wrong.length > 0) throw new CannotCook(wrong.join('\n\n'));
  return new Map(
    all.flatMap(({ id, from, laidOut }) => ('fault' in laidOut ? [] : [[id, { value: laidOut, from }]])),
  );
}

type Write = (sort: Making['sort'], page: PageFile, from: readonly string[]) => PageName;

/** Writes the pages of the directory. */
interface DirectoryWriter {
  put(page: DirectoryPage, from: readonly string[]): Promise<void>;
  /** Stops the cook if any of them was too large, and tells of each. */
  end(): void;
}

function weighing(write: Write, calendar: Calendar | undefined): DirectoryWriter {
  const wrong: string[] = [];
  return {
    async put(page, from) {
      const made = await directoryPage(page);
      const fault = pageTooLarge(page, made.unpacked, calendar);
      if (fault !== undefined) wrong.push(fault);
      write(page.address.holds, made, from);
    },
    end() {
      if (wrong.length > 0) throw new CannotCook(inShort(wrong));
    },
  };
}

type LivesByThing = ReadonlyMap<Id, Made<readonly LivesOutside[]>>;

/** What stands on the ground of each thing, and what of it shows as one shape. */
interface OnTheGround {
  readonly lives: LivesByThing;
  readonly builtUp: ReadonlyMap<Id, Made<MapOutside>>;
}

/** Writes the pages of all that stands on the ground, with their directory, and gives what the outside of each thing tells of it. */
async function writeLives(
  block: Block,
  stands: Stands,
  memory: Memory,
  write: Write,
  directory: DirectoryWriter,
): Promise<LivesByThing> {
  const lives = new Map<Id, Made<readonly LivesOutside[]>>();
  const sources = fieldsIn<Release>(calledRelease(), 'name', 'start', 'present');
  for (const of of block.things) {
    const outsides: LivesOutside[] = [];
    const rests: string[] = [];
    for (const { value: carried, from } of stands(block, of)) {
      const made = await livesOn(await withShapes(carried, memory), block.release);
      if (!made) continue;
      const restsOn = [...sources, ...from];
      for (const page of made.pages) write('stays', page, restsOn);
      for (const page of made.directory) await directory.put(page, restsOn);
      outsides.push(made.outside);
      rests.push(...restsOn);
    }
    if (outsides.length > 0) lives.set(of, { value: outsides, from: [...new Set(rests)] });
  }
  return lives;
}

/** Makes the outside of everything, from the leaves of the tree up, because each names the page of what lies in it. */
async function makeOutsides(
  block: Block,
  maps: readonly MapWithKeys[],
  tiles: readonly Made<PagesByDate>[],
  { lives, builtUp }: OnTheGround,
  write: Write,
) {
  const outsides = new Map<Id, Made<Outside>>();
  const wrong: string[] = [];
  const { value: calendar } = calendarOf(block.release.calendar);
  async function make(id: Id): Promise<ChildToHold> {
    const held: ChildToHold[] = [];
    for (const child of block.children(id)) held.push(await make(child));
    let inside: PageName | undefined;
    if (held.length > 0) {
      const page = await pageOfChildren(id, held);
      const fault = await tooLarge(id, held, page);
      if (fault !== undefined) wrong.push(fault);
      const from = [ofWhat(id, 'children'), ...held.flatMap((child) => sourcesOfChild(child))];
      inside = write('outsides', page, [...new Set(from)]);
    }
    const outlines = await writeOutlines(id);
    const [standing, built] = [lives.get(id), builtUp.get(id)];
    const { pieces, from: ofPieces } = cutOf(id);
    const { value, from } = madeFrom(block, (block) => {
      const named = { inside, outlines, pieces, lives: standing?.value, builtUp: built?.value };
      return naming(outsideOf(block, id), named);
    });
    // Where nothing lies in it, or shows as one shape on it, its outside would come out otherwise if something did.
    const named = [...outlines.values()].flatMap((pages) => pages.map(({ page }) => page));
    const rests = [
      ...from,
      inside ?? ofWhat(id, 'children'),
      ofWhat(id, 'built-up ground'),
      ...named,
      ...ofPieces,
      ...(standing?.from ?? []),
      ...(built?.from ?? []),
    ];
    outsides.set(id, { value, from: rests });
    return { outside: value, ...(await looksOn(id)) };
  }
  /** The coarse looks of the maps on a ball, as its parent holds them. It writes the pages with those of earlier dates. */
  async function looksOn(id: Id): Promise<Pick<ChildToHold, 'looks' | 'earlier'>> {
    // Nothing holds the root of the tree. A piece of ground is far smaller than a pixel of the coarse look of a globe.
    if (id === block.root || !block.ball(id)) return { looks: [], earlier: [] };
    const looks: Looks[] = [];
    const pages: EarlierLooks[] = [];
    for (const map of maps.filter(({ map }) => map.of === id)) {
      const { inside, earlier } = looksOf(map);
      looks.push(inside);
      if (!earlier) continue;
      const levels: LooksLink[][] = [];
      for (const ofLevel of earlier.levels) {
        const links: LooksLink[] = [];
        for (const onPage of ofLevel) {
          const page = await pageOfLooks(map.map, onPage);
          const fault = looksTooLarge(map.map, onPage.from, page, calendar);
          if (fault !== undefined) wrong.push(fault);
          links.push({ from: onPage.from, page: write('looks', page, sourcesOfLooks(map.map)) });
        }
        levels.push(links);
      }
      pages.push({ map: map.map.name, until: earlier.until, levels });
    }
    return { looks, earlier: pages };
  }
  function sourcesOfLooks(map: MapOnGlobe): string[] {
    return map.layers.flatMap((layer) => restsOf(block, map, layer));
  }
  /** Writes the outlines of each map of a thing that has any to tell, and gives those pages by the name of the map. */
  async function writeOutlines(id: Id): Promise<ReadonlyMap<string, readonly OutlinesLink[]>> {
    const written = new Map<string, OutlinesLink[]>();
    for (const [at, map] of block.maps(id).entries()) {
      const { value, from } = madeFrom(block, (block) => outlinesIn(block, block.maps(id)[at] as MapInBlock));
      const links: OutlinesLink[] = [];
      for (const onPage of value) {
        const page = await pageOfOutlines(map, onPage.layers);
        const fault = await outlinesTooLarge(map, onPage, page, calendar);
        if (fault !== undefined) wrong.push(fault);
        links.push({ from: onPage.from, page: write('outlines', page, from) });
      }
      if (links.length > 0) written.set(map.name, links);
    }
    return written;
  }
  /** How the lists of the tiles of a thing are cut by date, by the name of the map, and what that rests on. */
  function cutOf(id: Id) {
    const cut = maps.flatMap(({ map }, at) => {
      const { value, from } = tiles[at] ?? {};
      return map.of === id && value?.pieces ? [{ name: map.name, pieces: value.pieces, from }] : [];
    });
    return {
      pieces: new Map(cut.map(({ name, pieces }) => [name, pieces])),
      from: cut.flatMap(({ from = [] }) => from),
    };
  }
  function sourcesOfChild({ outside: { id }, earlier }: ChildToHold): string[] {
    const ofLooks = block.ball(id) ? block.maps(id).flatMap(sourcesOfLooks) : [];
    const pages = earlier.flatMap(({ levels }) => levels.flat().map(({ page }) => page));
    return [...(outsides.get(id)?.from ?? []), ...ofLooks, ...pages];
  }
  await make(block.root);
  if (wrong.length > 0) throw new CannotCook(inShort(wrong));
  return outsides;
}

/** The heights of a piece of ground at every level, and what they rest on. Only the map of its cover has any beside it. */
interface HeightsBeside {
  readonly levels: readonly DrawnLayer[];
  readonly from: readonly string[];
}

async function heightsBeside(block: Block, { of, name }: MapOnGlobe, memory: Memory): Promise<HeightsBeside> {
  const ground = block.ground(of);
  if (ground?.name !== name) return { levels: [], from: [] };
  return { levels: await drawnHeights(block, ground, memory), from: heightsRestOn(block, ground) };
}

/** The layers of a map at every level, with the heights of its ground after them. One of the two can go further down. */
function withHeights(
  levels: readonly (readonly DrawnLayer[])[],
  heights: readonly DrawnLayer[],
): DrawnLayer[][] {
  return Array.from({ length: Math.max(levels.length, heights.length) }, (_, level) => {
    return [...(levels[level] ?? []), ...heights.slice(level, level + 1)];
  });
}

function makingOfHeights({ levels, from }: HeightsBeside): Making {
  const tiles = levels.flatMap(({ drawn }) => drawn.flatMap(({ tiles }) => tiles));
  return { sort: 'heights', pages: tiles.map(({ page }) => page), from };
}

/** What the tiles of a map were made from. Those that show one stretch of a layer rest on the same pieces. */
function makingsOfTiles(
  block: Block,
  { map, sheets }: MapWithKeys,
  levels: readonly (readonly DrawnLayer[])[],
  pages: readonly TilePage[],
): Making[] {
  const cuts = pages.flatMap(({ entries }) => entries.flatMap(({ cuts }) => cuts));
  const named = new Set(cuts.flatMap((cut) => ('page' in cut ? [cut.page] : [])));
  return sheets.flatMap(({ layer }, at): Making[] => {
    const stretches = new Map<number, Set<PageName>>();
    for (const { keys, drawn } of levels.flatMap((sheets) => sheets[at] ?? [])) {
      for (const [place, { given }] of keys.entries()) {
        const pages = stretches.get(given) ?? new Set();
        stretches.set(given, pages);
        for (const { page } of drawn[place]?.tiles ?? []) if (named.has(page)) pages.add(page);
      }
    }
    return [...stretches].map(([given, pages]) => {
      return { sort: 'tile', pages: [...pages], from: restsOf(block, map, layer, given) };
    });
  });
}
