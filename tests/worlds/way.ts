import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { World } from '../../contract/world.ts';

/** The outside of each thing on the way to another, from the root of the tree on. It is empty where there is no such thing. */
export function wayTo(world: World, id: Id): Outside[] {
  const thing = world.things.find((thing) => thing.id === id);
  if (!thing) return [];
  const parts = world.parts.filter(({ of }) => of === id);
  const outside: Outside = {
    ...thing,
    phases: parts.flatMap((part) => (part.kind === 'body' ? part.phases : [])),
    maps: parts.flatMap((part) => (part.kind === 'map on a globe' ? part : [])),
  };
  return [...(thing.parent === undefined ? [] : wayTo(world, thing.parent)), outside];
}
