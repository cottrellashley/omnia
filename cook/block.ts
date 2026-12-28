import type { Cloud } from '../contract/clouds.ts';
import type { Origin } from '../contract/descent.ts';
import type { Ground } from '../contract/ground.ts';
import type { Happening } from '../contract/happenings.ts';
import type { Id } from '../contract/names.ts';
import type { Body, Lines, MapLayer, MapOnGlobe, Track } from '../contract/parts.ts';
import { type Carrier, NO_PLATE } from '../contract/places.ts';
import type { Release } from '../contract/release.ts';
import type { Swarm } from '../contract/swarms.ts';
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
  /** The swarms and the clouds of a thing, each in the order of their names. */
  swarms(of: Id): readonly Swarm[];
  clouds(of: Id): readonly Cloud[];
  /** The piece of ground that lies round a thing, as it is seen from close by. */
  ground(of: Id): Ground | undefined;
  /** What a thing came from. */
  origins(of: Id): readonly Origin[] | undefined;
  /** How the orbit of a thing is drawn, where a recipe says so. */
  orbit(of: Id): OrbitLine | undefined;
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

export function blockOf({ release, things, happenings, parts, descents }: World): Block {
  const { clocks: _, ...ownWords } = release;
  const byId = new Map(things.toSorted(byTheirIds).map((thing) => [thing.id, thing]));
  const children = Map.groupBy(byId.values(), ({ parent }) => parent);
  const balls = new Map(parts.flatMap((part) => (part.kind === 'body' ? [[part.of, part]] : [])));
  const grounds = new Map(parts.flatMap((part) => (part.kind === 'ground' ? [[part.of, part]] : [])));
  const maps = parts
    .filter((part) => part.kind === 'map on a globe')
    .toSorted(byTheirNames)
    .map((map): MapInBlock => ({ ...map, layers: map.layers.map(withCarriers) }));
  const mapsOf = Map.groupBy(maps, ({ of }) => of);
  const swarmsOf = Map.groupBy(
    parts.filter((part) => part.kind === 'swarm').toSorted(byTheirNames),
    ({ of }) => of,
  );
  const cloudsOf = Map.groupBy(
    parts.filter((part) => part.kind === 'cloud').toSorted(byTheirNames),
    ({ of }) => of,
  );
  const from = new Map(descents.map(({ of, from }) => [of, from]));
  const orbits = new Map(
    parts.flatMap((part) => {
      if (part.kind !== 'lines') return [];
      const { life, fastLook, lines } = part;
      const rest = { ...(life && { life }), ...(fastLook !== undefined && { fastLook }) };
      return lines.flatMap((line) => ('track' in line ? [[line.track, { look: line.look, ...rest }]] : []));
    }),
  );
  const [root] = children.get(undefined) ?? [];
  if (!root) throw new Error('A world that has been read has a root.');
  return {
    release: ownWords,
    root: root.id,
    things: [...byId.keys()],
    happenings: happenings.toSorted(byTheirIds),
    thing(id) {
      const thing = byId.get(id);
      if (thing) return thing;
      throw new Error(`No recipe describes "${id}". Read the world with readWorld, which finds that.`);
    },
    children: (of) => (children.get(of) ?? []).map(({ id }) => id),
    ball: (of) => balls.get(of),
    maps: (of) => mapsOf.get(of) ?? [],
    swarms: (of) => swarmsOf.get(of) ?? [],
    clouds: (of) => cloudsOf.get(of) ?? [],
    ground: (of) => grounds.get(of),
    origins: (of) => from.get(of),
    orbit: (of) => orbits.get(of),
  };
}

/** The ball that a thing is, or the one that it lies on: that of the nearest thing over it in the tree that has one. */
export function ballUnder(block: Block, of: Id): Body | undefined {
  const { parent } = block.thing(of);
  return block.ball(of) ?? (parent === undefined ? undefined : ballUnder(block, parent));
}

function withCarriers(layer: MapLayer): LayerInBlock {
  const all = layer.keys.flatMap(({ shapes }) => shapes.map(({ plate = NO_PLATE }) => plate));
  return { ...layer, carriers: [...new Set(all)] };
}

function byTheirIds(a: { readonly id: Id }, b: { readonly id: Id }): number {
  return inOrder(a.id, b.id);
}

function byTheirNames(a: { readonly name: string }, b: { readonly name: string }): number {
  return inOrder(a.name, b.name);
}

/** One order for everybody. The order of the letters in some language would differ from machine to machine. */
export function inOrder(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
