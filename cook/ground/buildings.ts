import type { Building, Style } from '../../contract/buildings.ts';
import type { Sureness } from '../../contract/evidence.ts';
import type { Clusters, Ground } from '../../contract/ground.ts';
import { type Offset, wayTo } from '../../contract/plane.ts';
import { TILT } from '../../contract/tilt.ts';
import { compareDates } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import type { Life } from '../../contract/time/life.ts';
import { dressOf, dressOfAll, hasOwnDates } from '../../kit/templates/building/dress.ts';
import { middleOf, type Shaped, type ShapedStyle } from '../../kit/templates/building/from-recipe.ts';
import { joined, type Stands, type Standing as Stay } from '../lives/standing.ts';
import { stretchOf } from '../map/keys.ts';
import { calledPart, fieldsIn } from '../pieces.ts';
import type { Memory } from '../work/record.ts';
import { inTurns } from '../work/turns.ts';
import { yearsUnderDecks } from './decks.ts';
import { heightsRestOn } from './heights.ts';
import { groundsOn, type Lying, leastSure, surenessOf } from './lying.ts';
import { plotsUnder } from './plots.ts';
import type { BuildingsToRaise } from './raise.ts';
import { pieceUnder } from './relief.ts';
import { both, type Plot, squaresOf } from './squares.ts';

/*
 * The buildings of a piece of ground, as something that stands there for some years.
 *
 * A page holds what a map tells of a building: its plan, its height, its roof and its colours, with which of its sides the
 * one angle ever sees and how much sky falls on them. Its walls, its windows and its roof are made out of that by the
 * visitor's machine. So a building takes few bytes, and a town of any size is made by the same few rules.
 */

/** So wide are the squares of ground whose buildings are made and looked at in one go, in metres. */
const SQUARE = 500;

/** So many squares are handed out at once. More than there are processors, so that none waits for its next one. */
const AT_ONCE = 32;

/**
 * The buildings that stand on a ball, by the plates that carry them. A ground without any says so too, because its pages
 * rest on that.
 */
export const buildingsOn: Stands = (block, of, memory) => {
  const byPlate = [...Map.groupBy(groundsOn(block, of), ({ plate }) => plate)];
  return Promise.all(
    byPlate.map(async ([plate, lying]) => {
      const { present } = block.release;
      const standing = await Promise.all(lying.map((one) => townOn(one, present, memory)));
      return {
        value: { of, radius: (lying[0] as Lying).radius, plate, standing: standing.flat(), join: joined },
        from: [
          ...new Set(
            lying.flatMap(({ ground }) => [
              ...heightsRestOn(block, ground),
              ...fieldsIn<Ground>(
                calledPart(ground),
                'detail',
                'heading',
                'styles',
                'buildings',
                'bridges',
                'clusters',
                'evidence',
              ),
            ]),
          ),
        ],
      };
    }),
  );
};

/**
 * What one memory knows of each ground, for as long as anybody else has that ground. The cook asks for a town, and its
 * proof asks for the same one again.
 */
const TOWNS = new WeakMap<Memory, WeakMap<Ground, Promise<readonly Stay[]>>>();

function townOn(lying: Lying, present: Present, memory: Memory): Promise<readonly Stay[]> {
  const known = TOWNS.get(memory) ?? new WeakMap<Ground, Promise<readonly Stay[]>>();
  TOWNS.set(memory, known);
  const town = known.get(lying.ground) ?? staysOf(lying, present, memory);
  known.set(lying.ground, town);
  return town;
}

type Present = Parameters<typeof stretchOf>[1];

/**
 * Makes all that is built on a ground, square by square. What is too small to be seen is left out. Where the ground has
 * clusters, they stand for the houses in a wide picture, and those then come out all together.
 */
async function staysOf(lying: Lying, present: Present, memory: Memory): Promise<readonly Stay[]> {
  const { ground } = lying;
  if (ground.buildings.length === 0) return [];
  const styles = new Map(ground.styles.map((style, at) => [style.name, { at, style }]));
  const styleOf = ({ style }: Building) => styles.get(style) as { at: number; style: Style };
  const shapes = ground.styles.map(shapedStyle);
  const usually = surenessOf(ground.evidence, 'buildings');
  const houses = ground.buildings.flatMap((building): ToRaise[] => {
    const { at, style } = styleOf(building);
    const all = building.life ?? lying.life;
    const { sure = usually } = building;
    return yearsUnderDecks(lying, building, all).map((life) => {
      const whole = building.whole ?? (life === all ? undefined : all);
      // An open start can be just the first survey of a house still standing. A change of shape or a cut
      // under a bridge is no new house either. Only draw the work inside the house's own pair of dates.
      const dated =
        building.construction !== 'cut' &&
        (building.life?.end !== undefined || building.construction === 'rise') &&
        !whole;
      const own = dressOf(building, style, dated);
      return { building: shapedOf(building), styled: at, life, ...(whole && { whole }), sure, own };
    });
  });
  const raising = { lying, present, memory };
  if (!ground.clusters) return raised(raising, houses, shapes);
  const { clusters } = ground;
  const together = await clustersOf(clusters, houses, shapes.length, memory);
  const isIn = new Set(together.flatMap(({ houses }) => houses));
  const own = houses.map((house, at) => (isIn.has(at) ? { ...house, size: clusters.size } : house));
  // What stands by itself in a wide picture stands before the clusters there, and takes sky away from them.
  const alone = houses.filter((_, at) => !isIn.has(at)).map((house) => ({ ...house, isBesideOnly: true }));
  const [each, all] = await Promise.all([
    raised(raising, own, shapes),
    raised(raising, [...together, ...alone], [...shapes, A_CLUSTER], clusters.size),
  ]);
  return [...each, ...all];
}

/** Something to be made on a ground, and all that a stay has to say of it. */
interface ToRaise {
  readonly building: Shaped;
  /** Its style, as a place in the list of all styles. */
  readonly styled: number;
  readonly life: Life;
  /** The life of the thing that it tells some years of. */
  readonly whole?: Life;
  /** How sure it is that it was there. */
  readonly sure: Sureness;
  readonly own: Uint8Array;
  /** How large it counts as, in metres. Without this, as large as it is. */
  readonly size?: number;
  /** Whether it is only there for what it takes from the others. */
  readonly isBesideOnly?: boolean;
}

interface Raising {
  readonly lying: Lying;
  readonly present: Present;
  readonly memory: Memory;
}

/** Makes a number of buildings. Where they stand for others, `standsFor` says how large those count as. */
async function raised(
  { lying, present, memory }: Raising,
  all: readonly ToRaise[],
  styles: readonly ShapedStyle[],
  standsFor?: number,
): Promise<readonly Stay[]> {
  const { ground, compass, radius } = lying;
  const facing = { heading: ground.heading, tilt: TILT };
  const plotUnder = plotsUnder(facing);
  const places = all.map(({ building }) => {
    const at = middleOf(building.outline);
    return { at, height: lying.heightAt(at) };
  });
  const plots = all.map(({ building, styled }, of) => {
    const { at, height } = places[of] as { at: Offset; height: number };
    return plotUnder(building, (styles[styled] as ShapedStyle).roof, at, height);
  });
  function givenFor(near: readonly number[], own: readonly number[]): BuildingsToRaise {
    const its = near.map((of) => all[of] as ToRaise);
    const lasts = oneOfEach(
      its.map(({ life }) => stretchOf(life, present)),
      ({ from, to }) => `${from.day} ${from.nanoseconds} ${to.day} ${to.nanoseconds}`,
    );
    // The styles of the square alone, so that a new one elsewhere changes nothing here.
    const styled = oneOfEach(
      its.map(({ styled }) => styles[styled] as ShapedStyle),
      (style) => JSON.stringify(style),
    );
    const box = near.map((of) => (plots[of] as Plot).onGround).reduce(both);
    return {
      facing,
      near: its.map(({ building }) => building),
      changing: its.flatMap(({ own }, at) => (hasOwnDates(own) ? [at] : [])),
      styled: styled.places,
      styles: styled.each,
      lasting: lasts.places,
      stretches: lasts.each,
      own,
      ...(lying.relief && { relief: pieceUnder(lying.relief, box) }),
    };
  }
  const stays: (Stay | undefined)[] = Array(all.length);
  await inTurns(squaresOf(plots, SQUARE), AT_ONCE, async ({ near, own: its }) => {
    const own = its.filter((place) => !(all[near[place] as number] as ToRaise).isBesideOnly);
    if (own.length === 0) return;
    const raised = await memory.work('raise buildings', givenFor(near, own));
    const [bytes, sizes] = [Buffer.from(raised.bytes, 'base64'), numbersIn(raised.sizes)];
    let from = 0;
    for (const [place, length] of raised.lengths.entries()) {
      if (length === 0) continue;
      const of = near[own[place] as number] as number;
      const [one, { at, height }] = [all[of] as ToRaise, places[of] as (typeof places)[number]];
      const size = one.size ?? (sizes[2 * place] as number);
      stays[of] = {
        way: wayTo(compass, at, radius),
        facing: compass.north,
        height,
        life: one.life,
        ...(one.whole && { whole: one.whole }),
        // What stands for others is there before them, however small it is.
        size: standsFor === undefined ? size : Math.max(size, standsFor),
        reach: sizes[2 * place + 1] as number,
        sure: one.sure,
        own: one.own,
        ...(standsFor !== undefined && { standsFor }),
        shape: {
          bytes: Uint8Array.from(bytes.subarray(from, from + length)),
          faces: raised.faces[place] as number,
        },
      };
      from += length;
    }
  });
  return stays.filter((stay) => stay !== undefined);
}

/** From as far off as a cluster is seen, nobody makes out a window or what stands on a roof. */
const A_CLUSTER: ShapedStyle = { roof: { shape: 'flat' } };

/** So wide are the squares in which houses are put together, in metres. No cluster is much wider than that. */
const SQUARE_OF_CLUSTERS = 500;

interface ClusterToRaise extends ToRaise {
  /** The houses that it stands for, as places in the list of all. */
  readonly houses: readonly number[];
}

/** Puts the houses of a ground together, square by square. All clusters have one style, by its place in the list. */
async function clustersOf(
  { gaps, upTo }: Clusters,
  houses: readonly ToRaise[],
  styled: number,
  memory: Memory,
): Promise<readonly ClusterToRaise[]> {
  const squares = new Map<string, number[]>();
  for (const [of, { building }] of houses.entries()) {
    if (building.height > upTo) continue;
    const word = middleOf(building.outline)
      .map((far) => Math.floor(far / SQUARE_OF_CLUSTERS))
      .join(',');
    const others = squares.get(word);
    if (others) others.push(of);
    else squares.set(word, [of]);
  }
  const all = await inTurns([...squares.values()], AT_ONCE, async (own) => {
    const its = own.map((of) => houses[of] as ToRaise);
    const { dates, places } = datesOf(its.map(({ life }) => life));
    // Whatever comes and goes in it, a town does not go under and rise again.
    const [first, last] = [dates[0] as DateWithDoubt, dates.at(-1) as DateWithDoubt];
    const isThereStill = its.some(({ life }) => !life.end);
    const whole: Life = { start: first, ...(!isThereStill && { end: last }) };
    const gathered = await memory.work('gather clusters', {
      clusters: { gaps },
      houses: its.map(({ building: { outline, height } }, at) => {
        return { outline, height, ...(places[at] as (typeof places)[number]) };
      }),
    });
    return gathered.map(({ outline, height, from, to, houses, covers }): ClusterToRaise => {
      const dressed = houses.map((house) => (its[house] as ToRaise).own);
      return {
        building: { outline, height },
        styled,
        life: {
          start: dates[from] as DateWithDoubt,
          ...(to !== undefined && { end: dates[to] as DateWithDoubt }),
        },
        ...((from > 0 || to !== undefined) && { whole }),
        // Nobody can point at one of them from afar. So it is as sure as the least sure of its houses.
        sure: leastSure(houses.map((house) => (its[house] as ToRaise).sure)),
        own: dressOfAll(dressed, covers),
        houses: houses.map((house) => own[house] as number),
      };
    });
  });
  return all.flat();
}

/** Every date on which something comes or goes, each once and in order, and for each life its places among them. */
function datesOf(lives: readonly Life[]): {
  readonly dates: readonly DateWithDoubt[];
  readonly places: readonly { readonly from: number; readonly to?: number }[];
} {
  const wordOf = ({ date: { day, nanoseconds } }: DateWithDoubt) => `${day} ${nanoseconds}`;
  const each = new Map(
    lives.flatMap(({ start, end }) => [start, ...(end ? [end] : [])]).map((date) => [wordOf(date), date]),
  );
  const dates = [...each.values()].sort((a, b) => compareDates(a.date, b.date));
  const placeOf = new Map(dates.map((date, place) => [wordOf(date), place]));
  return {
    dates,
    places: lives.map(({ start, end }) => ({
      from: placeOf.get(wordOf(start)) as number,
      ...(end && { to: placeOf.get(wordOf(end)) as number }),
    })),
  };
}

function shapedOf(building: Building): Shaped {
  const {
    style: _,
    wallColour: __,
    roofColour: ___,
    life: ____,
    whole: _____,
    sure: ______,
    ...shaped
  } = building;
  return shaped;
}

/** Each thing once, by the word for it, and for every one that was given its place among them. */
function oneOfEach<Thing>(things: readonly Thing[], wordOf: (thing: Thing) => string) {
  const [each, known]: [Thing[], Map<string, number>] = [[], new Map()];
  const places = things.map((thing) => {
    const word = wordOf(thing);
    const place = known.get(word) ?? each.push(thing) - 1;
    known.set(word, place);
    return place;
  });
  return { each, places };
}

function shapedStyle({ floor, bay, roof }: Style): ShapedStyle {
  const { look: _, material: __, state: ___, colour: ____, ...shape } = roof;
  return { roof: shape, ...(floor !== undefined && { floor }), ...(bay !== undefined && { bay }) };
}

function numbersIn(text: string): Float64Array {
  return new Float64Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer);
}
