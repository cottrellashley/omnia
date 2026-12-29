import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import { roundOf } from '../../engine/brain/round.ts';
import { inShares } from '../../engine/brain/shares.ts';
import { standOf } from '../../engine/brain/stand.ts';
import { waysThrough } from '../../engine/brain/ways.ts';
import type { Known } from '../../engine/plan/known.ts';
import type {
  Globe,
  Lamp,
  LayerSeen,
  OrbitSeen,
  Plan,
  PointSeen,
  Shadow,
  Spot,
  ThingSeen,
} from '../../engine/plan/plan.ts';
import type { RingsSeen } from '../../engine/plan/rings.ts';

/** Where everything lies that a view could show, by the id of each thing. A plan leaves out what lies beside the picture. */
export type Spots = ReadonlyMap<Id, Spot>;

export function spotsIn(known: Known, view: View): Spots {
  const stand = standOf(known, view);
  if (!stand) return new Map();
  const { things, lights } = roundOf(known, waysThrough(known, view, stand), view);
  return new Map([...lights, ...things].map(({ outside, at }) => [outside.id, inShares(at, stand.width)]));
}

/**
 * The picture of one plan with everything in the places of another. How each thing is drawn is left as the first plan has
 * it. So the picture of this and that of the other differ by what changes in how things are drawn, and by nothing that
 * only moves. The spots are those of the other plan, for whatever that leaves out.
 */
export function inPlacesOf(plan: Plan, other: Plan, spots: Spots): Plan {
  const nearer = plan.width / other.width;
  const { eye, width } = other;
  return {
    ...plan,
    width,
    ...(eye && { eye }),
    things: plan.things.map((one) => placed(one, other.things, nearer, spots)),
    orbits: plan.orbits.map((one) => alongside(one, other.orbits, nearer, spots)),
    lamps: plan.lamps.map((one) => {
      const { at, radius } =
        other.lamps.find(({ thing }) => thing === one.thing) ?? scaled<Lamp>(one, nearer);
      return { ...one, at, radius };
    }),
    shadows: plan.shadows.map((one) => {
      const same = other.shadows.find(({ on, of, lamp }) => {
        return on === one.on && of === one.of && lamp === one.lamp;
      });
      const { at, radius } = same ?? scaled<Shadow>(one, nearer);
      return { ...one, at, radius };
    }),
    ...(plan.rings && {
      rings: plan.rings.map((one) => {
        const { at, radius, up } =
          other.rings?.find(({ of }) => of === one.of) ?? scaled<RingsSeen>(one, nearer);
        return { ...one, at, radius, up };
      }),
    }),
    globes: plan.globes.map((one) => {
      const same = other.globes.find(({ of }) => of === one.of);
      if (!same) return scaled(one, nearer);
      const { at, radius, axes, picture } = same;
      const layers = one.layers.map((layer) => turned(layer, same.layers));
      const below = one.picture && { picture: turned(one.picture, picture ? [picture] : []) };
      return { ...one, at, radius, axes, ...below, layers } satisfies Globe;
    }),
    points: plan.points.map((one) => {
      const same = other.points.find(({ of }) => of === one.of);
      if (same) return { ...one, at: same.at, radius: same.radius };
      const there = scaled<PointSeen>(one, nearer);
      return { ...there, at: spots.get(one.of) ?? there.at };
    }),
  };
}

/** A picture without what lies behind it all, such as the stars of a galaxy and its gas. Those have proofs of their own. */
export function withoutStars(plan: Plan): Plan {
  return { ...plan, strewn: [] };
}

/** The part of a plan that another one has as well, or the part that this one has alone. */
export function partOf(plan: Plan, other: Plan, which: 'in both' | 'here alone'): Plan {
  const part = <One>(all: readonly One[], others: readonly One[], name: (one: One) => string) => {
    const names = new Set(others.map(name));
    return all.filter((one) => names.has(name(one)) === (which === 'in both'));
  };
  return {
    ...plan,
    things: part(plan.things, other.things, ({ thing }) => thing),
    orbits: part(plan.orbits, other.orbits, ({ of }) => of),
    lamps: part(plan.lamps, other.lamps, ({ thing }) => thing),
    shadows: part(plan.shadows, other.shadows, ({ of, on, lamp }) => `${of} ${on} ${lamp}`),
    ...(plan.rings && { rings: part(plan.rings, other.rings ?? [], ({ of }) => of) }),
    globes: part(plan.globes, other.globes, ({ of }) => of),
    points: part(plan.points, other.points, ({ of }) => of),
  };
}

/** A plan with all that is there in another one as well. */
export function together(plan: Plan, more: Plan): Plan {
  const rings = [...(plan.rings ?? []), ...(more.rings ?? [])];
  return {
    ...plan,
    things: [...plan.things, ...more.things],
    orbits: [...plan.orbits, ...more.orbits],
    lamps: [...plan.lamps, ...more.lamps],
    shadows: [...plan.shadows, ...more.shadows],
    ...(rings.length > 0 && { rings }),
    globes: [...plan.globes, ...more.globes],
    points: [...plan.points, ...more.points],
  };
}

function placed(one: ThingSeen, others: readonly ThingSeen[], nearer: number, spots: Spots): ThingSeen {
  const same = others.find(({ thing }) => thing === one.thing);
  if (!same) {
    const there = scaled(one, nearer);
    return { ...there, at: spots.get(one.thing) ?? there.at };
  }
  const { at, radius, ball } = same;
  if (!one.ball || !ball) return { ...one, at, radius };
  const layers = one.ball.layers.map((layer) => turned(layer, ball.layers));
  return { ...one, at, radius, ball: { ...one.ball, axes: ball.axes, layers } };
}

function alongside(one: OrbitSeen, others: readonly OrbitSeen[], nearer: number, spots: Spots): OrbitSeen {
  const same = others.find(({ of }) => of === one.of);
  if (same) return { ...one, at: same.at, out: same.out, along: same.along };
  const { at, out, along } = one;
  const spot = spots.get(one.of) ?? longer(at, nearer);
  return { ...one, at: spot, out: longer(out, nearer), along: longer(along, nearer) };
}

/** Something that the other plan does not show: how large it would be, and where, if the zoom went straight to the middle. */
function scaled<One extends Pick<ThingSeen, 'at' | 'radius'>>(one: One, nearer: number): One {
  return { ...one, at: longer(one.at, nearer), radius: one.radius * nearer };
}

function longer([right, up, toward]: Spot, times: number): Spot {
  return [right * times, up * times, toward * times];
}

/** A layer with the axes that the other plan has for it. */
function turned<Layer extends LayerSeen>(one: Layer, others: readonly LayerSeen[]): Layer {
  const same = others.find(({ map, layer, plate }) => {
    return map === one.map && layer === one.layer && plate === one.plate;
  });
  return same ? { ...one, axes: same.axes } : one;
}
