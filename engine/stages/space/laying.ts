import { fallOf } from '../../../contract/crowds.ts';
import { coverAtHalf, lawOf } from '../../../contract/laws.ts';
import { cutOf, greaterThan, IN_CELL } from '../../../contract/members.ts';
import { radiusOf } from '../../../contract/spreads.ts';
import { areCrowdsRound, makesWay } from '../../plan/crowds.ts';
import { SIGHT_BYTES } from '../../plan/eye.ts';
import type { CatalogueSeen, CloudSeen, Strewn, SwarmSeen } from '../../plan/plan.ts';
import { DISCS, eyeFrom, ROOM, TOGETHER } from '../../plan/space.ts';
import { colourOfHeat } from './colours.ts';
import type { Lens } from './lens.ts';
import { type Room, roomFor } from './room.ts';
import { armsOf, crossingOf, LISTED, SORTS, windingOf } from './spreads.ts';

/** So many bytes each of them takes. `members.wgsl` says what stands where. */
const BYTES = { swarm: 192, band: 80, cell: 48, eighth: 4 } as const;

/** What a picture lays out at most. A catalogue goes in as one more swarm that is one band, and has room of its own. */
export const LAID = {
  swarms: ROOM.swarms + 1,
  bands: ROOM.bands + 1,
  cells: ROOM.cells + ROOM.listed / IN_CELL,
  eighths: ROOM.eighths + ROOM.listed / TOGETHER,
} as const;

/** Places are counted in steps of a grid that is so many times finer than the radius of a spread. */
const GRID = 2 ** 29;

/** What the chip needs to lay out the members that a picture shows. The brain names no more than there is room for. */
export class Laying {
  readonly swarms = roomFor(LAID.swarms * BYTES.swarm);
  readonly bands = roomFor(LAID.bands * BYTES.band);
  readonly cells = roomFor(LAID.cells * BYTES.cell);
  /** Which members are laid out, 64 at a time: the cell, times 8, and which eighth of it. */
  readonly eighths = roomFor(LAID.eighths * BYTES.eighth);
  /** How many of each are written, and how many bytes they take. */
  count = { swarms: 0, bands: 0, cells: 0, eighths: 0 };

  /** Writes the swarms, their bands and their cells in the place of the last ones. `width` is that of the view in metres. */
  take(things: readonly Strewn[], width: number, lens: Lens, catalogue?: CatalogueSeen): void {
    let [swarms, bands, cells, eighths] = [0, 0, 0, 0];
    for (const thing of things) {
      const dust = dustOf(thing);
      for (const swarm of thing.swarms) {
        const veil = 'web' in swarm.rule.spread || swarm.rule.look === DISCS ? undefined : dust;
        writeSwarm(this.swarms, swarms, swarm, thing.strength, width, lens, veil);
        if (catalogue && makesWay(swarm.rule)) writeWay(this.swarms, swarms, swarm, catalogue, lens);
        for (const [one, degrees] of swarm.rounds.entries()) {
          writeBand(this.bands, bands + one, thing, swarm, degrees, lens, veil);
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
    if (catalogue) {
      const { count, radius } = catalogue;
      writeListed(this.swarms, swarms, catalogue, width, lens);
      writeBand(this.bands, bands, catalogue, { radius, arms: 0 }, 0, lens);
      for (let first = 0; first < count; first += TOGETHER) {
        if (first % IN_CELL === 0) writeRow(this.cells, cells + first / IN_CELL, first, swarms, bands);
        this.eighths.whole[eighths] =
          (cells + Math.floor(first / IN_CELL)) * 8 + (first % IN_CELL) / TOGETHER;
        eighths += 1;
      }
      swarms += 1;
      bands += 1;
      cells += Math.ceil(count / IN_CELL);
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

/** The broad dust disc and its co-spatial lanes. Use the same column law as the glow.
 * The point shader reads the smooth column. Fine ragged structure stays in the volume. */
function dustOf({ clouds, strength }: Strewn) {
  const dust = clouds.flatMap(({ rule, radius, there, arms }: CloudSeen) => {
    const { spread, dims } = rule;
    if (!dims || !('disc' in spread) || spread.disc.hole || rule.light) return [];
    const law = lawOf(spread);
    if (law.sort !== 'disc') return [];
    const { high, core } = law;
    const depth = (-Math.log1p(-dims) * strength * there * (core ** 2 || 1)) / (Math.PI * coverAtHalf(law));
    return [{ radius, core, high, depth, arms, spiral: spread.disc.arms, crossing: crossingOf(spread) }];
  });
  const broad = dust.find((layer) => !layer.spiral);
  if (!broad) return;
  const lane = dust.find(
    (layer) => layer.spiral && layer.radius === broad.radius && layer.core === broad.core,
  );
  return { broad, lane };
}

type Dust = ReturnType<typeof dustOf>;

function writeSwarm(
  into: Room,
  at: number,
  swarm: SwarmSeen,
  strength: number,
  width: number,
  lens: Lens,
  dust: Dust,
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
      law.sort === 'web' ? (swarm.gathering ?? 1) : law.core,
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
  const layers = dust
    ? [dust.broad.depth, dust.broad.high, dust.lane?.depth ?? 0, dust.lane?.high ?? 0]
    : undefined;
  for (const [step, colour] of coloursOf(swarm.rule).entries()) {
    into.real.set(colour, start + 16 + 4 * step);
    into.real[start + 19 + 4 * step] = layers?.[step] ?? 0;
  }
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
  // Only a crowd gives way to its constituents. Other soft lights keep shining when seen up close.
  into.whole[start + 38] = !size ? 0 : each.is === 'crowd' ? 1 : swarm.rule.look === DISCS ? 0 : 2;
  into.real[start + 39] = (wide / lens.perspective) * lens.reaches;
  into.real.set(NO_WAY, start + 40);
  if (dust) {
    into.real[start + 45] = dust.lane?.spiral?.strength ?? 0;
    into.real[start + 46] = swarm.radius / dust.broad.radius;
    into.real[start + 47] = dust.broad.core;
  }
}

/** What says that nobody makes way for a catalogue, and that no time has gone by. */
const NO_WAY = [0, 0, 0, 0, 0, 0, 0, 0];

/** Says how much the members of a swarm make way for the lights of a catalogue, and from where those are counted. */
function writeWay(
  into: Room,
  at: number,
  { radius, left }: SwarmSeen,
  { at: [right, up, toward], least, strength }: CatalogueSeen,
  { exposure, perspective }: Lens,
): void {
  const start = (at * BYTES.swarm) / 4;
  const middle = [right, up, toward - 1 / perspective].map((along) => along / radius);
  into.real.set([...middle, exposure * left * least, strength], start + 40);
}

/** Writes a catalogue as a swarm. What a rule would say of its members stays 0, because each of them has a row. */
function writeListed(
  into: Room,
  at: number,
  { count, watts, left, faintest, radius, strength, since }: CatalogueSeen,
  width: number,
  { exposure }: Lens,
): void {
  const start = (at * BYTES.swarm) / 4;
  into.whole.fill(0, start, start + BYTES.swarm / 4);
  into.whole[start] = LISTED;
  into.real[start + 2] = count;
  into.real[start + 8] = (exposure * left * watts) / (4 * Math.PI * (radius * width) ** 2);
  into.real[start + 14] = strength;
  into.real[start + 33] = faintest;
  into.real[start + 36] = radius;
  into.real[start + 45] = since;
}

/** The colours of a swarm from its coolest member to its hottest, in even steps of 1 / kelvin. */
export function coloursOf({ each }: SwarmSeen['rule']) {
  const { least, most } = each.light?.kelvin ?? { least: 6000, most: 6000 };
  return [0, 1, 2, 3].map((step) => colourOfHeat(1 / (1 / least + (step / 3) * (1 / most - 1 / least))));
}

function writeBand(
  into: Room,
  at: number,
  thing: Pick<Strewn, 'at' | 'axes'>,
  swarm: Pick<SwarmSeen, 'radius' | 'arms'>,
  degrees: number,
  lens: Lens,
  dust?: Dust,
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
  const lane = dust?.lane;
  into.real[start + 7] = lane?.spiral?.number ?? 0;
  into.real[start + 11] = lane ? (lane.arms - degrees) / 360 : 0;
  into.real[start + 15] = lane?.spiral ? windingOf(lane.spiral) : 0;
  into.real[start + 19] = lane?.crossing ?? 0;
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

/** The lights of a catalogue from one of them on, as many as a cell holds. Each has a row, so nothing is thrown for them. */
function writeRow(into: Room, at: number, first: number, ofSwarm: number, band: number): void {
  const start = (at * BYTES.cell) / 4;
  into.whole.fill(0, start, start + BYTES.cell / 4);
  into.whole[start + 7] = band;
  into.real.set([first, 1], start + 8);
  into.whole[start + 10] = ofSwarm;
}

const TABLES = ['swarms', 'bands', 'cells', 'eighths'] as const;

/** Compare the exact words sent to the two compute passes. The lens contributes only the number of eighths.
 * The immutable catalogue page is checked separately. The bodies use the buffer after the last possible member.
 * An interrupted picture has no reusable result until a pass has actually been recorded. */
export class LastLayout {
  private readonly tables = new Laying();
  private readonly eye = new Float32Array(SIGHT_BYTES / 4);
  private ready = false;

  drawn() {
    this.ready = true;
  }

  changed(laying: Laying, eye: Float32Array, anotherPage: boolean): boolean {
    if (this.ready && !anotherPage && this.same(laying, eye)) return false;
    this.ready = false;
    this.eye.set(eye);
    this.tables.count = { ...laying.count };
    const { written } = laying;
    for (const name of TABLES) this.tables[name].bytes.set(written[name]);
    return true;
  }

  private same(laying: Laying, eye: Float32Array): boolean {
    for (let i = 0; i < this.eye.length; i++) if (!Object.is(this.eye[i], eye[i])) return false;
    const { written } = laying;
    for (const name of TABLES) {
      if (laying.count[name] !== this.tables.count[name]) return false;
      const a = this.tables[name].whole;
      const b = laying[name].whole;
      for (let i = 0; i < written[name].byteLength / 4; i++) if (a[i] !== b[i]) return false;
    }
    return true;
  }
}
