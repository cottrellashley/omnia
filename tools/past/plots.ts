import { exponential } from '../../contract/powers.ts';
import { along, areaOf, Cells, walk } from './cells.ts';
import { between, draw, heldIn, lasting, numberOf } from './draws.ts';
import type { Area, Box, Building, Line, Lost, Point } from './facts.ts';
import type { Habits, House } from './habits.ts';
import type { Happenings } from './happenings.ts';
import type { Dates } from './made-ground.ts';
import type { Middles } from './standing.ts';
import { type Blocks, blockMade, hasHouses, LARGE, type Street } from './streets.ts';

/*
 * The plots along the streets, and the houses that stood on them one after the other.
 *
 * Plots fill the ground beside a street once and for all, and only what stands on them changes. The oldest street takes
 * its ground first. A plot has houses of its own from when the town came to it until the first building of today was put
 * up there.
 *
 * A builder seldom put up one house alone. So a few plots side by side are built on together, wall to wall, and then they
 * are one long house here. Whoever stood there still had to make room for it.
 */

/** A house that is gone. */
export interface Gone {
  readonly id: string;
  /** Its number among the houses of the habits. */
  readonly sort: number;
  readonly at: Point;
  /** The way in which its width runs, one metre long. */
  readonly way: Point;
  readonly width: number;
  readonly depth: number;
  /** Up to its eaves. */
  readonly height: number;
  /** From its eaves to its ridge. */
  readonly rise: number;
  /** A number of its own from 0 up to 1, by which its colours are chosen. */
  readonly chance: number;
  readonly from: number;
  readonly to: number;
}

/** What stands and what runs in a part of the region, and just outside of it. */
export interface Around {
  readonly buildings: readonly Building[];
  /** The year of each building. */
  readonly years: readonly number[];
  readonly streets: readonly Street[];
  readonly open: readonly Area[];
  readonly lost: readonly Lost[];
}

/** What holds for the whole region. */
export interface Rules {
  readonly today: number;
  readonly habits: Habits;
  readonly dates: Dates;
  readonly blocks: Blocks;
  readonly happenings: Happenings;
  readonly middles: Middles;
}

interface Plot {
  readonly id: number;
  /** The number of all the plots beside it that can come into one hand. */
  readonly hand: number;
  /** The side of the street that it lies on, with the number that marks its ground, and its own number there. */
  readonly side: string;
  readonly own: number;
  readonly number: number;
  /** Where it meets the middle of its street, the way that the street runs there, and the way into the plot. */
  readonly at: Point;
  readonly way: Point;
  readonly into: Point;
  /** How far its front lies from the middle of the street. */
  readonly front: number;
  readonly since: number;
  /** The year of the first building of today on it, or beside it on the same ground. */
  readonly until: number;
  /** How deep it is. */
  deep: number;
  grows: boolean;
}

/** The side of the small cells on which the ground is handed out. */
const FINE = 2;
/** What is less deep than this is no plot. */
const SHALLOW = 8;
/** A building of today has the plot where it covers so many of the small cells near the front. */
const COVERS = 6;
/** The ground of a building reaches so far past its walls on both sides. */
const BESIDE = 9;
/** Nobody builds a house for fewer years. */
const WORTH = 5;
/** Half of the plots that are empty today have been so for this many years. */
const EMPTY = 60;
/** So many plots side by side can come into one hand. */
const HELD = 8;
/** A builder begins when so many of the plots are free. Whoever lives on the others goes. */
const FREE = 0.4;
/** The houses of a row that would go within so many years of each other go together. */
const TOGETHER = 8;

/** Every house that stood in a box and is not there today. */
export function housesGone(box: Box, room: number, around: Around, rules: Rules): Gone[] {
  const [west, south, east, north] = box;
  const cells = new Cells([west - room, south - room, east + room, north + room], FINE);
  const buildingAt = new Int32Array(cells.count).fill(-1);
  for (const [at, building] of around.buildings.entries()) {
    cells.inside(building, (cell) => {
      buildingAt[cell] = at;
    });
  }
  const fronts = frontsOf(cells, buildingAt, around, rules.today);
  const ground = groundOf(cells, around, fronts, rules.dates);
  const plots = plotsAlong(cells, ground, buildingAt, fronts, around, rules);
  const known = around.lost.map((lost) => ({ ...lost, cells: cells.setIn(lost) }));
  const held = Map.groupBy(plots, ({ side, number }) => handOf(side, number));
  return [...held].flatMap(([name, own]) => {
    const chains = own.map((plot): Chain => {
      const place = placeOn(plot, 6);
      const [front, back] = [cells.at(...place), cells.at(...placeOn(plot, 14))];
      const lost = known.find((one) => one.cells.has(front) || one.cells.has(back));
      return { plot, place, ...yearsOf(plot, place, rules), ...(lost && { lost }), houses: [] };
    });
    buildOn(name, chains, rules);
    return inRows(chains, rules.habits).filter(({ at: [x, y] }) => {
      return x >= west && x < east && y >= south && y < north;
    });
  });
}

/** The name of the few plots side by side that one builder could hold. */
function handOf(side: string, number: number): string {
  return `${side}/${Math.floor((number - 1) / HELD)}`;
}

/** Whom a small cell belongs to. The sides of the streets are numbered from 2 on. */
const NOBODY = 0;
const PUBLIC = 1;

/** The ground that belongs to no plot: water, open places and the streets themselves. */
function groundOf(cells: Cells, { open }: Around, fronts: readonly Fronts[], dates: Dates): Uint16Array {
  const ground = new Uint16Array(cells.count);
  for (const area of open) {
    if (areaOf(area.ring) > LARGE) cells.mark(ground, area);
  }
  for (let cell = 0; cell < cells.count; cell += 1) {
    if (dates.isWetToday(...cells.middle(cell))) ground[cell] = PUBLIC;
  }
  for (const { street, front } of fronts) {
    // A cell that is marked ends before the houses begin.
    const reach = front - 1.5 * FINE;
    walk(street.line, 1.5, ([x, y]) => {
      for (let right = -reach; right <= reach; right += FINE) {
        for (let up = -reach; up <= reach; up += FINE) {
          if (right * right + up * up > reach * reach) continue;
          const cell = cells.at(x + right, y + up);
          if (cell >= 0) ground[cell] = PUBLIC;
        }
      }
    });
  }
  return ground;
}

/** A street with how far its houses stand from its middle. */
interface Fronts {
  readonly street: Street;
  readonly front: number;
}

/** The streets that have houses, the oldest first. */
function frontsOf(
  cells: Cells,
  buildingAt: Int32Array,
  { streets }: Around,
  today: number,
): readonly Fronts[] {
  return streets
    .filter(hasHouses)
    .sort((a, b) => a.from - b.from || (a.id < b.id ? -1 : 1))
    .map((street) => ({
      street,
      front: street.to < today ? 7.5 : frontOf(street.line, cells, buildingAt),
    }));
}

function plotsAlong(
  cells: Cells,
  ground: Uint16Array,
  buildingAt: Int32Array,
  fronts: readonly Fronts[],
  { years }: Around,
  { habits, dates }: Rules,
): Plot[] {
  const { width, depth, deepest } = habits.plot;
  const plots: Plot[] = [];
  /** The small cells across a plot at one depth, up to so far on both sides of its middle. */
  const rowAt = ([x, y]: Point, way: Point, into: Point, far: number, wide: number) => {
    const steps = Math.ceil((2 * wide) / (0.8 * FINE));
    return Array.from({ length: steps + 1 }, (_, step) => {
      const across = wide * ((2 * step) / steps - 1);
      return cells.at(x + into[0] * far + way[0] * across, y + into[1] * far + way[1] * across);
    });
  };
  const whole = width / 2 - 0.6;
  // Two plots side by side can share a cell between them, so a neighbour is only looked for nearer to the middle.
  const inner = whole - 1.7;
  const isFree = (own: number, at: Point, way: Point, into: Point, far: number) =>
    rowAt(at, way, into, far, whole).every((cell) => ground[cell] === NOBODY || ground[cell] === own) &&
    rowAt(at, way, into, far, inner).every((cell) => ground[cell] === NOBODY);
  const take = (own: number, at: Point, way: Point, into: Point, far: number) => {
    for (const cell of rowAt(at, way, into, far, whole)) ground[cell] = own;
  };
  for (const [at, { street, front: usual }] of fronts.entries()) {
    const { id, line, from } = street;
    for (const side of [1, -1]) {
      const own = PUBLIC + 1 + 2 * at + (side > 0 ? 0 : 1);
      let number = 0;
      along(line, width, (at, way) => {
        number += 1;
        const into: Point = [-way[1] * side, way[0] * side];
        // Where a second carriageway runs beside this one, the houses stand behind it.
        let front = usual;
        while (front < usual + 14 && !isFree(own, at, way, into, front)) front += FINE;
        let deep = 0;
        while (deep < depth && isFree(own, at, way, into, front + deep)) deep += FINE;
        if (deep < SHALLOW) return;
        const [on, beside] = [new Map<number, number>(), new Map<number, number>()];
        for (let far = 0; far < deep; far += FINE) {
          take(own, at, way, into, front + far);
          if (far >= 18) continue;
          for (const cell of rowAt(at, way, into, front + far, whole + BESIDE))
            countIn(beside, buildingAt[cell]);
          for (const cell of rowAt(at, way, into, front + far, whole)) countIn(on, buildingAt[cell]);
        }
        const until = Math.min(firstOf(on, years), firstOf(on.size > 0 ? on : beside, years));
        const [x, y] = [at[0] + into[0] * (front + 6), at[1] + into[1] * (front + 6)];
        plots.push({
          id: numberOf(`${id}/${side}/${number}`),
          hand: numberOf(handOf(`${id}/${side}`, number)),
          side: `${id}/${side}`,
          own,
          number,
          at,
          way,
          into,
          front,
          since: Math.max(dates.settledAt(x, y), from),
          until,
          deep,
          grows: deep >= depth,
        });
      });
    }
  }
  // Every plot with room behind it grows backward by a step, in turns, until all of them have met something.
  for (let far = depth; far < deepest; far += FINE) {
    for (const plot of plots) {
      if (!plot.grows) continue;
      const { own, at, way, into, front } = plot;
      plot.grows = isFree(own, at, way, into, front + far);
      if (!plot.grows) continue;
      take(own, at, way, into, front + far);
      plot.deep = far + FINE;
    }
  }
  return plots;
}

function countIn(found: Map<number, number>, building: number | undefined): void {
  if (building !== undefined && building >= 0) found.set(building, (found.get(building) ?? 0) + 1);
}

/** The first year in which one of some buildings stood that cover enough of a plot. */
function firstOf(found: ReadonlyMap<number, number>, years: readonly number[]): number {
  let first = Number.POSITIVE_INFINITY;
  for (const [building, cells] of found)
    if (cells >= COVERS) first = Math.min(first, years[building] as number);
  return first;
}

/** How far the houses of today stand from the middle of a street. Streets keep their width for centuries. */
function frontOf(line: Line, cells: Cells, buildingAt: Int32Array): number {
  const seen: number[] = [];
  along(line, 12, ([x, y], [east, north]) => {
    for (const side of [1, -1]) {
      for (let far = 3; far <= 18; far += 1) {
        if ((buildingAt[cells.at(x - north * side * far, y + east * side * far)] ?? -1) < 0) continue;
        seen.push(far);
        break;
      }
    }
  });
  seen.sort((a, b) => a - b);
  return Math.max(6.5, Math.min(15, seen[Math.floor(seen.length * 0.4)] ?? 8));
}

/** The place on a plot that lies so far behind its front. */
function placeOn({ at, into, front }: Pick<Plot, 'at' | 'into' | 'front'>, far: number): Point {
  return [at[0] + into[0] * (front + far), at[1] + into[1] * (front + far)];
}

/** From when to when a plot had houses that are gone. */
function yearsOf(
  { id, hand, way, since, until: built, deep, ...plot }: Plot,
  place: Point,
  { today, habits, dates, blocks, happenings, middles }: Rules,
): Pick<Chain, 'ready' | 'first' | 'until'> {
  const cleared = Math.max(since, today - lasting(EMPTY, draw(hand, 4)));
  let until = built < Number.POSITIVE_INFINITY ? built : cleared;
  const made = blockMade(blocks, ...place);
  if (made > 0) until = Math.min(until, made);
  const clearing = happenings.clearingAt(place);
  if (clearing && since < clearing.at) until = Math.min(until, clearing.at + clearing.takes * draw(hand, 6));
  // The whole of a house stands on dry ground.
  let dry = 0;
  for (let far = FINE; far <= deep; far += 7) {
    const [x, y] = placeOn(plot, far);
    for (const side of [-8, 0, 8]) dry = Math.max(dry, dates.groundAt(x + way[0] * side, y + way[1] * side));
  }
  const ready = dry + 1;
  const wait = heldIn(habits.wait, since) * (habits.edgeWaits + (1 - habits.edgeWaits) * middles.at(place));
  const isFirst =
    until === built && draw(hand, 7) < firstOnItsGround(until - Math.max(since, ready), wait, habits);
  const first = isFirst ? Number.POSITIVE_INFINITY : Math.max(since + lasting(wait, draw(id, 5)), ready);
  return { ready, first, until };
}

/**
 * How likely it is that a building of today is the first on its ground, if it was put up so many years after the town
 * had come there. Either the ground lay empty all that time, or something stood on it that has made room.
 */
function firstOnItsGround(years: number, wait: number, { renewed }: Habits): number {
  if (years <= 0) return 1;
  const stillEmpty = exponential((-Math.LN2 * years) / wait);
  const fillsNow = (Math.LN2 / wait) * stillEmpty;
  return fillsNow / (fillsNow + renewed * (1 - stillEmpty));
}

/** A house on one plot. Those of one row have the same `row`. */
interface Built {
  readonly row: string;
  readonly sort: number;
  readonly floors: number;
  readonly depth: number;
  readonly width: number;
  readonly chance: number;
  readonly from: number;
  to: number;
}

/** A plot with the houses that stood on it, from the first to the last. */
interface Chain {
  readonly plot: Plot;
  readonly place: Point;
  /** From when on somebody can build there: its ground is dry, and nothing with a name stands on it. */
  ready: number;
  /** When it is free for the next house, and until when it had houses that are gone. */
  first: number;
  readonly until: number;
  /** What stood there and is known by its name. Around it nothing is made up. */
  readonly lost?: Lost;
  readonly houses: Built[];
}

/** One house after another on some plots side by side, each until it burns, falls or gives way. */
function buildOn(name: string, chains: readonly Chain[], rules: Rules): void {
  const { habits, middles } = rules;
  for (let turn = 0; turn < 14; turn += 1) {
    const open = chains.filter((chain) => goesOn(chain, habits.last));
    if (open.length === 0) return;
    for (let at = 0, part = 0; at < open.length; part += 1) {
      const id = numberOf(`${name}/${turn}/${part}`);
      const chance = (which: number) => draw(id, which);
      const first = open[at] as Chain;
      // What the first plot would have now says how many are built on together.
      const sort = sortFor(habits.houses, first.first, middles.at(first.place), chance(0));
      const house = habits.houses[sort] as House;
      const [least, most] = house.together;
      const many = least + Math.floor((most - least + 1) * chance(1));
      let end = at + 1;
      while (end < at + many && end < open.length && areBeside(open[end - 1] as Chain, open[end] as Chain))
        end += 1;
      putUp(`${name}/${turn}/${part}`, open.slice(at, end), sort, house, chance, rules);
      at = end;
    }
  }
}

function goesOn(chain: Chain, last: number): boolean {
  const { lost, until } = chain;
  if (lost && chain.first < lost.to + 1 && chain.first > lost.from - WORTH) {
    chain.ready = lost.to + 1;
    chain.first = chain.ready;
  }
  return chain.first < until && chain.first <= last;
}

/** Whether two plots lie side by side on one straight line. */
function areBeside({ plot: one }: Chain, { plot: next }: Chain): boolean {
  const isStraight = one.way[0] * next.way[0] + one.way[1] * next.way[1] > 0.9995;
  return next.number === one.number + 1 && isStraight && next.front === one.front;
}

/** Puts up one row, or one house that stands by itself, on some plots side by side. */
function putUp(
  row: string,
  chains: readonly Chain[],
  sort: number,
  house: House,
  chance: (which: number) => number,
  { habits, happenings, middles }: Rules,
): void {
  const free = chains.map(({ first }) => first).sort((a, b) => a - b);
  const from = Math.max(
    free[Math.floor(FREE * (free.length - 1))] as number,
    ...chains.map(({ ready }) => ready),
  );
  const [least, most] = house.floors;
  const isWhole = house.side === 'wall to wall';
  const built = {
    row,
    sort,
    floors: least + Math.floor((most - least + 1) * chance(2)),
    depth: Math.min(between(house.depth, chance(3)), ...chains.map(({ plot }) => plot.deep)),
    width: isWhole ? habits.plot.width : between(house.width, chance(4)),
    chance: chance(5),
  };
  const middle = middles.at((chains[0] as Chain).place);
  const half = house.half * (1 - (1 - habits.centreLasts) * middle);
  const [lasts, fallow] = [4 + lasting(half, chance(6)), 0.5 + 1.5 * chance(7)];
  const ends = chains.map(({ place, until, lost }) => {
    const to = Math.min(until, from + lasts, lost && from < lost.from ? lost.from - 1 : until);
    const fire = happenings.firesAt(place).find(({ at }) => from < at && at < to);
    if (!fire || chance(8) >= fire.share) return { to, empty: fallow, hasBurnt: false };
    return { to: fire.at, empty: between(fire.again, chance(9)), hasBurnt: true };
  });
  const gone = goTogether(ends.map(({ to }) => to));
  for (const [at, chain] of chains.entries()) {
    const { houses } = chain;
    // Whatever still stands there makes room, and what would hardly have stood at all was never put up.
    for (let before = houses.at(-1); before && before.to > from - 0.5; before = houses.at(-1)) {
      before.to = from - 0.5;
      if (before.to - before.from < WORTH) houses.pop();
    }
    const [to, { empty, hasBurnt }] = [gone[at] as number, ends[at] as (typeof ends)[0]];
    if (to - from >= WORTH || hasBurnt) houses.push({ ...built, from, to });
    // A plot lies empty for a year or two before somebody builds on it again.
    chain.first = Math.max(to, from) + empty;
  }
}

/** When some neighbours went, if those that would have gone within a few years of each other went together. */
function goTogether(ends: readonly number[]): number[] {
  const first = new Map<number, number>();
  let earliest = Number.NEGATIVE_INFINITY;
  for (const end of [...ends].sort((a, b) => a - b)) {
    if (end - earliest > TOGETHER) earliest = end;
    first.set(end, earliest);
  }
  return ends.map((end) => first.get(end) as number);
}

/** The houses on some plots, with those of one row that came and went together as one long house. */
function inRows(chains: readonly Chain[], { houses, plot: { width: wide } }: Habits): Gone[] {
  const rows = Map.groupBy(
    chains.flatMap(({ plot, houses }) => houses.map((built) => ({ plot, built }))),
    ({ built: { row, from, to } }) => `${row}/${from}/${to}`,
  );
  return [...rows.values()].flatMap((all) => {
    const runs: (typeof all)[] = [];
    for (const one of all) {
      const run = runs.at(-1);
      if (run && run.at(-1)?.plot.number === one.plot.number - 1) run.push(one);
      else runs.push([one]);
    }
    return runs.map((run): Gone => {
      const [{ plot, built }, last] = [run[0], run.at(-1)] as [(typeof all)[0], (typeof all)[0]];
      const house = houses[built.sort] as House;
      const width = house.side === 'wall to wall' ? wide * run.length : built.width;
      const [here, there] = [placeOn(plot, built.depth / 2), placeOn(last.plot, built.depth / 2)];
      return {
        id: `${plot.id}.${built.row.split('/').slice(-2).join('.')}`,
        sort: built.sort,
        at: [(here[0] + there[0]) / 2, (here[1] + there[1]) / 2],
        way: plot.way,
        width,
        depth: built.depth,
        height: built.floors * house.floor + 0.6,
        rise: house.roof === 'flat' ? 0 : (house.gable === 'to the street' ? width : built.depth) * 0.42,
        chance: built.chance,
        from: built.from,
        to: built.to,
      };
    });
  });
}

/** The sort of house that somebody would have put up there in that year. */
export function sortFor(houses: readonly House[], year: number, middle: number, chance: number): number {
  const shares = houses.map(({ from, to, centre, edge }) =>
    year >= from && year < to ? centre * middle + edge * (1 - middle) : 0,
  );
  let rest = chance * shares.reduce((sum, share) => sum + share, 0);
  for (const [at, share] of shares.entries()) {
    rest -= share;
    if (rest < 0) return at;
  }
  return shares.findLastIndex((share) => share > 0);
}
