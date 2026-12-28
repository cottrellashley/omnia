import type { Origin } from '../contract/descent.ts';
import type { Happening } from '../contract/happenings.ts';
import type { Material } from '../contract/materials.ts';
import type { Id } from '../contract/names.ts';
import type { Body, Lines, MapLayer, MapOnGlobe, Track } from '../contract/parts.ts';
import { type Carrier, NO_PLATE } from '../contract/places.ts';
import type { Release } from '../contract/release.ts';
import type { Specimen } from '../contract/specimens.ts';
import type { Thing } from '../contract/things.ts';
import type { World } from '../contract/world.ts';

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
  /** The maps on the ground of a thing, in the order of their names. */
  maps(of: Id): readonly MapInBlock[];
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
  readonly layers: readonly LayerInBlock[];
}

export interface LayerInBlock extends MapLayer {
  /** Plates by their names, and `none` where something lies on no plate, in the order in which its keys name them first. */
  readonly carriers: readonly Carrier[];
}

/** The look of the line, and when it is there. */
export type OrbitLine = Pick<Track, 'look'> & Pick<Lines, 'life' | 'fastLook'>;

export function blockOf(world: World): Block {
  const { release, things, happenings, parts, descents } = world;
  const { clocks: _, ...ownWords } = release;
  const byId = new Map(things.toSorted(byTheirIds).map((thing) => [thing.id, thing]));
  const children = Map.groupBy(byId.values(), ({ parent }) => parent);
  const balls = new Map(parts.flatMap((part) => (part.kind === 'body' ? [[part.of, part]] : [])));
  const maps = parts
    .filter((part) => part.kind === 'map on a globe')
    .toSorted((a, b) => inOrder(a.name, b.name))
    .map((map): MapInBlock => ({ ...map, layers: map.layers.map(withCarriers) }));
  const mapsOf = Map.groupBy(maps, ({ of }) => of);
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
  return {
    release: ownWords,
    root: root.id,
    things: [...byId.keys()],
    happenings: happenings.toSorted(byTheirIds),
    thing: (id) => describedIn(byId, id),
    children: (of) => (children.get(of) ?? []).map(({ id }) => id),
    ball: (of) => balls.get(of),
    maps: (of) => mapsOf.get(of) ?? [],
    origins: (of) => from.get(of),
    orbit: (of) => orbits.get(of),
    materials: [...materials.keys()].sort(inOrder),
    specimens: [...specimens.keys()].sort(inOrder),
    material: (name) => describedIn(materials, name),
    specimen: (id) => describedIn(specimens, id),
  };
}

function describedIn<Recipe>(recipes: ReadonlyMap<string, Recipe>, name: string): Recipe {
  const recipe = recipes.get(name);
  if (recipe) return recipe;
  throw new Error(`No recipe describes "${name}". Read the world with readWorld, which finds that.`);
}

function withCarriers(layer: MapLayer): LayerInBlock {
  const all = layer.keys.flatMap(({ shapes }) => shapes.map(({ plate = NO_PLATE }) => plate));
  return { ...layer, carriers: [...new Set(all)] };
}

function byTheirIds(a: { readonly id: Id }, b: { readonly id: Id }): number {
  return inOrder(a.id, b.id);
}

/** One order for everybody. The order of the letters in some language would differ from machine to machine. */
export function inOrder(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
