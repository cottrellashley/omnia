import type { LivesOutside } from '../contract/lives.ts';
import type { EarlierLooks, LooksLink } from '../contract/looks.ts';
import type { Id } from '../contract/names.ts';
import type { OutlinesLink } from '../contract/outlines.ts';
import type { CatalogueOutside, Outside } from '../contract/outside.ts';
import type { PageLink, PageName } from '../contract/pages.ts';
import type { MapOnGlobe } from '../contract/parts.ts';
import type { Release } from '../contract/release.ts';
import { type Calendar, calendarOf } from '../contract/time/calendar.ts';
import type { World } from '../contract/world.ts';
import { type Block, blockOf, type MapInBlock } from './block.ts';
import { CannotCook } from './cannot.ts';
import { pageTooLarge } from './directory/heavy.ts';
import { pageOfTiles, pagesOfBlock, sourcesOfTiles } from './directory/pages.ts';
import type { TownsOnGlobes } from './directory/towns.ts';
import { drawnHeights, heightsRestOn } from './ground/heights.ts';
import { pageOfKnown, townsCalledOn } from './ground/known.ts';
import { livesOn } from './lives/lives.ts';
import type { Stands } from './lives/standing.ts';
import { type Made, madeFrom } from './made.ts';
import { type PagesByDate, pagesByDate } from './map/by-date.ts';
import { drawn, type MapWithKeys, withKeys } from './map/draw.ts';
import type { DrawnLayer, TilePage } from './map/entries.ts';
import { drawnPicture, pictureRestsOn } from './map/pictures.ts';
import { type MapToCut, mapsToCut, restsOf } from './map/sheets.ts';
import { catalogueOutside, catalogueTooLarge, pageOfCatalogue } from './outside/catalogues.ts';
import { climateTooLarge, pageOfClimate } from './outside/climate.ts';
import { type CoarseToHold, coarseOf } from './outside/coarse-picture.ts';
import { fromAfar, insideOf, looksTooLarge } from './outside/looks.ts';
import { outlinesIn, outlinesTooLarge, pageOfOutlines } from './outside/outlines.ts';
import { naming, outsideOf } from './outside/outside.ts';
import { type ChildToHold, pageOfChildren, tooLarge } from './outside/page.ts';
import { pageOfRules, rulesOf, rulesTooLarge } from './outside/typical.ts';
import { type Pack, piecesOfPacks, standsWith } from './pack/pack.ts';
import { type DirectoryPage, directoryPage, type PageFile } from './page.ts';
import { calledRelease, fieldsIn, ofWhat, piecesOf } from './pieces.ts';
import type { Shelf } from './shelf.ts';
import { toLayOut } from './specimen/page.ts';
import { inShort } from './words.ts';
import type { Crew } from './work/crew.ts';
import { type CookRecord, type Making, type Memory, rememberedBy } from './work/record.ts';

/** What it takes to cook: where the pages go, who does the work, and what an earlier cook has left. */
export interface Kitchen {
  readonly shelf: Shelf;
  readonly crew: Crew;
  /** Which cook this is. Another one may make other pages out of the same recipes. */
  readonly cook: string;
  readonly before?: CookRecord | undefined;
  /** Whoever proves the pages after the cook makes it, and hands it to both. Otherwise the cook makes its own. */
  readonly memory?: Memory;
  /** Hears of each stage of the work as it ends, and how many seconds it took. */
  readonly tell?: (stage: string, seconds: number) => void;
  /** The grounds whose pages were made at another time. The world tells of each what the recipe in its pack does. */
  readonly packs?: readonly Pack[];
  /** What stands on the ground. A test puts a town of its own there. */
  readonly stands?: Stands;
}

/**
 * Cooks a world: puts on the shelf every page that the engine will ask for, and nothing else. What the earlier cook has
 * left is used again where it still holds, and the pages come out the same as without it.
 */
export async function cookWorld(world: World, kitchen: Kitchen): Promise<CookRecord> {
  const { shelf, crew, cook, before, tell = () => {}, packs = [], stands = standsWith(packs) } = kitchen;
  const block = blockOf(world);
  const memory = kitchen.memory ?? rememberedBy(crew, shelf, before?.cook === cook ? before : undefined);
  const makings: Making[] = [];
  const write: Write = (sort, { name, file }, from) => {
    shelf.put({ name, file });
    makings.push({ sort, pages: [name], from });
    return name;
  };
  for (const pack of packs) unpack(pack, shelf);
  const keep: Keep = (sort, pages, from) => makings.push({ sort, pages, from });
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
  const beside = await stage('Cut the pictures and the heights of the ground', () => {
    return Promise.all(maps.map((map) => besideLayers(block, map, memory)));
  });
  const tiles = await stage('List the tiles by date', async () => {
    return maps.map(({ map, lasts }, at): Made<PagesByDate> => {
      const others = beside[at] ?? [];
      return {
        value: pagesByDate(withBeside(levels[at] ?? [], others), lasts.from),
        from: [...new Set([...sourcesOfTiles(block, map), ...others.flatMap(({ from }) => from)])],
      };
    });
  });
  const samples = await stage('Lay out the samples of matter', () => layOutSamples(block, memory));
  for (const { value, from } of samples.values()) {
    makings.push({ sort: 'specimen', pages: [value.page], from });
  }
  const directory = weighing(write, calendarOf(block.release.calendar).value);
  const lives = await stage('Share out what stands on the ground', () => {
    return writeLives(block, stands, memory, { write, keep, directory });
  });
  const outsides = await stage('Make the outside of every thing', async () => {
    const coarse = await Promise.all(maps.map(({ map }) => coarseOf(map, memory)));
    return makeOutsides(block, maps, { tiles, coarse, lives }, { memory, write, keep });
  });
  await stage('Write the directory', async () => {
    for (const [at, map] of maps.entries()) {
      const { value: { pages } = { pages: [] }, from = [] } = tiles[at] ?? {};
      makings.push(...makingsOfTiles(block, map, levels[at] ?? [], pages));
      makings.push(...(beside[at] ?? []).filter(({ levels }) => levels.length > 0).map(makingOf));
      for (const page of pages) await directory.put(pageOfTiles(block, map.map, page), from);
    }
    const pages = pagesOfBlock(block, outsides, samples, await townsOf(block));
    for (const { value, from } of pages) await directory.put(value, from);
    directory.end();
  });

  const named = new Set(makings.flatMap(({ pages }) => pages));
  for (const name of shelf.names()) if (!named.has(name)) shelf.take(name);
  const pieces = { ...piecesOf(world), ...piecesOfPacks(packs) };
  return { cook, pieces, makings, steps: memory.steps() };
}

/** The towns by their names, for each globe with a table of them. */
async function townsOf(block: Block): Promise<TownsOnGlobes> {
  const known = block.things.flatMap((id) => block.known(id) ?? []);
  return new Map(
    await Promise.all(known.map(async (known) => [known.of, await townsCalledOn(known)] as const)),
  );
}

/** Puts the pages in a pack on the shelf, but for those that lie there from an earlier cook. */
function unpack({ lives, pages }: Pack, shelf: Shelf): void {
  for (const { entry } of lives.list.pages) {
    if (shelf.bytes(entry.page) === entry.bytes) continue;
    const file = pages.read(entry.page);
    if (!file) throw new Error(`The page ${entry.page} is not in the pack that lists it.`);
    shelf.put({ name: entry.page, file });
  }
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

/** Says what pages were made from that lie on the shelf already. */
type Keep = (sort: Making['sort'], pages: readonly PageName[], from: readonly string[]) => void;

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

/** Writes the pages of all that stands on the ground, with their directory, and gives what the outside of each thing tells of it. */
async function writeLives(
  block: Block,
  stands: Stands,
  memory: Memory,
  { write, keep, directory }: { write: Write; keep: Keep; directory: DirectoryWriter },
): Promise<LivesByThing> {
  const lives = new Map<Id, Made<readonly LivesOutside[]>>();
  const sources = fieldsIn<Release>(calledRelease(), 'name', 'start', 'present');
  for (const of of block.things) {
    const outsides: LivesOutside[] = [];
    const rests: string[] = [];
    for (const { value: carried, from } of await stands(block, of, memory)) {
      const made = await livesOn(carried, block.release);
      if (!made) continue;
      const restsOn = [...sources, ...from];
      for (const page of made.pages) write('stays', page, restsOn);
      if (made.there.length > 0) keep('stays', made.there, restsOn);
      for (const page of made.directory) await directory.put(page, restsOn);
      outsides.push(made.outside);
      rests.push(...restsOn);
    }
    if (outsides.length > 0) lives.set(of, { value: outsides, from: [...new Set(rests)] });
  }
  return lives;
}

/** What is known of the maps by the time that the outsides are made: of each in their order, and of what stands on them. */
interface ToldOfMaps {
  readonly tiles: readonly Made<PagesByDate>[];
  readonly coarse: readonly (CoarseToHold | undefined)[];
  readonly lives: LivesByThing;
}

/** Makes the outside of everything, from the leaves of the tree up, because each names the page of what lies in it. */
async function makeOutsides(
  block: Block,
  maps: readonly MapWithKeys[],
  { tiles, coarse, lives }: ToldOfMaps,
  { memory, write, keep }: { memory: Memory; write: Write; keep: Keep },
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
    const [climate, typical, known] = [await writeClimate(id), await writeRules(id), await writeKnown(id)];
    const standing = lives.get(id);
    const listed = await writeCatalogue(id);
    const { pieces, from: ofPieces } = cutOf(id);
    const { value, from } = madeFrom(block, (block) => {
      const [stands, lights] = [standing?.value, listed.value];
      const named = { inside, outlines, known, pieces, climate, typical, lives: stands, catalogue: lights };
      return naming(outsideOf(block, id), named);
    });
    // Where nothing lies in it, its outside would come out otherwise if something did. So it is with its climate and with
    // the rules for its ground.
    const named = [...outlines.values()].flatMap((pages) => pages.map(({ page }) => page));
    const rests = [
      ...from,
      inside ?? ofWhat(id, 'children'),
      climate ?? ofWhat(id, 'climate'),
      typical ?? ofWhat(id, 'typical ground'),
      ...named,
      known ?? ofWhat(id, 'known ground'),
      ...ofPieces,
      ...(standing?.from ?? []),
      ...listed.from,
    ];
    outsides.set(id, { value, from: rests });
    return { outside: value, ...(await looksOn(id)) };
  }
  /**
   * The coarse looks and the coarse pictures of the maps on a ball, as its parent holds them. Pages of their own hold the
   * looks of earlier dates.
   */
  async function looksOn(id: Id): Promise<Omit<ChildToHold, 'outside'>> {
    // Nothing holds the root of the tree. A piece of ground is far smaller than a pixel of the coarse look of a globe.
    if (id === block.root || !block.ball(id)) return { looks: [], pictures: [], earlier: [] };
    const pictures = maps.flatMap(({ map }, at) => (map.of === id ? (coarse[at] ?? []) : []));
    const all = await Promise.all(
      maps.flatMap((map) => {
        const work = async () => ({ map: map.map, made: await memory.work('look from afar', fromAfar(map)) });
        return map.map.of === id ? [work()] : [];
      }),
    );
    const earlier = all.flatMap(({ map, made: { earlier } }): EarlierLooks[] => {
      if (!earlier) return [];
      const rests = sourcesOfLooks(map);
      const levels = earlier.levels.map((pages) => {
        return pages.map(({ from, page, bytes }): LooksLink => {
          const fault = looksTooLarge(map, from, bytes, calendar);
          if (fault !== undefined) wrong.push(fault);
          keep('looks', [page], rests);
          return { from, page };
        });
      });
      return [{ map: map.name, until: earlier.until, levels }];
    });
    return { looks: all.map(({ made }) => insideOf(made)), pictures, earlier };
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
  /** Writes the lights of the catalogue of a thing, where it has one, and gives what its outside says of that. */
  async function writeCatalogue(id: Id): Promise<Made<CatalogueOutside | undefined>> {
    const { value: catalogue, from } = madeFrom(block, (block) => ({ is: block.catalogue(id) }));
    if (!catalogue.is) return { value: undefined, from };
    const page = await pageOfCatalogue(catalogue.is);
    const fault = catalogueTooLarge(catalogue.is, page);
    if (fault !== undefined) wrong.push(fault);
    return {
      value: { ...catalogueOutside(catalogue.is), page: write('catalogue', page, from) },
      from: [...from, page.name],
    };
  }

  /** Writes the climate of a globe, where a recipe tells of one. */
  async function writeClimate(id: Id): Promise<PageName | undefined> {
    const { value, from } = madeFrom(block, (block) => ({ maps: block.climate(id)?.maps }));
    if (!value.maps) return undefined;
    const page = await pageOfClimate(id, value.maps);
    const fault = climateTooLarge(id, value.maps, page);
    if (fault !== undefined) wrong.push(fault);
    return write('climate', page, from);
  }
  /** Writes the rules for the ground of a globe wherever no recipe tells of any, where there are such rules. */
  async function writeRules(id: Id): Promise<PageName | undefined> {
    const { value, from } = madeFrom(block, (block) => ({ of: rulesOf(block, id) }));
    if (!value.of) return undefined;
    const page = await pageOfRules(value.of);
    const fault = rulesTooLarge(value.of.rules, page);
    if (fault !== undefined) wrong.push(fault);
    return write('typical', page, from);
  }
  async function writeKnown(id: Id): Promise<PageName | undefined> {
    const { value, from } = madeFrom(block, (block) => block.known(id) ?? null);
    return value ? write('known ground', await pageOfKnown(value), from) : undefined;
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

/** What lies on the tiles of a map beside its layers, at every level, and what it rests on. */
interface Beside extends Pick<Making, 'from'> {
  readonly sort: 'picture' | 'heights';
  readonly levels: readonly (readonly DrawnLayer[])[];
}

/** The picture of a map. And the heights of a piece of ground, which lie on the map of what covers it. */
async function besideLayers(block: Block, cut: MapToCut, memory: Memory): Promise<Beside[]> {
  const { map } = cut;
  const ground = block.ground(map.of);
  const beside: Beside[] = [
    { sort: 'picture', levels: await drawnPicture(cut, memory), from: pictureRestsOn(map) },
  ];
  if (ground?.name === map.name) {
    const levels = await drawnHeights(block, ground, memory);
    beside.push({
      sort: 'heights',
      levels: levels.map((layer) => [layer]),
      from: heightsRestOn(block, ground),
    });
  }
  // One without any level stays here as well: that it has none also follows from what it rests on.
  return beside;
}

/** The layers of a map at every level, with what lies beside them. Any of these can go further down than the others. */
function withBeside(levels: readonly (readonly DrawnLayer[])[], beside: readonly Beside[]): DrawnLayer[][] {
  const count = Math.max(levels.length, ...beside.map(({ levels }) => levels.length));
  return Array.from({ length: count }, (_, level) => {
    return [...(levels[level] ?? []), ...beside.flatMap(({ levels }) => levels[level] ?? [])];
  });
}

function makingOf({ sort, levels, from }: Beside): Making {
  const tiles = levels.flat().flatMap(({ drawn }) => drawn.flatMap(({ tiles }) => tiles));
  return { sort, pages: [...new Set(tiles.map(({ page }) => page))], from };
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
