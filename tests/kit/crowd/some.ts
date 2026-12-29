import { NO_MODEL, STAY_BYTES } from '../../../contract/lives.ts';
import type { Offset } from '../../../contract/plane.ts';
import {
  bytesOfStretch,
  bytesOfTrees,
  type Stretch,
  type TreeStood,
} from '../../../kit/templates/crowd/packed.ts';
import type { randomWholes } from '../../random.ts';

/* Trees and stretches of lines by chance, on the steps that a page has, so that they come back as they are. */

type Random = ReturnType<typeof randomWholes>;

export function someTrees(random: Random): readonly TreeStood[] {
  return Array.from({ length: random(1, 60) }, () => ({
    at: [random(-360, 361) / 4, random(-360, 361) / 4] as const,
    up: random(-60, 61) / 4,
    high: random(1, 160) / 4,
    wide: random(1, 100) / 4,
  }));
}

/** Plants that are lower than 2 m. */
export function someLow(random: Random): readonly TreeStood[] {
  return Array.from({ length: random(1, 60) }, () => ({
    at: [random(-1450, 1451) / 64, random(-1450, 1451) / 64] as const,
    up: random(-300, 301) / 64,
    high: random(1, 128) / 64,
    wide: random(1, 160) / 64,
  }));
}

/** A stretch of a line that is up to 5 km long. */
export function someStretch(random: Random): Stretch {
  const corners = [{ at: [random(-900, 901) / 16, random(-900, 901) / 16] as Offset, up: 0 }];
  for (let more = random(1, 23); more > 0; more -= 1) {
    const [right, ahead] = (corners.at(-1) as (typeof corners)[0]).at;
    const step = () => (random(0, 2) ? 1 : -1) * random(16, 500);
    corners.push({ at: [right + step() / 16, ahead + step() / 16], up: random(-80, 81) / 16 });
  }
  // Some of them tell how the line runs on at one of their ends, or at both.
  const steps = Math.floor(lengthOf(corners.map(({ at }) => at)) * 16);
  const lead = random(0, 2) ? 0 : random(0, Math.ceil(steps / 3));
  const own = random(0, 2) ? steps - lead : random(Math.ceil(steps / 3), steps - lead + 1);
  const long = own + random(0, 40_000);
  return {
    long: long / 16,
    begins: random(0, long - own + 1) / 16,
    own: own / 16,
    lead: lead / 16,
    rounds: random(0, 3) ? random(1, 900) : 0,
    isRound: random(0, 2) === 1,
    chance: random(0, 256),
    files: Array.from({ length: random(1, 4) }, () => ({
      aside: random(-160, 161) / 16,
      many: random(1, 200),
    })),
    corners,
  };
}

export function lengthOf(line: readonly Offset[]): number {
  return line.slice(1).reduce((sum, [right, ahead], at) => {
    const [x, y] = line[at] as Offset;
    return sum + Math.hypot(right - x, ahead - y);
  }, 0);
}

/** Some of a crowd on a page made by hand. */
export interface OnPage {
  /** What they are, by their place in CROWDS. */
  readonly look: number;
  /** In metres over the height that the page counts from. */
  readonly ground: number;
  readonly some: readonly TreeStood[] | Stretch;
  /** Which of every four in a file are not there, as four bits. */
  readonly out?: number;
}

/**
 * A page as `contract/lives.ts` has it, as far as crowds rest on it. All of them stand at one corner of its tile, from the
 * first of its dates on for good.
 */
export function pageOf(all: readonly OnPage[]) {
  const table = new Uint8Array(all.length * STAY_BYTES);
  const into = new DataView(table.buffer);
  for (const [row, { look, ground, out = 0 }] of all.entries()) {
    const from = row * STAY_BYTES;
    into.setUint16(from + 2, 0xffff, true);
    table[from + 7] = NO_MODEL;
    into.setFloat32(from + 16, 1e30, true);
    // Each counts as large as anything can, so whether it is drawn rests on the picture alone.
    table[from + 22] = 0xff;
    into.setUint32(from + 24, Math.round(ground * 512) + look * 2 ** 24, true);
    table[from + 28] = out;
  }
  const shapes = all.flatMap(({ some }) => [
    ...('files' in some ? bytesOfStretch(some) : bytesOfTrees(some)),
  ]);
  return { table, shapes: Uint8Array.from(shapes) };
}
