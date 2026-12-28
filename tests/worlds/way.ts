import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { World } from '../../contract/world.ts';
import { largestSize } from '../oracles/growth.ts';

/**
 * The outside of each thing on the way to another, from the root of the tree on. It is empty where there is no such thing.
 * Nothing is cooked for it, so it does not say how fine the tiles of a map are, or what carries anything in a layer.
 */
export function wayTo(world: World, id: Id): Outside[] {
  const thing = world.things.find((thing) => thing.id === id);
  if (!thing) return [];
  const parts = world.parts.filter(({ of }) => of === id);
  const body = parts.find((part) => part.kind === 'body');
  const { reach: growth, ...own } = thing;
  const outside: Outside = {
    ...own,
    ...(growth && { reach: largestSize(world, id), growth }),
    ...(body && { body }),
    maps: parts.flatMap((part) => {
      if (part.kind !== 'map on a globe') return [];
      const { picture: _, ...map } = part;
      return { ...map, finest: 0, layers: part.layers.map((layer) => ({ ...layer, carriers: [] })) };
    }),
  };
  return [...(thing.parent === undefined ? [] : wayTo(world, thing.parent)), outside];
}
