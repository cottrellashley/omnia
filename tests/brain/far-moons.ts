import type { Id } from '../../contract/names.ts';
import type { Swarm } from '../../contract/swarms.ts';
import type { Thing } from '../../contract/things.ts';
import type { World } from '../../contract/world.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* A small world that has far planets with moons, for flights through all of it. */

/**
 * The first tiny world with two planets as far out as Jupiter and Saturn, and a moon round each. From the one moon to the
 * other it is 1.65 billion km at the most of times: the distance of the paper on the scene graph of OpenSpace. Rings of
 * ice go round both planets.
 */
export function farMoons(): World {
  const world = tinyWorld('one');
  const [giant, moon] = ['giant', 'moon'].map((name) => {
    return world.things.find(({ id }) => id === `block:one/${name}`);
  }) as [Thing, Thing];
  const placed = (thing: Thing, id: Id, parent: Id, radius: number, days: number): Thing => {
    if (!thing.place || !('orbit' in thing.place)) throw new Error(`"${thing.id}" goes round something.`);
    // The moon of this world draws away from its planet by date. These keep where they are.
    const { keys: _, ...lies } = { keys: [], ...thing.place.orbit };
    const orbit = { ...lies, radius, period: { days, nanoseconds: 0 } };
    return { ...thing, id, parent, place: { orbit } };
  };
  const { parent = '' } = giant;
  const more = [
    placed(giant, 'block:one/ringed', parent, 1.4335e12, 10_759),
    placed(moon, 'block:one/ringed-moon', 'block:one/ringed', 1.222e9, 16),
    placed(moon, 'block:one/giant-moon', giant.id, 6.71e8, 4),
  ];
  const balls = more.map(({ id }) => {
    const like = id === 'block:one/ringed' ? giant.id : moon.id;
    const part = world.parts.find(({ kind, of }) => kind === 'body' && of === like) as World['parts'][number];
    return { ...part, of: id };
  });
  const rings = [giant.id, 'block:one/ringed'].map((of) => ringsRound(world, of, giant.id));
  return { ...world, things: [...world.things, ...more], parts: [...world.parts, ...balls, ...rings] };
}

/** Rings round something that is as large as a ball of a world. They reach from two radii of that out to four. */
function ringsRound({ parts }: World, of: Id, like: Id): Swarm {
  const swarm = parts.find((part) => part.kind === 'swarm') as Swarm;
  const body = parts.find((part) => part.kind === 'body' && part.of === like);
  const radius = Math.max(...((body?.kind === 'body' && body.phases) || []).map(({ radius }) => radius));
  const { life: _, there: __, rounds: ___, ...plain } = swarm;
  return {
    ...plain,
    name: 'rings',
    of,
    look: 'ice rings',
    material: 'ice',
    count: 200_000,
    greatest: 20_000,
    each: { radius: { least: 0.0005 * radius, most: 0.005 * radius } },
    spread: { disc: { radius: 4 * radius, hole: 2 * radius, thick: 0.001 * radius } },
  };
}
