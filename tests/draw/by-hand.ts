import type { Ball, Lamp, OrbitSeen, Plan, Spot, ThingSeen } from '../../engine/plan/plan.ts';

/* Plans that a test writes by hand, so that it knows what each pixel of the picture has to show. */

/** The side of the picture in pixels, and in how many the light under the lines is worked. */
export const SIDE = 480;

export function planByHand(shows: Partial<Plan>, below = SIDE): Plan {
  return {
    release: 'by hand',
    window: { across: SIDE, down: SIDE, quality: { across: below, down: below, pictures: 60 }, beat: 0 },
    date: { day: 0, nanoseconds: 0 },
    pace: 0,
    width: 1,
    chosen: { thing: 'block:hand/first', state: 'there' },
    crossings: [],
    things: [],
    orbits: [],
    lamps: [],
    shadows: [],
    globes: [],
    strewn: [],
    points: [],
    exposure: 0,
    lands: [],
    stays: [],
    restsOn: { directory: [], pages: [] },
    needs: [],
    ...shows,
  };
}

/** A body of plain ground. */
export function ballAt(name: string, at: Spot, radius: number, more: Partial<ThingSeen> = {}): ThingSeen {
  const ball: Ball = {
    look: 'bare rock',
    material: 'rock',
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    areLooksHeld: true,
    layers: [],
  };
  const thing = `block:hand/${name}`;
  return { thing, drawn: 'ball', at, radius, strength: 1, sign: 0, rank: 1, ball, marks: [], ...more };
}

/** The same body with something else on it or of it. */
export function ballWith(seen: ThingSeen, changes: Partial<Ball>): ThingSeen {
  return seen.ball ? { ...seen, ball: { ...seen.ball, ...changes } } : seen;
}

/** A body that is no more than its mark. */
export function markAt(name: string, at: Spot, more: Partial<ThingSeen> = {}): ThingSeen {
  const thing = `block:hand/${name}`;
  return { thing, drawn: 'mark', at, radius: 0, strength: 1, sign: 1, rank: 1, marks: [], ...more };
}

export function lampAt(name: string, at: Spot, radius: number, more: Partial<Lamp> = {}): Lamp {
  return { thing: `block:hand/${name}`, at, radius, watts: 1, kelvin: 6000, shows: 1, glares: 1, ...more };
}

export function orbitOf(name: string, at: Spot, [out, along]: readonly [Spot, Spot]): OrbitSeen {
  return { of: `block:hand/${name}`, look: 'orbit', at, out, along, strength: 1 };
}

/** Where a thing was on its circle, so long ago as this share of its whole turn. */
export function onOrbit({ at, out, along }: OrbitSeen, ago: number): Spot {
  const [cos, sin] = [Math.cos(-2 * Math.PI * ago), Math.sin(-2 * Math.PI * ago)];
  return [0, 1, 2].map((way) => {
    return (at[way] ?? 0) + (cos - 1) * (out[way] ?? 0) + sin * (along[way] ?? 0);
  }) as [number, number, number];
}
