import type { Catalogue } from '../../contract/catalogues.ts';
import { type ClimateHeld, onGrid } from '../../contract/climate-page.ts';
import type { Cloud } from '../../contract/clouds.ts';
import type { ThingEntry, TileEntry } from '../../contract/directory.ts';
import type { EarlierLooks, LooksLink } from '../../contract/looks.ts';
import type { Material } from '../../contract/materials.ts';
import type { Id } from '../../contract/names.ts';
import type {
  CatalogueOutside,
  Child,
  Cut,
  LayerOutside,
  LookEntry,
  MapOutside,
  Outside,
  PlateOutside,
  StateFrom,
} from '../../contract/outside.ts';
import { type PageAddress, type PageLink, type PageName, tilesUnder } from '../../contract/pages.ts';
import type { Body, MapLayer, MapOnGlobe, Plate } from '../../contract/parts.ts';
import { lengthOf, NO_PLATE } from '../../contract/places.ts';
import type { Swarm } from '../../contract/swarms.ts';
import type { Thing } from '../../contract/things.ts';
import { TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { type MapPiece, piecesOver } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { WayDown } from '../../contract/way-down.ts';
import type { World } from '../../contract/world.ts';
import { zoomTo } from '../../engine/brain/moves.ts';
import { goTo, type Moved, withPlate } from '../../engine/brain/time.ts';
import type { Known, PageOfThings } from '../../engine/plan/known.ts';
import type { Need, Plan } from '../../engine/plan/plan.ts';
import { digestOf } from '../digest.ts';
import { aboutAt } from '../oracles/about.ts';
import { largestRadius } from '../oracles/ground.ts';
import { reachOf } from '../oracles/growth.ts';
import { headingsOn } from '../oracles/lean.ts';
import { namesIn } from '../oracles/names.ts';
import { plateUnder } from '../oracles/plates.ts';
import { side } from '../oracles/sides.ts';

/*
 * What the brain asks for, answered from a world directly. No cook and no loader is in between, so a fault of theirs
 * cannot hide one of the brain.
 *
 * The outsides are made from the records. The tiles are not: which of them holds a picture, which is covered and which
 * is empty is drawn by lot, so that all three come up in every view.
 */

/** Everything that the loader could ever bring of a world, by the page that it is on. */
export interface Block {
  readonly world: World;
  readonly things: ReadonlyMap<Id, ThingEntry>;
  readonly outsides: ReadonlyMap<PageName, readonly Child[]>;
  /** The coarse looks on dates that the outsides do not tell. */
  readonly looks: ReadonlyMap<PageName, readonly LookEntry[]>;
  readonly climates: ReadonlyMap<PageName, ClimateHeld>;
  /** The ways down from the states of each material. Nobody has made a sample for these worlds, so none leads anywhere. */
  readonly materials: ReadonlyMap<string, readonly WayDown[]>;
  /** What the directory says of the tiles in one tile. Where it has no page for them, it says nothing. */
  tilesIn(address: PageAddress): readonly TileEntry[];
}

export function blockOf(world: World): Block {
  const outsides = new Map(world.things.map((thing) => [thing.id, outsideOf(world, thing)]));
  const outside = (id: Id) => outsides.get(id) as Outside;
  const things = world.things.map(({ id }): [Id, ThingEntry] => {
    const way = wayTo(world, id).map(outside);
    const standIns = [...kinOf(world, id)]
      .filter((kin) => !way.some((thing) => thing.id === kin))
      .map(outside);
    // Every page has records of its own, as it is with pages that are read one by one.
    return [id, structuredClone({ way, standIns })];
  });
  const children = world.things.flatMap(({ id }): [PageName, Child[]][] => {
    const { inside } = outside(id);
    const inIt = world.things.filter(({ parent }) => parent === id).map((child) => outside(child.id));
    return inside === undefined
      ? []
      : [[inside, structuredClone(inIt.map((outside) => ({ outside, looks: looksOf(outside) })))]];
  });
  const maps = world.parts.filter((part) => part.kind === 'map on a globe');
  const pages = new Map<string, readonly TileEntry[]>();
  return {
    world,
    things: new Map(things),
    outsides: new Map(children),
    looks: new Map(),
    climates: new Map(world.climates.map((climate) => [climateOf(world, climate.of), onGrid(climate)])),
    materials: new Map(world.materials.map(({ name, names, states }) => [name, waysOf(names, states)])),
    tilesIn(address) {
      const key = wordOf(address);
      const known = pages.get(key);
      if (known) return known;
      const map = maps.find(({ of, name }) => of === address.of && name === address.part) as MapOnGlobe;
      const made = entriesIn(map, outside(map.of), address.tile as Tile);
      pages.set(key, made);
      return made;
    },
  };
}

function waysOf(names: Material['names'], states: Material['states']): WayDown[] {
  return states.map((state) => {
    if (state.sample) throw new Error(`These worlds have no page for the sample "${state.sample}".`);
    return { state: state.name, names: state.names ?? names, steps: [] };
  });
}

/** The same world with its maps drawn so many times finer. So the pages of their tiles go many levels down. */
export function finelyMapped(world: World, times = 60): World {
  const parts = world.parts.map((part) => {
    return part.kind === 'map on a globe' ? { ...part, detail: part.detail / times } : part;
  });
  return { ...world, parts };
}

/**
 * The same block with every map cut by date wherever a layer has a key, so that no page speaks of two of them unless it
 * lies further down. A page for a piece tells each cut that serves on a date of the piece. Where the last of them goes
 * over into the next one, it tells that as well, for its first instant.
 */
export function cutByDate(block: Block): Block {
  const cutMap = (of: Id, map: MapOutside): MapOutside => {
    const recipe = block.world.parts.find((part) => part.of === of && part.name === map.name) as MapOnGlobe;
    const start = (map.life ?? thingIn(block.world, of).life).start.date;
    const later = recipe.layers.flatMap((layer) => datesOf(layer, start)).sort(compareDates);
    const starts = [start, ...later].filter((date, at, all) => {
      return at === 0 || compareDates(all.slice(0, at).reduce(latest), date) < 0;
    });
    return {
      ...map,
      pieces: { starts, together: Array.from({ length: 24 }, (_, level) => 2 ** (level % 3)) },
    };
  };
  const cut = (outside: Outside) => {
    return { ...outside, maps: outside.maps.map((map) => cutMap(outside.id, map)) };
  };
  const things = [...block.things].map(([id, { way, standIns }]): [Id, ThingEntry] => {
    return [id, { way: way.map(cut), standIns: standIns.map(cut) }];
  });
  const outsides = [...block.outsides].map(([page, children]): [PageName, Child[]] => {
    return [page, children.map((child) => ({ ...child, outside: cut(child.outside) }))];
  });
  const maps = things.flatMap(([, { way }]) =>
    way.flatMap(({ id, maps }) => maps.map((map) => ({ id, map }))),
  );
  const pages = new Map<string, readonly TileEntry[]>();
  return {
    ...block,
    things: new Map(things),
    outsides: new Map(outsides),
    tilesIn({ piece, ...address }) {
      const key = wordOf({ ...address, ...(piece !== undefined && { piece }) });
      const found = maps.find(({ id, map }) => id === address.of && map.name === address.part);
      if (!found || piece === undefined) throw new Error('A map that is cut by date is asked for a piece.');
      const made =
        pages.get(key) ??
        block.tilesIn(address).map((entry) => {
          return inPiece(entry, piecesOver(found.map, address.tile as Tile)[piece] ?? {});
        });
      pages.set(key, made);
      return made;
    },
  };
}

/** How many keys the coarse look of a map has in `withHistory`, and how many of them stand on a page. */
export const HISTORY = { keys: 80, onAPage: 5 };

/**
 * The same block with a long history of the coarse look of every map, up to the present or to its end. The keys lie
 * closer together the later they are, and each names a grid of its own number, from 0. The page of the parent tells the
 * last of them, and the others stand on pages of their own.
 */
export function withHistory(block: Block): Block {
  const looks = new Map<PageName, readonly LookEntry[]>();
  const { keys, onAPage } = HISTORY;
  const aged = (child: Child): Child => {
    const { outside } = child;
    const earlier = outside.maps.map((map): EarlierLooks => {
      const dates = datesOfLooks(block, outside, map);
      const until = dates[keys - onAPage] as ExactDate;
      const levels: LooksLink[][] = [];
      for (let halved = 0; levels.at(-1)?.length !== 1; halved += 1) {
        const kept = [...dates.keys()].filter((at) => at < keys - onAPage && at % 2 ** halved === 0);
        const pages = Array.from({ length: Math.ceil(kept.length / onAPage) }, (_, at) => {
          const told = kept.slice(at * onAPage, (at + 1) * onAPage);
          const page = nameFrom('looks', outside.id, map.name, halved, at);
          const next = kept[(at + 1) * onAPage];
          looks.set(page, historyOf(child, map.name, told, dates, next === undefined ? until : dates[next]));
          return { from: dates[told[0] as number] as ExactDate, page };
        });
        levels.push(pages);
      }
      return { map: map.name, until, levels };
    });
    const last = Array.from({ length: onAPage }, (_, at) => keys - onAPage + at);
    const inside = outside.maps.flatMap((map) =>
      historyOf(child, map.name, last, datesOfLooks(block, outside, map)),
    );
    return { outside, looks: inside, ...(earlier.length > 0 && { earlier }) };
  };
  const outsides = [...block.outsides].map(([page, children]): [PageName, Child[]] => {
    return [page, children.map(aged)];
  });
  return { ...block, outsides: new Map(outsides), looks };
}

/** The dates of the keys that the coarse look of a map has in `withHistory`. Each step is shorter than the one before it. */
export function datesOfLooks({ world }: Block, { life }: Outside, map: MapOutside): ExactDate[] {
  const { start, end } = map.life ?? life;
  const last = end?.date ?? world.release.present;
  return Array.from({ length: HISTORY.keys }, (_, at) => {
    const left = Math.round((last.day - start.date.day) * (1 - at / HISTORY.keys) ** 3);
    return at === 0 ? start.date : { day: last.day - left, nanoseconds: 0 };
  });
}

/** What a page says of a map whose keys stand on it. */
function historyOf(
  { looks }: Child,
  map: string,
  told: readonly number[],
  dates: readonly ExactDate[],
  end: ExactDate = AFTER_ALL,
): LookEntry[] {
  const cuts = told.map((grid) => ({ from: dates[grid] as ExactDate, grid }));
  return looks.filter((look) => look.map === map).map((look) => ({ ...look, cuts, end }));
}

function latest(one: ExactDate, other: ExactDate): ExactDate {
  return compareDates(one, other) < 0 ? other : one;
}

/** What an entry says in a page for one piece of the dates. */
function inPiece({ cuts, end, ...rest }: TileEntry, { from, to }: MapPiece): TileEntry {
  const endOf = (at: number) => cuts[at + 1]?.from ?? end;
  const serving = cuts.flatMap((cut, at) => {
    const isOver = from && compareDates(endOf(at), from) <= 0;
    return isOver || (to && compareDates(cut.from, to) >= 0) ? [] : [at];
  });
  const last = serving.at(-1) ?? 0;
  const next = cuts[last + 1];
  const told = serving.map((at) => cuts[at] as TileEntry['cuts'][number]);
  if (!cuts[last]?.blends || !next) return { ...rest, cuts: told, end: endOf(last) };
  const { blends: _, ...then } = next;
  const tick = { day: next.from.day, nanoseconds: next.from.nanoseconds + 1 };
  return { ...rest, cuts: [...told, then], end: tick };
}

/** What is held of a block. Without a list of pages, all of it is. */
export interface Held {
  readonly pages: ReadonlySet<PageName>;
  readonly directory: ReadonlySet<string>;
}

export function knownIn(block: Block, held?: Held): Known {
  const { world, things, outsides, looks, climates, materials, tilesIn } = block;
  const { name: release, firstView } = world.release;
  const isHeld = (page: PageName) => held === undefined || held.pages.has(page);
  const has = (address: PageAddress) => held === undefined || held.directory.has(wordOf(address));
  // All of them stand in the first piece, and no other one is named.
  const names = [{ entries: namesIn(world), further: [] }];
  const entryOf = (id: Id) => {
    // The root of the release holds the thing of the first view, and is always held.
    return id === firstView.chosen || has({ release, holds: 'thing', of: id }) ? things.get(id) : undefined;
  };
  /** A thing from outside, out of the first page that holds it, and that page. */
  const outsideOn = (id: Id): { outside: Outside; page: PageOfThings } | undefined => {
    for (const { id: other } of world.things) {
      const { way = [], standIns = [] } = entryOf(other) ?? {};
      const outside = [...way, ...standIns].find((outside) => outside.id === id);
      const isRoot = other === firstView.chosen;
      const directory: PageAddress = isRoot
        ? { release, holds: 'root' }
        : { release, holds: 'thing', of: other };
      if (outside) return { outside, page: { directory } };
    }
    for (const [inside, children] of outsides) {
      const found = isHeld(inside) && children.find(({ outside }) => outside.id === id);
      if (found) return { outside: found.outside, page: { outsides: inside } };
    }
    return undefined;
  };
  return {
    release: world.release,
    thing: (id) =>
      entryOf(id) ?? (held === undefined || has({ release, holds: 'thing', of: id }) ? 'none' : undefined),
    outside: (id) => outsideOn(id)?.outside,
    outsideFrom: (id) => outsideOn(id)?.page,
    children: (inside) => (isHeld(inside) ? outsides.get(inside) : undefined),
    looks: (page) => (isHeld(page) ? looks.get(page) : undefined),
    climate: (page) => (isHeld(page) ? climates.get(page) : undefined),
    // The ground that is made by rules has tests of its own, and so has the plate under a place.
    knownGround: () => undefined,
    // The maps of these worlds have no pages with their outlines. So each ball says itself what it is made of.
    outlines: () => undefined,
    typical: () => undefined,
    here: () => undefined,
    tiles(of, map, over, piece) {
      const address: PageAddress = {
        release,
        holds: 'tiles',
        of,
        part: map,
        tile: over,
        ...(piece !== undefined && { piece }),
      };
      return has(address) ? tilesIn(address) : undefined;
    },
    // Nothing stands on the ground of these worlds.
    lives: () => 'none',
    stays: () => undefined,
    material: (part) => (has({ release, holds: 'material', part }) ? materials.get(part) : undefined),
    // And none of their ground is seen from close by.
    heights: () => undefined,
    names: (piece) => (has({ release, holds: 'names', piece }) ? names[piece] : undefined),
    isHeld,
  };
}

/** Holds what a plan asked for, as if the line had brought it. */
export function withAll(held: Held, needs: readonly Need[]): Held {
  const pages = new Set(held.pages);
  const directory = new Set(held.directory);
  for (const need of needs) {
    if ('directory' in need) directory.add(wordOf(need.directory));
    else pages.add(nameOf(need));
  }
  return { pages, directory };
}

/** Whether a page is held. */
export function isIn({ pages, directory }: Held, page: Need): boolean {
  return 'directory' in page ? directory.has(wordOf(page.directory)) : pages.has(nameOf(page));
}

/** The name of a page of content. */
function nameOf(need: Exclude<Need, { readonly directory: PageAddress }>): PageName {
  if ('outsides' in need) return need.outsides;
  if ('heights' in need) return need.heights;
  if ('looks' in need) return need.looks;
  if ('outlines' in need) return need.outlines;
  if ('climate' in need) return need.climate;
  if ('knownGround' in need) return need.knownGround;
  if ('specimen' in need) return need.specimen;
  if ('picture' in need) return need.picture;
  if ('catalogue' in need) return need.catalogue;
  if ('typical' in need) return need.typical;
  if ('here' in need) return need.here;
  return 'stays' in need ? need.stays : need.tile;
}

export const NOTHING_HELD: Held = { pages: new Set(), directory: new Set() };

/** What a picture rests on, and nothing else. */
export function heldBy({ restsOn: { pages, directory } }: Plan): Held {
  return { pages: new Set(pages), directory: new Set(directory.map(wordOf)) };
}

/** How many levels the worst place in a picture lies behind it, where 99 stands for a tile that shows nothing yet. */
export function furthestBehind({ globes }: Plan): number {
  const behind = globes
    .flatMap(({ layers }) => layers)
    .flatMap(({ level, tiles }) => {
      return tiles.map(({ shown, over }) => (shown ? level - (over?.level ?? level) : 99));
    });
  return Math.max(0, ...behind);
}

/**
 * What is known while all that lies in anything else is withheld: the page of its inside, and all of its tiles. What a
 * view is about, and what that lies in, is told by its picture and by nothing else that a view may name.
 */
export function withoutOthers(known: Known, world: World, { chosen, kept, date }: View): Known {
  const named = [chosen, ...(kept ? [kept.thing] : [])];
  const open = new Set(named.flatMap((id) => wayTo(world, aboutAt(world, id, date).about)));
  const insides = new Set([...open].map((id) => known.outside(id)?.inside));
  return {
    ...known,
    thing: (id) => (named.includes(id) ? known.thing(id) : undefined),
    children: (inside) => (insides.has(inside) ? known.children(inside) : undefined),
    tiles: (of, map, over, piece) => (open.has(of) ? known.tiles(of, map, over, piece) : undefined),
  };
}

/** What a move makes of a view while every page is here that it needs. It gives nothing only where one is missing. */
export function made<Made>(move: Made | undefined): Made {
  if (move === undefined) throw new Error('A move gave nothing, though the pages that it needs are here.');
  return move;
}

/** Another width, with every page here that the zoom needs. */
export function widthTo(known: Known, view: View, width: number): View {
  return made(zoomTo(known, view, width));
}

/** Another date, with the plate under a place that the pin takes up known at once. */
export function dateTo(known: Known, world: World, view: View, date: ExactDate): View {
  return answered(known, world, made(goTo(known, view, date)));
}

/** A view after the date has moved, once the pages of the map have said which plate lies under the place of its pin. */
export function answered(known: Known, world: World, moved: Moved, now = moved.view): View {
  const { of, view } = moved.takenUp ?? {};
  const place = view?.angles.ground;
  const plate = of && view && place && plateUnder(world, of, side(place), view.date);
  return moved.takenUp && plate ? withPlate(known, now, moved.takenUp, plate) : now;
}

export function wordOf({ release, holds, of = '', part = '', tile, piece = 0 }: PageAddress): string {
  return JSON.stringify([release, holds, of, part, tile ? Object.values(tile) : [], piece]);
}

/** A name for a page, made from what it is about and not from what it holds, because it holds nothing here. */
export function nameFrom(...words: readonly unknown[]): PageName {
  return digestOf(JSON.stringify(words)).slice(0, 32);
}

function thingIn({ things }: World, id: Id): Thing {
  return things.find((thing) => thing.id === id) as Thing;
}

/** The names of everything that a thing lies in, from the root of the tree down to the thing itself. */
export function wayTo(world: World, id: Id): Id[] {
  const { parent } = thingIn(world, id);
  return parent === undefined ? [id] : [...wayTo(world, parent), id];
}

/** Everything that can ever stand in for a thing, and all that those lie in. */
function kinOf(world: World, id: Id, seen = new Set<Id>()): Set<Id> {
  for (const near of wayTo(world, id)) {
    if (seen.has(near)) continue;
    seen.add(near);
    const { becomes } = thingIn(world, near);
    const origins = world.descents.filter(({ of }) => of === near).flatMap(({ from }) => from);
    for (const next of [...(becomes ? [becomes] : []), ...origins.map(({ thing }) => thing)]) {
      kinOf(world, next, seen);
    }
  }
  return seen;
}

function outsideOf(world: World, thing: Thing): Outside {
  const { id, names, life, parent, place, frame, material, state, becomes, rank, flow } = thing;
  const { reach: growth } = thing;
  const cameFrom = world.descents.filter(({ of }) => of === id).flatMap(({ from }) => from);
  const body = world.parts.find((part) => part.kind === 'body' && part.of === id);
  const reach = reachOf(world, id);
  const lines = world.parts.find((part) => {
    return part.kind === 'lines' && part.lines.some((line) => 'track' in line && line.track === id);
  });
  const track = lines?.kind === 'lines' && lines.lines.find((line) => 'track' in line && line.track === id);
  const maps = world.parts.filter((part) => part.kind === 'map on a globe' && part.of === id) as MapOnGlobe[];
  const hasChildren = world.things.some((child) => child.parent === id);
  const headings = headingsOn(world, id);
  const own = world.parts
    .filter((part) => part.of === id)
    .toSorted((a, b) => ((a.name ?? '') < (b.name ?? '') ? -1 : 1));
  const swarms = own.filter((part) => part.kind === 'swarm').map(withoutSources);
  const clouds = own.filter((part) => part.kind === 'cloud').map(withoutSources);
  const listed = own.find((part) => part.kind === 'catalogue');
  return {
    id,
    names,
    life,
    frame,
    rank,
    maps: maps.map((map) => mapOutside(world, map)),
    ...(swarms.length > 0 && { swarms }),
    ...(clouds.length > 0 && { clouds }),
    ...(listed && { catalogue: catalogueOutside(world, listed) }),
    ...(parent !== undefined && { parent }),
    ...(place && { place }),
    ...(material !== undefined && { material }),
    ...(state !== undefined && { state }),
    ...(becomes !== undefined && { becomes }),
    ...(flow && { flow }),
    ...(cameFrom.length > 0 && { cameFrom }),
    ...(body?.kind === 'body' && { body: ballOutside(body) }),
    ...(headings.length > 0 && { headings }),
    ...(!body && reach > 0 && { reach }),
    ...(growth && growth.sizes.length > 1 && { growth }),
    ...(track && { track: { look: track.look, ...(lines?.life && { life: lines.life }) } }),
    ...(hasChildren && { inside: nameFrom(world.release.name, 'inside', id) }),
    ...(world.climates.some(({ of }) => of === id) && { climate: climateOf(world, id) }),
  };
}

/** The page with the climate of a globe. */
function climateOf({ release }: World, id: Id): PageName {
  return nameFrom(release.name, 'climate', id);
}

function ballOutside({ phases, life, tilt }: Body): NonNullable<Outside['body']> {
  return { phases, ...(life && { life }), ...(tilt && { tilt }) };
}

/** A swarm or a cloud without what no picture needs. */
function withoutSources<Strewn extends Swarm | Cloud | Catalogue>(part: Strewn) {
  const { kind: _, of: __, evidence: ___, account: ____, ...rest } = part;
  return rest;
}

/** What is said of a catalogue, light by light: how far off the furthest stood, and what each gives out. */
function catalogueOutside(world: World, catalogue: Catalogue): CatalogueOutside {
  const { lights, ...rest } = withoutSources(catalogue);
  const page = nameFrom(world.release.name, 'catalogue', catalogue.of);
  const said = { ...rest, page, count: 0, radius: 0, watts: 0, least: Number.POSITIVE_INFINITY };
  for (const [x, y, z, , , , watts] of lights) {
    const far = lengthOf([x, y, z]);
    said.count += 1;
    said.radius = Math.max(said.radius, far);
    said.watts = Math.max(said.watts, watts);
    // As bright as it looks from the middle of its thing, in watts on each square metre.
    said.least = Math.min(said.least, watts / (4 * Math.PI * far ** 2));
  }
  return said;
}

function mapOutside(
  world: World,
  { of, name, detail, life, plates, picture, layers }: MapOnGlobe,
): MapOutside {
  // The pixels of the finest level are no larger than the detail of the map, where the ground is largest.
  let finest = 0;
  for (let tile = (Math.PI / 2) * largestRadius(world, of); tile / TILE_PIXELS > detail; tile /= 2)
    finest += 1;
  const { sheets = [], ...byDate } = picture ?? {};
  const drawn = picture && { finest: Math.max(...sheets.map(({ level }) => level)), ...byDate };
  return {
    name,
    detail,
    plates: plates.map(withoutDoubt),
    finest,
    layers: layers.map(layerOutside),
    ...(drawn && { picture: drawn }),
    ...(life && { life }),
  };
}

/** A plate as an outside holds it: nobody asks there how sure its dates are. */
function withoutDoubt({ name, turns }: Plate): PlateOutside {
  return { name, turns: turns.map(({ date, pole, by }) => ({ date: date.date, pole, by })) };
}

function layerOutside({ keys, state, ...layer }: MapLayer): LayerOutside {
  const carriers = keys.flatMap(({ shapes }) => shapes.map(({ plate = NO_PLATE }) => plate));
  // One entry for each key says the same as one for each change.
  const states = keys.map((key): StateFrom => {
    const own = key.state ?? state;
    return { ...(key.date && { from: key.date.date }), ...(own !== undefined && { state: own }) };
  });
  return {
    ...layer,
    ...(states.some(({ state }) => state !== undefined) && { states }),
    carriers: [...new Set(carriers)].map((plate) => ({ plate })),
  };
}

/** What has tiles of its own: all that one plate carries in a layer, or all in it that none does. */
interface Sheet {
  readonly layer: MapLayer;
  readonly plate?: string;
}

function sheetsOf({ layers }: MapOnGlobe): Sheet[] {
  return layers.flatMap((layer) => {
    return layerOutside(layer).carriers.map(({ plate }): Sheet => {
      return { layer, ...(plate !== NO_PLATE && { plate }) };
    });
  });
}

/** How many levels in time each layer has here at most. */
const LEVELS_IN_TIME = 3;

/**
 * What a page of the directory says. There is one for each face. For any other tile there is one only where something is
 * drawn on a quarter of it. It speaks of every sheet, also where that is covered or empty.
 */
function entriesIn(map: MapOnGlobe, { maps, life }: Outside, over: Tile): TileEntry[] {
  const { finest = 0 } = maps.find(({ name }) => name === map.name) ?? {};
  const start = (map.life ?? life).start.date;
  const sheets = sheetsOf(map);
  const isDrawn = (tile: Tile) => sheets.some((sheet) => lotOf(map, sheet, tile) === 'pages');
  if (over.level > 0 && !quartersOf(over).some(isDrawn)) return [];
  const tiles = tilesUnder(over).filter(({ level }) => level <= finest);
  return sheets.flatMap((sheet) => tiles.flatMap((tile) => entriesOf(map, sheet, tile, start)));
}

/** What is said of one tile of a sheet, by level in time. A level that would say the same as the one before is left out. */
function entriesOf(map: MapOnGlobe, sheet: Sheet, tile: Tile, start: ExactDate): TileEntry[] {
  const lot = lotOf(map, sheet, tile);
  const { layer, plate } = sheet;
  const keys = datesOf(layer, start);
  const all = lot === 'pages' ? keys : keys.slice(0, 1);
  // Before the first key of a layer, its tiles are there and show nothing.
  const isLate = compareDates(start, all[0] ?? start) < 0;
  const before = isLate ? [{ from: start, nothing: true } as const] : [];
  const entries = Array.from({ length: LEVELS_IN_TIME }, (_, halved): TileEntry => {
    const dates = all.filter((_, at) => at === 0 || (all.length - at) % 2 ** halved === 0);
    const cuts = cutsAt(dates, layer, (from) => {
      if (lot !== 'pages') return { [lot]: true } as { readonly whole: true };
      return pageAt(map, layer.name, plate, tile, from);
    });
    return {
      layer: layer.name,
      ...(plate !== undefined && { plate }),
      tile,
      halved,
      cuts: [...before, ...cuts],
      end: AFTER_ALL,
    };
  });
  return entries.filter(({ cuts }, at) => cuts.length !== entries[at - 1]?.cuts.length);
}

/** An instant that is later than all that any world here holds. */
const AFTER_ALL: ExactDate = { day: 10 ** 9, nanoseconds: 0 };

function datesOf({ keys }: MapLayer, start: ExactDate): ExactDate[] {
  return keys.map(({ date }) => date?.date ?? start);
}

function cutsAt<Grid>(
  dates: readonly ExactDate[],
  { change }: Pick<MapLayer, 'change'>,
  gridAt: (from: ExactDate) => Grid,
): Cut<Grid>[] {
  return dates.map((from, at): Cut<Grid> => {
    const blends = change === 'grows' && at < dates.length - 1;
    return { from, ...(blends && { blends: true }), ...gridAt(from) } as Cut<Grid>;
  });
}

/** What a tile shows: pages, or nothing but one answer at every date. The coarsest tiles always have pages. */
function lotOf(map: MapOnGlobe, sheet: Sheet, tile: Tile): 'pages' | 'whole' | 'nothing' {
  if (tile.level === 0) return 'pages';
  const over = lotOf(map, sheet, quarterOver(tile));
  if (over !== 'pages') return over;
  const lot = Number.parseInt(nameFrom('lot', map.of, sheet.layer.name, sheet.plate, tile).slice(0, 4), 16);
  return (['whole', 'nothing'] as const)[lot % 8] ?? 'pages';
}

function pageAt(map: MapOnGlobe, ...rest: readonly unknown[]): PageLink {
  return { page: nameFrom(map.of, map.name, ...rest), bytes: 9_000 };
}

export function quarterOver({ face, level, x, y }: Tile): Tile {
  return { face, level: level - 1, x: x >> 1, y: y >> 1 };
}

function quartersOf({ face, level, x, y }: Tile): Tile[] {
  return [0, 1, 2, 3].map((at) => ({ face, level: level + 1, x: 2 * x + (at % 2), y: 2 * y + (at >> 1) }));
}

function looksOf(outside: Outside): LookEntry[] {
  let grid = 0;
  return outside.maps.flatMap((map) => {
    const from = (map.life ?? outside.life).start.date;
    return map.layers.flatMap(({ name, carriers }) => {
      return carriers.flatMap(({ plate }) => {
        return [0, 1, 2, 3, 4, 5].map((face): LookEntry => {
          grid += 1;
          const on = plate !== NO_PLATE && { plate };
          return { map: map.name, layer: name, ...on, face, cuts: [{ from, grid }], end: AFTER_ALL };
        });
      });
    });
  });
}
