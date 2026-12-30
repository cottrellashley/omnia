import type { Catalogue } from '../contract/catalogues.ts';
import type { Climate } from '../contract/climates.ts';
import type { Cloud } from '../contract/clouds.ts';
import type { Origin } from '../contract/descent.ts';
import { hasGround, largestGround } from '../contract/fit/ground.ts';
import type { Ground } from '../contract/ground.ts';
import type { Happening } from '../contract/happenings.ts';
import type { KnownGround } from '../contract/known-ground.ts';
import type { Material } from '../contract/materials.ts';
import type { Id } from '../contract/names.ts';
import type { Body, Lines, MapKey, MapLayer, MapOnGlobe, Track } from '../contract/parts.ts';
import { type Carrier, NO_PLATE } from '../contract/places.ts';
import type { Release } from '../contract/release.ts';
import type { Outline } from '../contract/shapes.ts';
import type { Specimen } from '../contract/specimens.ts';
import type { Swarm } from '../contract/swarms.ts';
import type { Thing } from '../contract/things.ts';
import type { TypicalGround } from '../contract/typical.ts';
import type { World } from '../contract/world.ts';
import { type CoverMap, mapOfGround } from './ground/cover.ts';
import { batched, withSurfaces } from './map/batches.ts';

/** What the recipes of a world say, each at hand by what it belongs to. */
export interface Block {
  readonly release: Omit<Release, 'clocks'>;
  readonly root: Id;
  /** Every thing and every happening, in the order of the ids. */
  readonly things: readonly Id[];
  readonly happenings: readonly Happening[];
  thing(id: Id): Thing;
  /** What lies directly in a thing, in the order of the ids. */
  children(of: Id): readonly Id[];
  /** The ball that a thing is. What is no body has none. */
  ball(of: Id): Body | undefined;
  /** The swarms and the clouds that lie round the middle of a thing, in the order of their names. */
  matter(of: Id): readonly (Swarm | Cloud)[];
  /** The lights round the middle of a thing that somebody has found one by one. */
  catalogue(of: Id): Catalogue | undefined;
  /** The maps on the ground of a thing, in the order of their names. What covers a piece of ground is one as well. */
  maps(of: Id): readonly MapInBlock[];
  /** The piece of ground that lies round a thing, as it is seen from close by. */
  ground(of: Id): Ground | undefined;
  /** The ground of the globe that a thing is, wherever no recipe tells of any, and the climate that it had. */
  typical(of: Id): TypicalGround | undefined;
  climate(of: Id): Climate | undefined;
  /** Which kinds of ground lay where on that globe, as far as maps tell. */
  known(of: Id): KnownGround | undefined;
  /** What a thing came from. */
  origins(of: Id): readonly Origin[] | undefined;
  /** How the orbit of a thing is drawn, where a recipe says so. */
  orbit(of: Id): OrbitLine | undefined;
  /** Every material by its name, and every specimen, each in order. */
  readonly materials: readonly string[];
  readonly specimens: readonly Id[];
  material(name: string): Material;
  specimen(id: Id): Specimen;
}

/** A map, with what carries anything in each of its layers. */
export interface MapInBlock extends MapOnGlobe {
  /** Those that any view shows. The others have no tiles. */
  readonly layers: readonly LayerInBlock[];
  /** Those that are never shown, and say what the ground is made of. */
  readonly told?: readonly MapLayer[];
}

export interface LayerInBlock extends MapLayer {
  /** Plates by their names, and `none` where something lies on no plate, in the order in which its keys name them first. */
  readonly carriers: readonly Carrier[];
  readonly keys: readonly KeyInBlock[];
}

/** A key of a layer. Where the shapes of a layer run into one another, it tells the lines at which all of them end. */
export interface KeyInBlock extends MapKey {
  readonly borders?: readonly Outline[];
}

/** The look of the line, and when it is there. */
export type OrbitLine = Pick<Track, 'look'> & Pick<Lines, 'life' | 'fastLook'>;

/** The block of each world. The cook and its proof ask for the same one, and what is known of a city hangs on it. */
const BLOCKS = new WeakMap<World, Block>();

export function blockOf(world: World): Block {
  const block = BLOCKS.get(world) ?? laidOut(world);
  BLOCKS.set(world, block);
  return block;
}

function laidOut(world: World): Block {
  const { release, things, happenings, parts, descents } = world;
  const { clocks: _, ...ownWords } = release;
  const byId = new Map(things.toSorted(byTheirIds).map((thing) => [thing.id, thing]));
  const children = Map.groupBy(byId.values(), ({ parent }) => parent);
  const balls = new Map(parts.flatMap((part) => (part.kind === 'body' ? [[part.of, part]] : [])));
  const catalogues = new Map(parts.flatMap((part) => (part.kind === 'catalogue' ? [[part.of, part]] : [])));
  const grounds = new Map(parts.flatMap((part) => (part.kind === 'ground' ? [[part.of, part]] : [])));
  // Explicit local surfaces have the last word over broad material maps, including hidden ones.
  const physical = (map: MapOnGlobe) => Number(map.layers.some((layer) => layer.surface));
  const maps = batched(
    parts
      .filter((part) => part.kind === 'map on a globe')
      .toSorted((a, b) => inOrder(a.of, b.of) || physical(a) - physical(b) || inOrder(a.name, b.name)),
  ).map((map): MapInBlock => {
    const [told, layers] = [
      map.layers.filter(isNeverShown),
      map.layers.filter((layer) => !isNeverShown(layer)),
    ];
    return { ...map, layers: layers.map(withCarriers), ...(told.length > 0 && { told }) };
  });
  const mapsOf = Map.groupBy(maps, ({ of }) => of);
  const matter = parts
    .filter((part) => part.kind === 'swarm' || part.kind === 'cloud')
    .toSorted((a, b) => inOrder(a.name, b.name));
  const matterOf = Map.groupBy(matter, ({ of }) => of);
  const typical = new Map(
    world.typicalGrounds.map((ground) => [ground.of, withSurfaces(ground, mapsOf.get(ground.of) ?? [])]),
  );
  const climates = new Map(world.climates.map((climate) => [climate.of, climate]));
  const known = new Map(world.knownGrounds.map((ground) => [ground.of, ground]));
  const covers = new Map<Id, readonly MapInBlock[]>();
  const from = new Map(descents.map(({ of, from }) => [of, from]));
  const orbits = new Map(
    parts.flatMap((part) => {
      if (part.kind !== 'lines') return [];
      const { life, fastLook, lines } = part;
      const rest = { ...(life && { life }), ...(fastLook !== undefined && { fastLook }) };
      return lines.flatMap((line) => ('track' in line ? [[line.track, { look: line.look, ...rest }]] : []));
    }),
  );
  const materials = new Map(world.materials.map((material) => [material.name, material]));
  const specimens = new Map(world.specimens.map((specimen) => [specimen.id, specimen]));
  const [root] = children.get(undefined) ?? [];
  if (!root) throw new Error('A world that has been read has a root.');
  const block: Block = {
    release: ownWords,
    root: root.id,
    things: [...byId.keys()],
    happenings: happenings.toSorted(byTheirIds),
    thing: (id) => describedIn(byId, id),
    children: (of) => (children.get(of) ?? []).map(({ id }) => id),
    ball: (of) => balls.get(of),
    matter: (of) => matterOf.get(of) ?? [],
    catalogue: (of) => catalogues.get(of),
    maps(of) {
      const [ground, known] = [grounds.get(of), covers.get(of)];
      if (!ground || known) return known ?? mapsOf.get(of) ?? [];
      const all = [...(mapsOf.get(of) ?? []), coverOf(block, ground)];
      const inTheirOrder = all.toSorted((a, b) => inOrder(a.name, b.name));
      covers.set(of, inTheirOrder);
      return inTheirOrder;
    },
    ground: (of) => grounds.get(of),
    typical: (of) => typical.get(of),
    climate: (of) => climates.get(of),
    known: (of) => known.get(of),
    origins: (of) => from.get(of),
    orbit: (of) => orbits.get(of),
    materials: [...materials.keys()].sort(inOrder),
    specimens: [...specimens.keys()].sort(inOrder),
    material: (name) => describedIn(materials, name),
    specimen: (id) => describedIn(specimens, id),
  };
  return block;
}

function isNeverShown({ shown }: MapLayer): boolean {
  return shown === 'never';
}

/** The map of what covers each piece of ground. It takes long to make for a city, and is asked for again and again. */
const COVERS = new WeakMap<Ground, { readonly lie: string; readonly map: MapInBlock }>();

/** What covers a piece of ground, as a map on the globe under it. */
function coverOf(block: Block, ground: Ground): MapInBlock {
  const { place, life } = block.thing(ground.of);
  const { phases } = ballUnder(block, ground.of) ?? { phases: [] };
  if (!place || !('ground' in place) || !hasGround(phases)) {
    throw new Error(`"${ground.of}" has a ground and lies on none. The check of the recipes refuses that.`);
  }
  const { start } = ground.life ?? life;
  const lie = {
    middle: place.ground,
    plate: place.plate,
    radius: largestGround(phases),
    start: start.date,
  };
  const [known, word] = [COVERS.get(ground), JSON.stringify(lie)];
  if (known?.lie === word) return known.map;
  const cover: CoverMap = mapOfGround(ground, lie);
  const map = { ...cover, layers: cover.layers.map(withCarriers) };
  COVERS.set(ground, { lie: word, map });
  return map;
}

/** The ball that a thing is, or the one that it lies on: that of the nearest thing over it in the tree that has one. */
export function ballUnder(block: Block, of: Id): Body | undefined {
  const { parent } = block.thing(of);
  return block.ball(of) ?? (parent === undefined ? undefined : ballUnder(block, parent));
}

function describedIn<Recipe>(recipes: ReadonlyMap<string, Recipe>, name: string): Recipe {
  const recipe = recipes.get(name);
  if (recipe) return recipe;
  throw new Error(`No recipe describes "${name}". Read the world with readWorld, which finds that.`);
}

function withCarriers(layer: MapLayer): LayerInBlock {
  const all = new Set<Carrier>();
  for (const { shapes } of layer.keys) for (const { plate = NO_PLATE } of shapes) all.add(plate);
  return { ...layer, carriers: [...all] };
}

function byTheirIds(a: { readonly id: Id }, b: { readonly id: Id }): number {
  return inOrder(a.id, b.id);
}

/** One order for everybody. The order of the letters in some language would differ from machine to machine. */
export function inOrder(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
