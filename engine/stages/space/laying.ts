import { cutOf, greaterThan, IN_CELL } from '../../../contract/members.ts';
import type { Strewn, SwarmSeen } from '../../plan/plan.ts';
import { eyeFrom, TOGETHER } from '../../plan/space.ts';
import { colourOfHeat } from './colours.ts';
import type { Lens } from './lens.ts';
import { type Room, roomFor } from './room.ts';
import { armsOf, crossingOf, SORTS, windingOf } from './spreads.ts';

/** So many bytes each of them takes. `members.wgsl` says what stands where. */
export const LAYING_BYTES = { swarm: 144, band: 80, cell: 48, eighth: 4 } as const;

/** Places are counted in steps of a grid that is so many times finer than the radius of a spread. */
const GRID = 2 ** 30;

/** What the chip needs to lay out the members that a picture shows. */
export interface Laying {
  readonly swarms: Uint8Array<ArrayBuffer>;
  readonly bands: Uint8Array<ArrayBuffer>;
  readonly cells: Uint8Array<ArrayBuffer>;
  /** Which members are laid out, 64 at a time: the cell, times 8, and which eighth of it. */
  readonly eighths: Uint32Array<ArrayBuffer>;
}

/** Writes down the swarms, their bands and their cells. `width` is that of the view in metres. */
export function laying(things: readonly Strewn[], width: number, lens: Lens): Laying {
  const all = things.flatMap((thing) => thing.swarms.map((swarm) => ({ thing, swarm })));
  const swarms = roomFor(all.length * LAYING_BYTES.swarm);
  const bands = roomFor(sum(all, ({ swarm }) => swarm.rounds.length) * LAYING_BYTES.band);
  const cells = roomFor(sum(all, ({ swarm }) => swarm.cells.length) * LAYING_BYTES.cell);
  const eighths: number[] = [];
  let [band, cell] = [0, 0];
  for (const [at, { thing, swarm }] of all.entries()) {
    writeSwarm(swarms, at, swarm, thing.strength, width, lens);
    for (const [one, degrees] of swarm.rounds.entries())
      writeBand(bands, band + one, thing, swarm, degrees, lens);
    for (const [one, { members }] of swarm.cells.entries()) {
      writeCell(cells, cell + one, swarm, one, at, band);
      for (let eighth = 0; eighth * TOGETHER < members; eighth += 1) eighths.push((cell + one) * 8 + eighth);
    }
    band += swarm.rounds.length;
    cell += swarm.cells.length;
  }
  return { swarms: swarms.bytes, bands: bands.bytes, cells: cells.bytes, eighths: new Uint32Array(eighths) };
}

function sum<One>(all: readonly One[], of: (one: One) => number): number {
  return all.reduce((before, one) => before + of(one), 0);
}

function writeSwarm(
  into: Room,
  at: number,
  swarm: SwarmSeen,
  strength: number,
  width: number,
  lens: Lens,
): void {
  const start = (at * LAYING_BYTES.swarm) / 4;
  const { spread, seed, each } = swarm.rule;
  const { law, count } = cutOf(swarm.rule);
  const radius = swarm.radius * width;
  const arms = armsOf(spread);
  into.whole.set([SORTS[law.sort], seed], start);
  into.real.set(
    [
      count,
      fall(each.light?.watts, count),
      law.sort === 'web' ? 0 : law.core,
      law.sort === 'disc' ? law.hole : 0,
      law.sort === 'disc' ? law.high : 0,
      law.sort === 'web' ? law.voids : 0,
      (lens.exposure * (each.light?.watts.most ?? 0)) / (4 * Math.PI * radius * radius),
      swarm.there,
      arms?.number ?? 0,
      arms ? windingOf(arms) : 0,
      arms?.strength ?? 0,
      crossingOf(spread),
      strength,
      (each.radius?.most ?? 0) / radius,
    ],
    start + 2,
  );
  for (const [step, colour] of coloursOf(swarm.rule).entries()) into.real.set(colour, start + 16 + 4 * step);
  const { focus } = swarm;
  into.real.set(
    [
      fall(each.radius, count),
      swarm.faintest,
      focus ? focus.away / swarm.radius : 0,
      focus ? swarm.radius / focus.deep : 0,
    ],
    start + 32,
  );
}

/** The colours of a swarm from its coolest member to its hottest, in even steps of 1 / kelvin. */
export function coloursOf({ each }: SwarmSeen['rule']) {
  const { least, most } = each.light?.kelvin ?? { least: 6000, most: 6000 };
  return [0, 1, 2, 3].map((step) => colourOfHeat(1 / (1 / least + (step / 3) * (1 / most - 1 / least))));
}

/** By which power of its rank an amount falls, from the greatest member to the least. */
export function fall(
  range: { readonly least: number; readonly most: number } | undefined,
  count: number,
): number {
  return range && count > 1 ? Math.log(range.least / range.most) / Math.log(count) : 0;
}

function writeBand(
  into: Room,
  at: number,
  thing: Strewn,
  swarm: SwarmSeen,
  degrees: number,
  lens: Lens,
): void {
  const start = (at * LAYING_BYTES.band) / 4;
  const [sine, cosine] = [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
  const [x, y, z] = thing.axes;
  // The axes of the thing, turned about its own z, eastward.
  const axes = [
    [x[0] * cosine + y[0] * sine, x[1] * cosine + y[1] * sine, x[2] * cosine + y[2] * sine],
    [y[0] * cosine - x[0] * sine, y[1] * cosine - x[1] * sine, y[2] * cosine - x[2] * sine],
    z,
  ] as const;
  const eye = eyeFrom(axes, thing.at, swarm.radius, lens.perspective);
  // Only near ones need the grid, and further out its steps would not fit into whole numbers.
  const steps = eye.map((along) => (Math.abs(along) < 1.9 ? Math.round(along * GRID) : 0));
  into.signed.set(steps, start);
  into.real[start + 3] = (swarm.arms - degrees) / 360;
  into.real.set(
    eye.map((along, axis) => along - (steps[axis] as number) / GRID),
    start + 4,
  );
  for (let axis = 0; axis < 3; axis += 1) {
    into.real.set(
      axes.map((one) => one[axis] as number),
      start + 8 + 4 * axis,
    );
  }
}

function writeCell(
  into: Room,
  at: number,
  swarm: SwarmSeen,
  one: number,
  ofSwarm: number,
  firstBand: number,
): void {
  const start = (at * LAYING_BYTES.cell) / 4;
  const { cell } = swarm.cells[one] as SwarmSeen['cells'][number];
  const { from, to, seed, band, level } = cell;
  const bands = { bands: swarm.rounds.length };
  const first = greaterThan(bands, level);
  into.real.set(from, start);
  into.whole[start + 3] = seed;
  into.real.set(
    to.map((end, side) => end - (from[side] as number)),
    start + 4,
  );
  into.whole[start + 7] = firstBand + band;
  into.real.set([first, (greaterThan(bands, level + 1) - first) / IN_CELL], start + 8);
  into.whole[start + 10] = ofSwarm;
}
