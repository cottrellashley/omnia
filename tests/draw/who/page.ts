import type { ExactDate } from '../../../contract/time/dates.ts';
import { openChip } from '../../../engine/gpu/chip.ts';
import { makeBufferPool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { numbersOf, SIGHT_BYTES, type Sight } from '../../../engine/plan/eye.ts';
import { TABLE_BYTES } from '../../../engine/plan/lives.ts';
import type { Plan, Spot, StaysSeen } from '../../../engine/plan/plan.ts';
import { PLACES } from '../../../engine/run/held.ts';
import { listsOfCrowds, ROWS_A_PIECE } from '../../../engine/stages/ground/crowds.ts';
import {
  makeBuildingPools,
  PIECES_A_SHELF,
  ROOM_FOR_FACES,
  SHELVES,
} from '../../../engine/stages/ground/faces.ts';
import { buildLamplight } from '../../../engine/stages/ground/lamplight.ts';
import { makeStanding } from '../../../engine/stages/ground/standing.ts';
import { type BlocksDrawn, buildWho, type SortDrawn } from '../../../engine/stages/ground/who.ts';
import { LAID } from '../../../kit/shaders/pieces.ts';
import { A_BLOCK } from '../../../kit/templates/crowd/chip.ts';
import code from './tell.wgsl?raw';

/** What a test can do with the page, from outside the browser. */
export interface WhoPage {
  /** Puts a page on the chip: its table, and the rows of its crowds, each as text in base 64. */
  hold(page: { readonly table: string; readonly rows: string }): void;
  /** Has the chip find who of that page is in a picture. */
  find(asked: Asked): Promise<readonly Found[]>;
  /**
   * Has the chip lay their light on the cover of that picture. Gives back the picture of the light, row by row from the top,
   * as text in base 64. It is so many pixels wide.
   */
  light(asked: Asked): Promise<{ readonly across: number; readonly light: string }>;
}

export interface Asked {
  readonly stays: StaysSeen;
  readonly date: ExactDate;
  readonly sight: Sight;
  readonly blocks: readonly Omit<BlocksDrawn, 'shelf'>[];
}

/** One who is there, as the shaders that draw it are told of it. */
export interface Found {
  readonly sort: number;
  readonly foot: Spot;
  readonly behind: number;
  readonly right: Spot;
  readonly chance: number;
  readonly ahead: Spot;
  readonly block: number;
  readonly ball: number;
  readonly up: Spot;
  readonly speed: number;
  /** The place right under it on level ground, which is what the cover is drawn on. Then how far it has come out. */
  readonly onLevel: Spot;
  readonly much: number;
  /** What it lays on the ground. */
  readonly lays: SortDrawn['lays'];
}

declare global {
  var who: WhoPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const { STORAGE, UNIFORM, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage;
const pool = (name: string, bytes: number, usage: GPUBufferUsageFlags = STORAGE, slots = 1) => {
  return makeBufferPool(chip, name, { slots, bytes, usage });
};
/** The page lies in the last slot that the engine has, and on the last pieces of the last shelf. The numbers there are highest. */
const [SLOT, SHELF] = [PLACES.stays - 1, SHELVES - 1];
const { inBlock: pieces } = ROOM_FOR_FACES;
const FIRST_PIECE = SHELVES * PIECES_A_SHELF - pieces;
const FIRST_ROW = (PIECES_A_SHELF - pieces) * ROWS_A_PIECE;
const [sight, stays] = [
  pool('sight', SIGHT_BYTES, UNIFORM),
  pool('stays', TABLE_BYTES, STORAGE, PLACES.stays),
];
const { faces } = makeBuildingPools(chip, 1);
const standing = makeStanding(chip, faces, 1);
const finder = await buildWho(chip, sight.at(0), listsOfCrowds({ stays }, standing), 1);
const lamplight = await buildLamplight(chip, sight.at(0), finder);

/** The shader that tells gives rows of 16 bytes: those of the moment, those of what is drawn, and five for each one. */
const MOST_SORTS = 32;
const [MOMENT_ROWS, DRAW_ROWS, ROWS_OF_ONE] = [1 + MOST_SORTS / 4, 2 * MOST_SORTS, 5];
const HEAD = MOMENT_ROWS + DRAW_ROWS;
const MOST = HEAD + ((pieces * ROWS_A_PIECE) / 2) * A_BLOCK * ROWS_OF_ONE;
const told = pool('told', MOST * 16, STORAGE | COPY_SRC);
const back = device.createBuffer({ size: MOST * 16, usage: COPY_DST | MAP_READ });
const telling = await device.createComputePipelineAsync({
  layout: 'auto',
  compute: { module: await buildShader(chip, 'tests/draw/who/tell.wgsl', code) },
});
const [goers, , moment] = finder.found as [GPUBufferBinding, GPUBufferBinding, GPUBufferBinding];
const group = device.createBindGroup({
  layout: telling.getBindGroupLayout(0),
  entries: [moment, { buffer: finder.draws }, goers, told.at(0)].map((resource, binding) => ({
    binding,
    resource,
  })),
});

globalThis.who = {
  hold(page) {
    stays.write(SLOT, bytesOf(page.table));
    faces.write(FIRST_PIECE, bytesOf(page.rows));
  },
  async find(asked) {
    const { sorts, work } = findIn(asked);
    const places = asked.blocks.reduce((sum, { many }) => sum + many * A_BLOCK, 0);
    const used = HEAD + places * ROWS_OF_ONE;
    const pass = work.beginComputePass();
    pass.setPipeline(telling);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(used / 64));
    pass.end();
    work.copyBufferToBuffer(told.buffer, 0, back, 0, used * 16);
    device.queue.submit([work.finish()]);
    await back.mapAsync(GPUMapMode.READ, 0, used * 16);
    const view = new DataView(back.getMappedRange(0, used * 16).slice(0));
    back.unmap();
    const whole = (row: number, at: number) => view.getUint32(16 * row + 4 * at, true);
    const small = (row: number, at: number) => view.getFloat32(16 * row + 4 * at, true);
    const spot = (row: number): Spot => [small(row, 0), small(row, 1), small(row, 2)];
    return sorts.flatMap(({ sort, lays }) => {
      const begins = whole(1 + Math.floor(sort / 4), sort % 4);
      const [many, laid] = [sort, MOST_SORTS + sort].map((draw) => whole(MOMENT_ROWS + draw, 1)) as [
        number,
        number,
      ];
      if (laid !== (lays ? many : 0)) throw new Error('Not every one has its foam or its light.');
      return Array.from({ length: many }, (_, at): Found => {
        const row = HEAD + (begins + at) * ROWS_OF_ONE;
        return {
          sort,
          foot: spot(row),
          behind: small(row, 3),
          right: spot(row + 1),
          chance: whole(row + 1, 3),
          ahead: spot(row + 2),
          block: 2 * (whole(row + 2, 3) % 2 ** 22) - SHELF * PIECES_A_SHELF * ROWS_A_PIECE - FIRST_ROW,
          ball: Math.floor(whole(row + 2, 3) / 2 ** 22),
          up: spot(row + 3),
          speed: small(row + 3, 3),
          onLevel: spot(row + 4),
          much: small(row + 4, 3),
          lays,
        };
      });
    });
  },
  async light(asked) {
    const { pixels } = asked.sight;
    const [across, down] = pixels.map((many) => Math.ceil(many * LAID.reaches) + 1) as [number, number];
    const picture = device.createTexture({
      size: [across, down],
      format: LAID.formats[2],
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    });
    const { sorts, work } = findIn(asked);
    lamplight.take(sorts, 1, pixels);
    lamplight.onto(picture.createView());
    const { colorAttachments } = lamplight.pass.onto(picture.createView());
    const [onto] = [...colorAttachments] as [GPURenderPassColorAttachment];
    const pass = work.beginRenderPass({ colorAttachments: [{ ...onto, loadOp: 'clear' }] });
    lamplight.pass.draw(pass);
    pass.end();
    // A row of a picture that is copied takes a whole number of 256 bytes.
    const bytesPerRow = 256 * Math.ceil((2 * across) / 256);
    const copy = device.createBuffer({ size: bytesPerRow * down, usage: COPY_DST | MAP_READ });
    work.copyTextureToBuffer({ texture: picture }, { buffer: copy, bytesPerRow }, [across, down]);
    device.queue.submit([work.finish()]);
    await copy.mapAsync(GPUMapMode.READ);
    const all = new Uint8Array(copy.getMappedRange());
    const light = Uint8Array.from({ length: across * down }, (_, at) => {
      return all[Math.floor(at / across) * bytesPerRow + 2 * (at % across)] as number;
    });
    return { across, light: btoa(Array.from(light, (one) => String.fromCharCode(one)).join('')) };
  },
};

/** Begins the work of a picture with the pass that finds who is in it. */
function findIn({ stays: seenOf, date, sight: seen, blocks }: Asked) {
  sight.write(0, numbersOf(seen));
  standing.take({ stays: [seenOf], things: [{ thing: seenOf.of }] } as unknown as Plan, {
    stays: () => SLOT,
    faces: () => ({ first: FIRST_PIECE, pieces, seen: 0, all: 0, onRoofs: { seen: 0, all: 0 }, high: 0 }),
  });
  const onShelf = blocks.map((some) => ({ ...some, shelf: SHELF, first: FIRST_ROW + some.first }));
  const sorts = finder.take(onShelf, date, seenOf.metre * seen.pixels[1]);
  const work = device.createCommandEncoder();
  const pass = work.beginComputePass();
  finder.pass.work(pass);
  pass.end();
  return { sorts, work };
}

function bytesOf(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
}
