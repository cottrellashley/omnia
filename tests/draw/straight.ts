import type { World } from '../../contract/world.ts';

/**
 * The same world for an eye that still looks straight down in a picture so many metres wide, with north up over every
 * ground. So a pixel of the picture is a place on the ground. `tilt` says in which narrower ones it leans back.
 */
export function seenFromAbove(
  world: World,
  width: number,
  tilt = { from: width / 10, to: width / 20 },
): World {
  const parts = world.parts.map((part) => {
    if (part.kind === 'body') return { ...part, tilt };
    return part.kind === 'ground' ? { ...part, heading: 0 } : part;
  });
  return { ...world, parts };
}
