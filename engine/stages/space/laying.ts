import { fallOf } from '../../../contract/crowds.ts';
import { cutOf, greaterThan, IN_CELL } from '../../../contract/members.ts';
import { radiusOf } from '../../../contract/spreads.ts';
import { areCrowdsRound } from '../../plan/crowds.ts';
import type { Strewn, SwarmSeen } from '../../plan/plan.ts';
import { DISCS, eyeFrom, ROOM, TOGETHER } from '../../plan/space.ts';
import { colourOfHeat } from './colours.ts';
import type { Lens } from './lens.ts';
import { type Room, roomFor } from './room.ts';
import { armsOf, crossingOf, SORTS, windingOf } from './spreads.ts';

/** So many bytes each of them takes. `members.wgsl` says what stands where. */
const BYTES = { swarm: 160, band: 80, cell: 48, eighth: 4 } as const;

/** Places are counted in steps of a grid that is so many times finer than the radius of a spread. */
const GRID = 2 ** 29;

/** What the chip needs to lay out the members that a picture shows. The brain names no more than there is room for. */
export class Laying {
  readonly swarms = roomFor(ROOM.swarms * BYTES.swarm);
  readonly bands = roomFor(ROOM.bands * BYTES.band);
  readonly cells = roomFor(ROOM.cells * BYTES.cell);
  /** Which members are laid out, 64 at a time: the cell, times 8, and which eighth of it. */
  readonly eighths = roomFor(ROOM.eighths * BYTES.eighth);
  /** How many of each are written, and how many bytes they take. */
  count = { swarms: 0, bands: 0, cells: 0, eighths: 0 };

  /** Writes the swarms, their bands and their cells in the place of the last ones. `width` is that of the view in metres. */
  take(things: readonly Strewn[], width: number, lens: Lens): void {
    let [swarms, bands, cells, eighths] = [0, 0, 0, 0];
    for (const thing of things) {
      for (const swarm of thing.swarms) {
        writeSwarm(this.swarms, swarms, swarm, thing.strength, width, lens);
        for (const [one, degrees] of swarm.rounds.entries()) {
          writeBand(this.bands, bands + one, thing, swarm, degrees, lens);
        }
        for (const [one, { members }] of swarm.cells.entries()) {
          writeCell(this.cells, cells + one, swarm, one, swarms, bands);
          for (let eighth = 0; eighth * TOGETHER < members; eighth += 1) {
            this.eighths.whole[eighths] = (cells + one) * 8 + eighth;
            eighths += 1;
          }
        }
        swarms += 1;
        bands += swarm.rounds.length;
        cells += swarm.cells.length;
      }
    }
    this.count = { swarms, bands, cells, eighths };
  }

  /** What is written, for each of the buffers. */
  get written(): Readonly<Record<keyof Laying['count'], Uint8Array<ArrayBuffer>>> {
    const { swarms, bands, cells, eighths } = this.count;
    return {
      swarms: this.swarms.bytes.subarray(0, swarms * BYTES.swarm),
      bands: this.bands.bytes.subarray(0, bands * BYTES.band),
      cells: this.cells.bytes.subarray(0, cells * BYTES.cell),
      eighths: this.eighths.bytes.subarray(0, eighths * BYTES.eighth),
    };
  }
}

function writeSwarm(
  into: Room,
  at: number,
  swarm: SwarmSeen,
  strength: number,
  width: number,
  lens: Lens,
): void {
  const start = (at * BYTES.swarm) / 4;
  const { spread, seed, each } = swarm.rule;
  const { law, ...crowd } = cutOf(swarm.rule);
  const radius = swarm.radius * width;
  const size = areCrowdsRound(swarm.rule) ? undefined : each.radius;
  // Its members grow with the swarm.
  const wide = (size?.most ?? 0) / radiusOf(spread);
  const arms = armsOf(spread);
  into.whole.set([SORTS[law.sort], seed], start);
  into.real.set(
    [
      crowd.count,
      each.light ? fallOf(each.light.watts, crowd).power : 0,
      law.sort === 'web' ? 0 : law.core,
      law.sort === 'disc' ? law.hole : 0,
      law.sort === 'disc' ? law.high : 0,
      law.sort === 'web' ? law.voids : 0,
      (lens.exposure * swarm.left * (each.light?.watts.most ?? 0)) / (4 * Math.PI * radius * radius),
      swarm.there,
      arms?.number ?? 0,
      arms ? windingOf(arms) : 0,
      arms?.strength ?? 0,
      crossingOf(spread),
      strength,
      wide,
    ],
    start + 2,
  );
  for (const [step, colour] of coloursOf(swarm.rule).entries()) into.real.set(colour, start + 16 + 4 * step);
  const { focus } = swarm;
  into.real.set(
    [
      size ? fallOf(size, crowd).power : 0,
      swarm.faintest,
      focus ? focus.away / swarm.radius : 0,
      focus ? swarm.radius / focus.deep : 0,
      swarm.radius,
      crowd.greatest,
    ],
    start + 32,
  );
  into.whole[start + 38] = size && swarm.rule.look !== DISCS ? 1 : 0;
  into.real[start + 39] = (wide / lens.perspective) * lens.reaches;
}

/** The colours of a swarm from its coolest member to its hottest, in even steps of 1 / kelvin. */
export function coloursOf({ each }: SwarmSeen['rule']) {
  const { least, most } = each.light?.kelvin ?? { least: 6000, most: 6000 };
  return [0, 1, 2, 3].map((step) => colourOfHeat(1 / (1 / least + (step / 3) * (1 / most - 1 / least))));
}

function writeBand(
  into: Room,
  at: number,
  thing: Strewn,
  swarm: SwarmSeen,
  degrees: number,
  lens: Lens,
): void {
  const start = (at * BYTES.band) / 4;
  const [sine, cosine] = [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
  const [x, y, z] = thing.axes;
  // The axes of the thing, turned about its own z, eastward.
  const axes = [
    [x[0] * cosine + y[0] * sine, x[1] * cosine + y[1] * sine, x[2] * cosine + y[2] * sine],
    [y[0] * cosine - x[0] * sine, y[1] * cosine - x[1] * sine, y[2] * cosine - x[2] * sine],
    z,
  ] as const;
  const eye = eyeFrom(axes, thing.at, swarm.radius, lens.perspective);
  // Only near ones need the grid. From further out, the steps to the far side would not fit into whole numbers.
  const steps = eye.map((along) => (Math.abs(along) < 2.9 ? Math.round(along * GRID) : 0));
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
  const start = (at * BYTES.cell) / 4;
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
