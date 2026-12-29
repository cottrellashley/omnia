import { type ExactDate, SECONDS_A_DAY } from '../../../contract/time/dates.ts';
import { AXLE, CROWDS as SORTS, type SortOfCrowd, sizeOfSort } from '../../../kit/looks/crowds.ts';
import { CROWDS, EYE, FILES, LIVES, WAYS } from '../../../kit/shaders/pieces.ts';
import { A_BLOCK } from '../../../kit/templates/crowd/chip.ts';
import { shareOfDay } from '../../../kit/templates/crowd/goers.ts';
import { modelsForChip } from '../../../kit/templates/crowd/models.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { WorkPass } from '../../gpu/passes.ts';
import { makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { CrowdLists, Drawn } from './crowds.ts';
import { PIECES_A_SHELF, SHELVES } from './faces.ts';
import code from './who.wgsl?raw';

/*
 * Who stands or goes along a line, and where. For each picture the chip works that out anew, and lists those that lie in
 * it. So a date costs a few bytes, however many there are, and nobody keeps account of them.
 */

/** Some blocks of one sort on a page. The first of them is counted in rows on its shelf, two for each block. */
export interface BlocksDrawn extends Drawn {
  readonly sort: number;
}

/** A sort that may be in the picture, by its place in CROWDS. */
export interface SortDrawn {
  readonly sort: number;
  /** Which of its three shapes it is drawn with: 0 is close by, 1 in a street, and 2 from afar. */
  readonly far: 0 | 1 | 2;
  /** What it lays on the ground: foam behind it on the water, or light by night. */
  readonly lays: 'foam' | 'light' | undefined;
  /** The shelves that its blocks stand on. */
  readonly shelves: readonly number[];
}

export interface Who {
  /** Finds who is in the picture. It runs before anything of theirs is drawn. */
  readonly pass: WorkPass;
  /** Who is there, the shapes of all sorts, and the moment. Every shader that draws them binds these, in this order. */
  readonly found: readonly GPUBufferBinding[];
  /** What the chip is told to draw of each sort. How many of it there are it finds itself. */
  readonly draws: GPUBuffer;
  /** What a shader is told of one shelf, as `Shelf` in the kit has it. */
  shelf(shelf: number): GPUBufferBinding;
  /** Where in there a sort has its place, and where that does which it lays on the ground. */
  placeOf(sort: number, what: 'shape' | 'laid'): number;
  /** Takes the blocks of each page. A metre of theirs is so many pixels long in the picture. */
  take(blocks: readonly BlocksDrawn[], date: ExactDate, metre: number): readonly SortDrawn[];
}

/**
 * From so many pixels on one of them is drawn as close by, unless its sort says otherwise, and as in a street. A smaller one
 * has its simplest shape.
 */
const [CLOSE_BY, IN_A_STREET] = [48, 9];
/** There is room for so many blocks in a picture. Where a place has more, the smallest things are left out. */
const MOST_BLOCKS = 8192;
/** The shader can tell of so many sorts where each begins. */
const MOST_SORTS = 64;
/** One group of the shader looks at so many places in blocks. */
const GROUP = 64;
/** What the shader keeps of one who is there, and what it is told of each sort that it draws and of each shelf, in bytes. */
const [BYTES_A_GOER, BYTES_A_DRAW, BYTES_OF_SHELF] = [80, 16, 16];

/** The sheet of foam behind a boat bends in so many `pieces`. */
export async function buildWho(
  chip: Chip,
  sight: GPUBufferBinding,
  { constants, onShelves }: CrowdLists,
  pieces: number,
): Promise<Who> {
  if (SORTS.length > MOST_SORTS)
    throw new Error(`The ground can show ${MOST_SORTS} sorts of crowds at most.`);
  const { device } = chip;
  /** So many rows a shelf has room for. */
  const rowsAShelf = PIECES_A_SHELF * constants.ROWS_A_PIECE;
  const { STORAGE, UNIFORM, INDIRECT } = GPUBufferUsage;
  const pool = (name: string, bytes: number, usage: GPUBufferUsageFlags) => {
    return makeBufferPool(chip, name, { slots: 1, bytes, usage });
  };
  // Pictures go on while all of these are made.
  const { rows, most } = await modelsForChip(() => new Promise((go) => setTimeout(go)));
  const models = pool('shapes of boats, cars and people', rows.length, STORAGE);
  models.write(0, rows);
  const moment = pool('the moment of the day', 16 + MOST_SORTS / 4 + 4 * MOST_SORTS, UNIFORM);
  const blocks = pool('blocks of boats, cars and people', 4 * MOST_BLOCKS, STORAGE);
  const goers = pool('boats, cars and people in the picture', MOST_BLOCKS * A_BLOCK * BYTES_A_GOER, STORAGE);
  const draws = pool('how many of each sort are drawn', 2 * MOST_SORTS * BYTES_A_DRAW, STORAGE | INDIRECT);
  const file = 'engine/stages/ground/who.wgsl';
  const finds = await device.createComputePipelineAsync({
    label: 'who is in the picture',
    layout: 'auto',
    compute: {
      module: await buildShader(chip, file, code, EYE, LIVES, CROWDS, WAYS, FILES),
      constants: { ...constants, AXLE, SECONDS_A_DAY },
    },
  });
  const shelves = makeBufferPool(chip, 'shelves of boats, cars and people', {
    slots: SHELVES,
    bytes: BYTES_OF_SHELF,
    usage: UNIFORM,
  });
  const all = [models, moment, blocks, goers, draws].map((pool) => pool.at(0));
  const reads = onShelves((lists, shelf) => {
    const resources = [sight, ...lists, ...all, shelves.at(shelf)];
    const entries = resources.map((resource, binding) => ({ binding, resource }));
    return device.createBindGroup({ layout: finds.getBindGroupLayout(0), entries });
  });

  const firstRows = new Uint32Array(MOST_BLOCKS);
  /** The shelves that anybody of the picture stands on, each with how many blocks there are to look through. */
  let turns: readonly { readonly shelf: number; readonly many: number }[] = [];
  return {
    pass: {
      name: 'who is there',
      isNeeded: () => turns.length > 0,
      work(pass) {
        pass.setPipeline(finds);
        const groups = reads();
        for (const { shelf, many } of turns) {
          pass.setBindGroup(0, groups[shelf] as GPUBindGroup);
          pass.dispatchWorkgroups(Math.ceil((many * A_BLOCK) / GROUP));
        }
      },
    },
    found: [goers.at(0), models.at(0), moment.at(0)],
    draws: draws.buffer,
    shelf: (shelf) => shelves.at(shelf),
    placeOf: (sort, what) => (sort + (what === 'laid' ? MOST_SORTS : 0)) * BYTES_A_DRAW,
    take(all, date, metre) {
      const far = SORTS.map((sort) => howFar(sort, metre));
      const begins = new Uint32Array(MOST_SORTS);
      const told = new Uint32Array((2 * MOST_SORTS * BYTES_A_DRAW) / 4);
      const sorts = [...Map.groupBy(all, ({ sort }) => sort)].sort(
        ([one], [other]) => size(other) - size(one),
      );
      const drawn: BlocksDrawn[] = [];
      let count = 0;
      for (const [sort, own] of sorts) {
        begins[sort] = count * A_BLOCK;
        for (const some of own) {
          const fit = Math.min(some.many, MOST_BLOCKS - count);
          if (fit > 0) drawn.push({ ...some, many: fit });
          count += fit;
        }
        // So many corners for each of them, how many of them there are, and the first corner, which tells the sort.
        const corners = 6 * (most[sort]?.[far[sort] as 0 | 1 | 2] ?? 0);
        told.set([corners, 0, sort * 2 ** 16], 4 * sort);
        const laid = laysOf(sort) === 'light' ? 6 : 6 * pieces;
        told.set([laid, 0, sort * 2 ** 16], 4 * (MOST_SORTS + sort));
      }
      turns = turnsOf(drawn);
      reads();
      if (count === 0) return [];
      // Two bits for each sort, and those of 16 sorts in one number.
      const together = Array.from({ length: MOST_SORTS / 16 }, (_, at) => {
        return far.slice(16 * at, 16 * at + 16).reduce<number>((sum, far, sort) => sum + far * 4 ** sort, 0);
      });
      moment.write(0, Uint32Array.of(shareOfDay(date), 0, 0, 0, ...together, ...begins));
      blocks.write(0, firstRows.subarray(0, count));
      draws.write(0, told);
      return sorts.map(([sort, own]) => {
        const on = [...new Set(own.map(({ shelf }) => shelf))];
        return { sort, far: far[sort] as 0 | 1 | 2, lays: laysOf(sort), shelves: on };
      });
    },
  };

  /** Lists the blocks of each shelf after those of another, because the chip looks through one shelf at a time. */
  function turnsOf(drawn: readonly BlocksDrawn[]): typeof turns {
    let count = 0;
    return [...Map.groupBy(drawn, ({ shelf }) => shelf)].map(([shelf, own]) => {
      const begins = count;
      for (const { first, many } of own) {
        for (let at = 0; at < many; at += 1) firstRows[count + at] = first + 2 * at;
        count += many;
      }
      shelves.write(shelf, Uint32Array.of(begins, count - begins, shelf * rowsAShelf, 0));
      return { shelf, many: count - begins };
    });
  }
}

/** What one of a sort lays on the ground. The chip counts one such thing for each, so no sort may have both. */
function laysOf(sort: number): SortDrawn['lays'] {
  const { foam = 0, light } = SORTS[sort] as SortOfCrowd;
  if (light) return 'light';
  return foam > 0 ? 'foam' : undefined;
}

/** How large a sort is, by its place in CROWDS, in metres. */
function size(sort: number): number {
  return sizeOfSort(SORTS[sort] as SortOfCrowd);
}

/** Which of its three shapes a sort is drawn with, from close by to afar. */
function howFar({ measures, closeFrom = CLOSE_BY }: SortOfCrowd, metre: number): 0 | 1 | 2 {
  const pixels = measures === 'its own' ? 0 : Math.max(...measures) * metre;
  if (pixels >= closeFrom) return 0;
  return pixels >= IN_A_STREET ? 1 : 2;
}
