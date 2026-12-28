import { FACES_A_PAGE } from '../../../contract/lives.ts';
import { piecesOfBuildings } from '../../../kit/looks/buildings.ts';
import {
  COVER,
  DEPTH_FORMAT,
  DRAWN,
  EDGES,
  EYE,
  FACES_OF_BUILDINGS,
  FILLED,
  FILLED_FORMATS,
  LAID,
  LIVES,
  NOISE,
  SHADE,
  SHADE_FORMAT,
  STRIPES,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Sight } from '../../plan/eye.ts';
import { StaysNumbers, type TablesHeld } from '../../plan/lives.ts';
import type { Plan } from '../../plan/plan.ts';
import buildingsCode from './buildings.wgsl?raw';
import castsCode from './casts.wgsl?raw';
import type { BuildingPools, FacesHeld } from './faces.ts';
import type { CoverPictures } from './land.ts';

/* The Ground stage, close to the ground: the buildings that stand there. It fills the shared picture. */

export interface GroundStage {
  /** Takes in what stands on the ground in a plan. It is drawn until the next plan comes. */
  take(plan: Plan, held: TablesHeld & FacesHeld, pixels: Sight['pixels']): void;
  /** Reads what covers the ground from these pictures from now on. */
  over(cover: CoverPictures): void;
  draw(pass: GPURenderPassEncoder): void;
  /**
   * How far the lowest and the highest of all buildings of that plan lie over the ground in the middle of the picture, in
   * widths, or nothing where there are none.
   */
  readonly between: readonly [low: number, high: number] | undefined;
  /** Draws them as the lamp sees them. */
  shade(pass: GPURenderPassEncoder): void;
}

/** One page of the picture: the slot that its faces stand in, and how many of them there are. */
interface PageDrawn {
  readonly slot: number;
  readonly seen: number;
  readonly all: number;
}

/**
 * Walls show what stands out of them from where a pixel of the picture is as small as this, in metres. A wall never has
 * smaller pixels than the picture has. They begin to show it a little later (`close_to`), so nothing changes at once.
 */
const CLOSE = 0.07;

const ROUND_AGAIN = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const SMOOTH = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;

/** `pens` is how many lines of the pen go into the short side of a picture. */
export async function buildGround(
  chip: Chip,
  sight: GPUBufferBinding,
  { stays, faces, solids }: BuildingPools & { readonly stays: BufferPool },
  most: number,
  shade: GPUBufferBinding,
  [brick]: readonly GPUTexture[],
  pens: number,
): Promise<GroundStage> {
  const { device } = chip;
  const usage = GPUBufferUsage.STORAGE;
  const numbers = new StaysNumbers(most);
  const slots = stays.slots.count;
  const pages = makeBufferPool(chip, 'pages of stays', { slots: 1, bytes: numbers.rows.bytes, usage });
  const pageOfSlot = makeBufferPool(chip, 'page of each slot', { slots: 1, bytes: 4 * slots, usage });
  const file = 'engine/stages/ground/buildings.wgsl';
  const kit = [EYE, FILLED, EDGES, DRAWN, SHADE, LIVES, LAID, COVER, FACES_OF_BUILDINGS, STRIPES, NOISE];
  const pieces = [...kit, ...piecesOfBuildings()];
  const [module, casting] = await Promise.all([
    buildShader(chip, file, buildingsCode, ...pieces),
    buildShader(chip, 'engine/stages/ground/casts.wgsl', castsCode, SHADE, LIVES, FACES_OF_BUILDINGS),
  ]);
  const constants = { FACES_A_SLOT: FACES_A_PAGE };
  const seenFrom = (isClose: boolean) => {
    const known = { ...constants, CLOSE: isClose ? 1 : 0, PENS: pens };
    return device.createRenderPipelineAsync({
      label: isClose ? 'buildings close by' : 'buildings',
      layout: 'auto',
      vertex: { module, constants: known },
      fragment: { module, constants: known, targets: FILLED_FORMATS.map((format) => ({ format })) },
      primitive: { topology: 'triangle-strip', cullMode: 'back' },
      depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
    });
  };
  const [far, close, casts] = await Promise.all([
    seenFrom(false),
    seenFrom(true),
    // A roof that the eye never sees may be left out. Then the lamp meets a wall from behind, and that has to count.
    device.createRenderPipelineAsync({
      label: 'shadows of buildings',
      layout: 'auto',
      vertex: { module: casting, constants },
      primitive: { topology: 'triangle-strip', cullMode: 'none' },
      depthStencil: { format: SHADE_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
    }),
  ]);
  const whole = ({ buffer }: BufferPool) => ({ buffer });
  const reading = (from: GPURenderPipeline, ...lists: readonly GPUBindingResource[]) => {
    const entries = lists.map((resource, binding) => ({ binding, resource }));
    return device.createBindGroup({ layout: from.getBindGroupLayout(0), entries });
  };
  const ofPages = [pages.at(0), pageOfSlot.at(0)];
  const patterns = [device.createSampler({ ...ROUND_AGAIN, ...SMOOTH }), (brick as GPUTexture).createView()];
  const lists = [whole(stays), whole(solids), whole(faces), ...ofPages, ...patterns, shade];
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  let forms: readonly { readonly pipeline: GPURenderPipeline; readonly reads: GPUBindGroup }[] = [];
  const readsToCast = reading(casts, shade, whole(stays), whole(faces), ...ofPages);
  const rowOfSlot = new Uint32Array(slots);
  let drawn: readonly PageDrawn[] = [];
  let isClose = false;
  let heights: GroundStage['between'];
  return {
    get between() {
      return heights;
    },
    take(plan, held, pixels) {
      numbers.take(plan, held);
      const metre = plan.stays[0]?.metre ?? 0;
      isClose = 1 / (metre * Math.min(...pixels)) < CLOSE;
      heights = undefined;
      const middle = plan.things.find(({ thing }) => thing === plan.centre?.thing)?.at ?? [0, 0, 0];
      /** How far the ground in the middle of the picture lies from the middle of the body. */
      const ground = Math.hypot(...middle);
      drawn = plan.stays.flatMap(({ of, metre, risen, pages }) => {
        return pages.flatMap(({ page, radius }): PageDrawn[] => {
          const [slot, row, faces] = [held.stays(page), numbers.rowOf(page), held.faces(page)];
          if (slot === undefined || row === undefined || !faces) return [];
          rowOfSlot[slot] = row;
          if (of === plan.centre?.thing && faces.all > 0) {
            const [low, high] = [radius - ground, radius - ground + faces.high * metre * risen];
            heights = heights ? [Math.min(heights[0], low), Math.max(heights[1], high)] : [low, high];
          }
          return [{ slot, seen: faces.seen, all: faces.all }];
        });
      });
      if (drawn.length === 0) return;
      pages.write(0, numbers.rows.written);
      pageOfSlot.write(0, rowOfSlot);
    },
    over({ colours, rest }) {
      forms = [far, close].map((pipeline) => {
        return { pipeline, reads: reading(pipeline, sight, ...lists, colours, rest, between) };
      });
    },
    draw(pass) {
      const form = forms[isClose ? 1 : 0];
      if (drawn.length === 0 || !form) return;
      pass.setPipeline(form.pipeline);
      pass.setBindGroup(0, form.reads);
      for (const { slot, seen } of drawn) if (seen > 0) pass.draw(4, seen, 0, slot * FACES_A_PAGE);
    },
    shade(pass) {
      pass.setPipeline(casts);
      pass.setBindGroup(0, readsToCast);
      for (const { slot, all } of drawn) if (all > 0) pass.draw(4, all, 0, slot * FACES_A_PAGE);
    },
  };
}
