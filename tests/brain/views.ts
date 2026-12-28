import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import type { Thing } from '../../contract/things.ts';
import { addSpan, compareDates, type ExactDate, spanBetween, spanOf } from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import type { Away, Kept, View, Window } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { comeTo } from '../oracles/ground.ts';
import { furthestByShare, reachOf } from '../oracles/growth.ts';
import { inFull, type Picture } from '../oracles/picture.ts';
import { middleOf, starAxes } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { dot, subtract } from '../oracles/vectors.ts';
import { randomWholes } from '../random.ts';

/** Every instant at which anything in a world starts, ends or changes, each once and in order. */
export function instantsOf({ things, happenings, parts, release }: World): ExactDate[] {
  const ends = ({ start, end }: Life) => [start.date, ...(end ? [end.date] : [])];
  const dates = [
    release.present,
    ...things.flatMap(({ life, reach }) => [...ends(life), ...changesOfSize(reach)]),
    ...happenings.flatMap(({ life }) => ends(life)),
    ...parts.flatMap((part) => [...(part.life ? ends(part.life) : []), ...changesOf(part)]),
  ];
  return dates
    .toSorted(compareDates)
    .filter((date, at, all) => at === 0 || compareDates(all[at - 1] as ExactDate, date) < 0);
}

function changesOfSize(reach: Thing['reach']): ExactDate[] {
  return (reach?.sizes ?? []).flatMap(({ date }) => (date ? [date.date] : []));
}

function changesOf(part: World['parts'][number]): ExactDate[] {
  if (part.kind === 'body') return changesOfBall(part).flat();
  if (part.kind !== 'map on a globe') return [];
  return [
    ...part.plates.flatMap(({ turns }) => turns.map(({ date }) => date.date)),
    ...part.layers.flatMap(({ keys }) => keys.flatMap(({ date }) => (date ? [date.date] : []))),
  ];
}

/** The first instant and the last one of every change that a ball goes through. */
function changesOfBall({ phases }: Extract<World['parts'][number], { kind: 'body' }>) {
  return phases.flatMap((phase): (readonly [ExactDate, ExactDate])[] => {
    const [start, end] = [phase.date?.date, comeTo(phase)];
    return start && end ? [[start, end]] : [];
  });
}

/** An instant, and the last one before it and the first after it. */
export function roundTick(date: ExactDate): ExactDate[] {
  return [-1n, 0n, 1n].map((by) => addSpan(date, spanOf(by)));
}

/** The side of the stars from which an eye looks at a chosen thing, where one thing stands right before another. */
export function sideWith(world: World, chosen: Id, before: Id, behind: Id, date: ExactDate): Pair {
  const way = subtract(middleOf(world, before, date), middleOf(world, behind, date));
  const [x = 0, y = 0, z = 0] = starAxes(world, chosen).map((axis) => toNumber(dot(axis, way)));
  return [Math.atan2(y, x), Math.atan2(z, Math.hypot(x, y))].map((angle) => (angle * 180) / Math.PI) as [
    number,
    number,
  ];
}

/** A window that a laptop could have. */
export const WINDOW: Window = {
  across: 1280,
  down: 720,
  quality: { across: 1280, down: 720, pictures: 60 },
  beat: 0,
};

/** The same view right after a click in a flat picture. So it has no depth, however wide it is. */
export function flattened({ away, ...view }: View): View {
  const { by = [0, 0, 0], turned = 0 } = away ?? {};
  return { ...view, away: { since: view.width, by, turned, perspective: 0 } };
}

/** How wide and how deep a picture is. */
type Extent = Pick<Picture, 'width' | 'perspective'>;

/**
 * How many widths a picture still has to go to what a click has chosen, aside and along the line of sight. All that is seen
 * is counted from there. So it is known to as many digits less.
 */
export function wayToGo({ away, width: wide }: View, { width, perspective }: Extent): number {
  if (!away) return 0;
  const deep = perspective > 0 ? Math.abs(wide - width) / perspective : 0;
  return (Math.hypot(...away.by) * away.since + deep) / width;
}

/** The extent of the picture that a plan draws. */
export function extentOf({ width, eye }: Plan): Extent {
  return { width, perspective: eye?.perspective ?? 0 };
}

export interface Chances {
  whole(from: number, to: number): number;
  /** Any number from 0 up to 1. */
  share(): number;
  isSo(oneIn?: number): boolean;
  oneOf<Choice>(choices: readonly Choice[]): Choice;
  between(low: number, high: number): number;
}

export function chances(seed: bigint): Chances {
  const whole = randomWholes(seed);
  const share = () => whole(0, 2 ** 53) / 2 ** 53;
  return {
    whole,
    share,
    isSo: (oneIn = 2) => whole(0, oneIn) === 0,
    oneOf: (choices) => choices[whole(0, choices.length)] as (typeof choices)[number],
    between: (low, high) => low + (high - low) * share(),
  };
}

/** Draws random parts of views of one world: any thing, any date, any width and any side, and often the edges of each. */
export interface Lots extends Chances {
  thing(): Id;
  /** A date of the block, often close to where something changes. */
  date(chosen?: Id): ExactDate;
  /** A width of the ruler, more often where something happens to the thing on the way in. */
  width(chosen: Id): number;
  /** The width of a click of which something may still count at some width. */
  since(width: number): number;
  side(): Pair;
  view(): View;
  viewOf(chosen: Id): View;
  /** A view of a ground that is mapped, so close that its tiles are drawn. */
  viewOfGround(): View;
  /** A view of something that others lie in, as wide as shows one of them. */
  viewInto(): View;
}

export function lotsOf(world: World, seed: bigint): Lots {
  const lot = chances(seed);
  const { whole, isSo, oneOf, between } = lot;
  const { release, things } = world;
  const instants = instantsOf(world);
  const [first, last] = [instants[0], release.present] as [ExactDate, ExactDate];
  const changes = world.parts.flatMap((part) => (part.kind === 'body' ? changesOfBall(part) : []));
  const amid = (from: ExactDate, to: ExactDate): ExactDate => {
    const { days } = spanBetween(from, to);
    return addSpan(from, { days: whole(0, days + 1), nanoseconds: whole(0, 86_400_000_000_000) });
  };

  function date(chosen?: Id): ExactDate {
    return inBlock(anyDate(chosen));
  }

  function inBlock(date: ExactDate): ExactDate {
    if (compareDates(date, release.start) < 0) return release.start;
    return compareDates(date, last) > 0 ? last : date;
  }

  function anyDate(chosen?: Id): ExactDate {
    const of = things.find(({ id }) => id === chosen);
    switch (whole(0, 6)) {
      case 0:
        return oneOf(roundTick(oneOf(instants)));
      case 1:
        return amid(first, last);
      case 2:
        // Often as near to the present as its first years, and sometimes as far as its first billions.
        return addSpan(last, {
          days: -Math.floor(10 ** between(0, 12.6)),
          nanoseconds: whole(0, 86_400_000_000_000),
        });
      case 3:
        return of ? amid(of.life.start.date, of.life.end?.date ?? last) : last;
      case 4: {
        const [start, end] = changes.length > 0 ? oneOf(changes) : [first, last];
        return amid(start, end);
      }
      default:
        return of ? oneOf(roundTick(of.life.end && isSo() ? of.life.end.date : of.life.start.date)) : last;
    }
  }

  function width(chosen: Id): number {
    const { smallest, largest } = release.ruler;
    const near = isSo(3) ? turningPointsOf(world, chosen) : [];
    const sizes = Object.values(sizesOf(world, chosen)).flat();
    const any = Math.exp(between(Math.log(smallest), Math.log(largest)));
    if (near.length > 0) return onRuler(oneOf(near) * oneOf([1, 1 - 2 ** -53, 1 + 2 ** -52]));
    return isSo(3) || sizes.length === 0 ? any : onRuler(oneOf(sizes) * 10 ** between(-3, 4));
  }

  function onRuler(width: number): number {
    const { smallest, largest } = release.ruler;
    return Math.min(largest, Math.max(smallest, width));
  }

  function side(): Pair {
    const longitude = isSo(8) ? oneOf([-180, -90, 0, 90]) : between(-180, 180);
    return [longitude, isSo(8) ? oneOf([-90, 0, 90]) : (Math.asin(between(-1, 1)) * 180) / Math.PI];
  }

  /** How high a place lies, for some: in a valley, on a hill or on the highest of mountains. It has a row of its own. */
  const highs = chances(seed + 100_003n);
  const high = (): Pick<View['angles'], 'height'> => {
    return highs.isSo(3) ? { height: highs.between(-1, 1) * 10 ** highs.between(0, 4) } : {};
  };

  function since(width: number): number {
    return onRuler(width * 2 ** between(-5, 5));
  }

  /** What was chosen before that click. It is often something close by that holds others in turn. */
  function kept(chosen: Id, width: number): Kept {
    const near = things.find(({ id }) => id === chosen)?.parent;
    const others = things.filter(({ id, parent }) => {
      const holds = things.some((child) => child.parent === id);
      return holds && id !== chosen && (parent === near || parent === chosen || id === near);
    });
    return { thing: oneOf(isSo(3) || others.length === 0 ? things : others).id, since: since(width) };
  }

  /** Something that a click left over. Now and then the picture had another depth, or another width. */
  function away(width: number): Away {
    const part = () => between(-0.5, 0.5);
    const click = since(width);
    return {
      since: click,
      by: isSo(4) ? [0, 0, 0] : [part(), part(), isSo() ? part() : between(-1000, 1000)],
      turned: isSo(4) ? 0 : between(-180, 180),
      ...(isSo(3) && { perspective: oneOf([0, inFull()]) }),
      // A click goes no further in at once than to a 16th, and out to whatever lies far behind.
      ...(isSo(3) && { before: onRuler(click * 2 ** between(-20, 4)) }),
    };
  }

  const maps = world.parts.filter((part) => part.kind === 'map on a globe');

  function view(): View {
    return viewOf(oneOf(things).id);
  }

  function viewOf(chosen: Id): View {
    return viewAt(chosen, date(chosen), width(chosen));
  }

  function viewOfGround(): View {
    const { of, life } = oneOf(maps);
    const on = things.filter(({ id, parent, place }) => {
      return id === of || (parent === of && place && 'ground' in place);
    });
    const start = life?.start.date ?? (things.find(({ id }) => id === of) as Thing).life.start.date;
    const { radii } = sizesOf(world, of);
    const { groundJoin } = limits.pictures;
    // Down to some metres, and more often further out.
    const wide = groundJoin.atRadii * Math.min(...radii) * 10 ** -(between(0, 2.6) ** 2);
    // Most of what changes on a ground does so in a small part of its time.
    const steps = [start, ...instants.filter((date) => compareDates(date, start) > 0), last];
    const at = whole(0, steps.length - 1);
    return viewAt(oneOf(on).id, inBlock(amid(steps[at] ?? start, steps[at + 1] ?? last)), wide);
  }

  const inOthers = things.flatMap(({ id, parent }) => {
    return sizesOf(world, id).distances.map((far) => ({ id, parent: parent ?? id, far }));
  });

  function viewInto(): View {
    const { id, parent, far } = oneOf(inOthers);
    return viewAt(parent, date(id), onRuler(far * 2 ** between(-0.5, 5)));
  }

  function viewAt(chosen: Id, on: ExactDate, wide: number): View {
    const map = maps.find(({ of }) => of === chosen);
    const isPlace = isSo(3);
    const plate = map && map.plates.length > 0 && isSo() ? oneOf(map.plates).name : undefined;
    return {
      release: release.name,
      chosen,
      pin: isPlace ? { follows: 'place', ...(plate !== undefined && { rides: plate }) } : { follows: 'body' },
      angles: {
        stars: side(),
        ...((isPlace || isSo()) && { ground: side(), ...high() }),
      },
      ...(isSo(3) && { away: away(wide) }),
      ...(isSo(3) && { kept: kept(chosen, wide) }),
      width: wide,
      date: on,
      pace: { days: 0, nanoseconds: 0 },
      layers: map && isSo() ? [oneOf(map.layers).name] : [],
      marks: isSo(3) ? [{ thing: oneOf(things).id, style: 'ring' }] : [],
    };
  }

  const thing = () => oneOf(things).id;
  return { ...lot, thing, date, width, since, side, view, viewOf, viewOfGround, viewInto };
}

/** The widths at which something begins or ends on the way in to a thing, or changes what is in front. */
export function turningPointsOf(world: World, id: Id): number[] {
  const { groundJoin, wayIn, flattens } = limits.pictures;
  const { radii, distances, reaches } = sizesOf(world, id);
  const last = groundJoin.atRadii;
  const ofRadii = [4 * 32 * last, last, last / 2, last / 8, flattens.fromRadii, flattens.toRadii];
  return [
    ...radii.flatMap((radius) => ofRadii.map((times) => times * radius)),
    ...distances.flatMap((far) => {
      const { fromTimes, toTimes, topAtPartOf } = wayIn;
      return [fromTimes, toTimes, 1 / topAtPartOf, last, last / 2].map((times) => times * far);
    }),
    ...reaches.flatMap((reach) => [last * reach, (last * reach) / 2]),
  ];
}

/** The sizes that count on the way in to a thing. */
interface Sizes {
  /** The radii of its ball and of that of its parent. */
  readonly radii: number[];
  /** How far it lies from its parent, where that is furthest. */
  readonly distances: number[];
  /** How far it reaches, and everything that it lies in. */
  readonly reaches: number[];
}

function sizesOf(world: World, id: Id): Sizes {
  const { place, parent } = world.things.find((thing) => thing.id === id) as Thing;
  const bodies = world.parts.filter((part) => part.kind === 'body');
  const radii = bodies.flatMap(({ of, phases }) => {
    return of === id || of === parent ? phases.map(({ radius }) => radius) : [];
  });
  const isPoint = place && 'point' in place;
  const isOrbit = place && 'orbit' in place;
  const byShare = furthestByShare(world, id);
  const way: Id[] = [];
  for (let at: Id | undefined = id; at !== undefined; ) {
    way.push(at);
    at = world.things.find((thing) => thing.id === at)?.parent;
  }
  return {
    radii,
    distances: [
      ...(isOrbit ? [place.orbit.radius] : []),
      ...(isPoint ? [Math.hypot(...place.point)] : []),
      ...(byShare > 0 ? [byShare] : []),
    ],
    reaches: way.map((thing) => reachOf(world, thing)).filter((reach) => reach > 0),
  };
}
