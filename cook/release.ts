import type { Id } from '../contract/names.ts';
import type { OutlinesLink } from '../contract/outlines.ts';
import type { Outside } from '../contract/outside.ts';
import type { PageName } from '../contract/pages.ts';
import { calendarOf } from '../contract/time/calendar.ts';
import type { World } from '../contract/world.ts';
import { type Block, blockOf, type MapInBlock } from './block.ts';
import { CannotCook } from './cannot.ts';
import { pageOfTiles, pagesOfBlock, sourcesOfHeights, sourcesOfTiles } from './directory/pages.ts';
import { drawnHeights, heightsRestOn } from './ground/heights.ts';
import { type Made, madeFrom } from './made.ts';
import { drawn, type MapWithKeys, withKeys } from './map/draw.ts';
import { type DrawnLayer, type TilePage, tilePages } from './map/entries.ts';
import { mapsToCut, restsOf } from './map/sheets.ts';
import { outlinesIn, outlinesTooLarge, pageOfOutlines } from './outside/outlines.ts';
import { naming, outsideOf } from './outside/outside.ts';
import { type ChildToHold, pageOfChildren, tooLarge } from './outside/page.ts';
import { directoryPage, type PageFile } from './page.ts';
import { ofWhat, piecesOf } from './pieces.ts';
import type { Shelf } from './shelf.ts';
import type { Crew } from './work/crew.ts';
import { type CookRecord, type Making, rememberedBy } from './work/record.ts';

/** What it takes to cook: where the pages go, who does the work, and what an earlier cook has left. */
export interface Kitchen {
  readonly shelf: Shelf;
  readonly crew: Crew;
  /** Which cook this is. Another one may make other pages out of the same recipes. */
  readonly cook: string;
  readonly before?: CookRecord | undefined;
  /** Hears of each stage of the work as it ends, and how many seconds it took. */
  readonly tell?: (stage: string, seconds: number) => void;
}

/**
 * Cooks a world: puts on the shelf every page that the engine will ask for, and nothing else. What the earlier cook has
 * left is used again where it still holds, and the pages come out the same as without it.
 */
export async function cookWorld(world: World, kitchen: Kitchen): Promise<CookRecord> {
  const { shelf, crew, cook, before, tell = () => {} } = kitchen;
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
    const grounds = block.things.flatMap((id) => block.ground(id) ?? []);
    return Promise.all(
      grounds.map(async (ground) => ({ ground, levels: await drawnHeights(block, ground, memory) })),
    );
  });
  const outsides = await stage('Make the outside of every thing', () => makeOutsides(block, maps, write));
  await stage('Write the directory', async () => {
    for (const [at, map] of maps.entries()) {
      const pages = tilePages(levels[at] ?? []);
      makings.push(...makingsOfTiles(block, map, levels[at] ?? [], pages));
      const from = sourcesOfTiles(block, map.map);
      for (const page of pages) write('tiles', await directoryPage(pageOfTiles(block, map.map, page)), from);
    }
    for (const { ground, levels } of heights) {
      if (levels.length === 0) continue;
      const pages = levels.flatMap(({ drawn }) =>
        drawn.flatMap(({ tiles }) => tiles.map(({ page }) => page)),
      );
      makings.push({ sort: 'heights', pages, from: heightsRestOn(block, ground) });
      const from = sourcesOfHeights(block, ground);
      for (const page of tilePages(levels.map((layer) => [layer]))) {
        write('tiles', await directoryPage(pageOfTiles(block, ground, page)), from);
      }
    }
    for (const { value, from } of pagesOfBlock(block, outsides)) {
      write(value.address.holds, await directoryPage(value), from);
    }
  });

  const named = new Set(makings.flatMap(({ pages }) => pages));
  for (const name of shelf.names()) if (!named.has(name)) shelf.take(name);
  return { cook, pieces: piecesOf(world), makings, steps: memory.steps() };
}

type Write = (sort: Making['sort'], page: PageFile, from: readonly string[]) => PageName;

/** Makes the outside of everything, from the leaves of the tree up, because each names the page of what lies in it. */
async function makeOutsides(block: Block, maps: readonly MapWithKeys[], write: Write) {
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
    const { value, from } = madeFrom(block, (block) => naming(outsideOf(block, id), { inside, outlines }));
    // Where nothing lies in it, its outside would come out otherwise if something did.
    const named = [...outlines.values()].flatMap((pages) => pages.map(({ page }) => page));
    outsides.set(id, { value, from: [...from, inside ?? ofWhat(id, 'children'), ...named] });
    return { outside: value, maps: maps.filter(({ map }) => map.of === id) };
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
  function sourcesOfChild({ outside, maps }: ChildToHold): string[] {
    return [
      ...(outsides.get(outside.id)?.from ?? []),
      ...maps.flatMap(({ map }) => map.layers.flatMap((layer) => restsOf(block, map, layer))),
    ];
  }
  await make(block.root);
  if (wrong.length > 0) throw new CannotCook(wrong.join('\n\n'));
  return outsides;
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
