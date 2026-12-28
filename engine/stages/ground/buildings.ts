import { FACES_A_PAGE } from '../../../contract/lives.ts';
import { piecesOfBuildings } from '../../../kit/looks/buildings.ts';
import {
  DEPTH_FORMAT,
  EYE,
  FACES_OF_BUILDINGS,
  FILLED,
  FILLED_FORMATS,
  LIVES,
  NOISE,
  STRIPES,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import { StaysNumbers, type TablesHeld } from '../../plan/lives.ts';
import type { Plan } from '../../plan/plan.ts';
import buildingsCode from './buildings.wgsl?raw';
import type { BuildingPools, FacesHeld } from './faces.ts';

/* The Ground stage, close to the ground: the buildings that stand there. It fills the shared picture. */

export interface GroundStage {
  /** Takes in what stands on the ground in a plan. It is drawn until the next plan comes. */
  take(plan: Plan, held: TablesHeld & FacesHeld): void;
  draw(pass: GPURenderPassEncoder): void;
}

/** One page of the picture: the slot that its faces stand in, and how many of them are seen. */
interface PageDrawn {
  readonly slot: number;
  readonly seen: number;
}

const ROUND_AGAIN = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const SMOOTH = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;

export async function buildGround(
  chip: Chip,
  sight: GPUBufferBinding,
  { stays, faces, solids }: BuildingPools & { readonly stays: BufferPool },
  most: number,
  [brick]: readonly GPUTexture[],
): Promise<GroundStage> {
  const { device } = chip;
  const usage = GPUBufferUsage.STORAGE;
  const numbers = new StaysNumbers(most);
  const slots = stays.slots.count;
  const pages = makeBufferPool(chip, 'pages of stays', { slots: 1, bytes: numbers.rows.bytes, usage });
  const pageOfSlot = makeBufferPool(chip, 'page of each slot', { slots: 1, bytes: 4 * slots, usage });
  const file = 'engine/stages/ground/buildings.wgsl';
  const pieces = [EYE, FILLED, LIVES, FACES_OF_BUILDINGS, STRIPES, NOISE, ...piecesOfBuildings()];
  const module = await buildShader(chip, file, buildingsCode, ...pieces);
  const constants = { FACES_A_SLOT: FACES_A_PAGE };
  const pipeline = await device.createRenderPipelineAsync({
    label: 'buildings',
    layout: 'auto',
    vertex: { module, constants },
    fragment: { module, constants, targets: FILLED_FORMATS.map((format) => ({ format })) },
    primitive: { topology: 'triangle-strip', cullMode: 'back' },
    depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
  });
  const whole = ({ buffer }: BufferPool) => ({ buffer });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      sight,
      whole(stays),
      whole(solids),
      whole(faces),
      pages.at(0),
      pageOfSlot.at(0),
      device.createSampler({ ...ROUND_AGAIN, ...SMOOTH }),
      (brick as GPUTexture).createView(),
    ].map((resource, binding) => ({ binding, resource })),
  });
  const rowOfSlot = new Uint32Array(slots);
  let drawn: readonly PageDrawn[] = [];
  return {
    take(plan, held) {
      numbers.take(plan, held);
      drawn = plan.stays.flatMap(({ pages }) => {
        return pages.flatMap(({ page }): PageDrawn[] => {
          const [slot, row, faces] = [held.stays(page), numbers.rowOf(page), held.faces(page)];
          if (slot === undefined || row === undefined || !faces) return [];
          rowOfSlot[slot] = row;
          return [{ slot, seen: faces.seen }];
        });
      });
      if (drawn.length === 0) return;
      pages.write(0, numbers.rows.written);
      pageOfSlot.write(0, rowOfSlot);
    },
    draw(pass) {
      if (drawn.length === 0) return;
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, reads);
      for (const { slot, seen } of drawn) if (seen > 0) pass.draw(4, seen, 0, slot * FACES_A_PAGE);
    },
  };
}
