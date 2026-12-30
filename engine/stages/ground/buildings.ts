import { piecesOfBuildings } from '../../../kit/looks/buildings.ts';
import {
  COVER,
  DEPTH_FORMAT,
  DRAWN,
  EDGES,
  ELEVATION,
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
  TONE,
  TONED,
} from '../../../kit/shaders/pieces.ts';
import { SIZE_ON_ROOFS } from '../../../kit/templates/building/chip.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { BufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Sight } from '../../plan/eye.ts';
import type { Plan } from '../../plan/plan.ts';
import siteCode from './building-site.wgsl?raw';
import buildingsCode from './buildings.wgsl?raw';
import castsCode from './casts.wgsl?raw';
import { type BuildingPools, FACES_A_PIECE, type FacesHeld, type FacesOfPage } from './faces.ts';
import type { CoverToned } from './land.ts';
import { onShelf, type ShelfRead, type Standing } from './standing.ts';

/* The Ground stage, close to the ground: the buildings that stand there. It fills the shared picture. */

export interface GroundStage {
  /** Takes in what stands on the ground in a plan. It is drawn until the next plan comes. */
  take(plan: Plan, held: FacesHeld, pixels: Sight['pixels']): void;
  /** Reads what covers the ground from these pictures from now on. */
  over(cover: CoverToned): void;
  draw(pass: GPURenderPassEncoder): void;
  /**
   * How far the lowest and the highest of all buildings of that plan lie over the ground in the middle of the picture, in
   * widths, or nothing where there are none.
   */
  readonly between: readonly [low: number, high: number] | undefined;
  /** Draws them as the lamp sees them. */
  shade(pass: GPURenderPassEncoder): void;
  /** Builds the shader that shows what stands out of a wall. Until it is there, walls that are close by are flat. */
  walls(): Promise<void>;
}

/** Some faces that follow each other on a shelf. */
interface Run {
  readonly first: number;
  readonly many: number;
}

/** One page of the picture: the shelf that its faces stand on, which of them are drawn, and which throw shadows. */
interface PageDrawn {
  readonly shelf: number;
  readonly drawn: Run;
  readonly casts: Run;
}

/** Which faces of a page a picture draws, and which throw shadows there. `ChipFaces` tells the order that they lie in. */
function runsOf(
  { seen, all, onRoofs }: FacesOfPage,
  from: number,
  areRoofsBare: boolean,
): Pick<PageDrawn, 'drawn' | 'casts'> {
  const without = areRoofsBare ? onRoofs : 0;
  const first = from + without;
  return { drawn: { first, many: seen - without }, casts: { first, many: all - without } };
}

/**
 * Walls show what stands out of them from where a pixel of the picture is as small as this, in metres. A wall never has
 * smaller pixels than the picture has. They begin to show it a little later (`close_to`), so nothing changes at once.
 */
const CLOSE = 0.07;

/** Whether the walls of a picture show what stands out of them. */
export function areWallsClose([first]: Plan['stays'], pixels: Sight['pixels']): boolean {
  return first !== undefined && 1 / (first.metre * Math.min(...pixels)) < CLOSE;
}

const ROUND_AGAIN = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const SMOOTH = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;

/** `pens` is how many lines of the pen go into the short side of a picture. */
export async function buildGround(
  chip: Chip,
  sight: GPUBufferBinding,
  { stays, solids }: Pick<BuildingPools, 'solids'> & { readonly stays: BufferPool },
  standing: Standing,
  shade: GPUBufferBinding,
  [brick, , cells]: readonly GPUTexture[],
  pens: number,
  elevation: readonly GPUBindGroupEntry[],
): Promise<GroundStage> {
  const { device } = chip;
  const file = 'engine/stages/ground/buildings.wgsl';
  const site = { file: 'engine/stages/ground/building-site.wgsl', code: siteCode };
  // Only local tiles resolve a building site. Leave the global atlases out of both passes.
  const local = elevation.filter(({ binding }) => binding >= 20 && binding <= 22);
  const kit = [
    EYE,
    FILLED,
    EDGES,
    DRAWN,
    SHADE,
    LIVES,
    LAID,
    COVER,
    TONE,
    TONED,
    FACES_OF_BUILDINGS,
    ELEVATION,
    site,
    STRIPES,
    NOISE,
  ];
  const pieces = [...kit, ...piecesOfBuildings()];
  const [module, casting] = await Promise.all([
    buildShader(chip, file, buildingsCode, ...pieces),
    buildShader(
      chip,
      'engine/stages/ground/casts.wgsl',
      castsCode,
      SHADE,
      LIVES,
      FACES_OF_BUILDINGS,
      ELEVATION,
      site,
    ),
  ]);
  const constants = { FACES_A_PIECE, SIZE_ON_ROOFS };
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
  const [far, casts] = await Promise.all([
    seenFrom(false),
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
  const entriesOf = (lists: readonly GPUBindingResource[]) => {
    return lists.map((resource, binding) => ({ binding, resource }));
  };
  const patterns = [device.createSampler({ ...ROUND_AGAIN, ...SMOOTH }), (brick as GPUTexture).createView()];
  const lists = ({ faces, pageOfPiece }: ShelfRead) => {
    return [whole(stays), whole(solids), faces, standing.pages, pageOfPiece, ...patterns, shade];
  };
  /** The stones of a flat roof are cells. They stand behind the third brick, which nothing here reads. */
  const stones = { binding: 14, resource: (cells as GPUTexture).createView() };
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  let close: GPURenderPipeline | undefined;
  let cover: CoverToned | undefined;
  let forms: readonly { readonly pipeline: GPURenderPipeline; reads(): readonly GPUBindGroup[] }[] = [];
  function bindAll(): void {
    if (!cover) return;
    const { colours, rest, lamps, tone } = cover;
    forms = [far, close].flatMap((pipeline) => {
      if (!pipeline) return [];
      const layout = pipeline.getBindGroupLayout(0);
      const reads = standing.onShelves((shelf) => {
        const entries = entriesOf([sight, ...lists(shelf), colours, rest, between, lamps, tone]);
        return device.createBindGroup({ layout, entries: [...entries, stones, ...local] });
      });
      return [{ pipeline, reads }];
    });
  }
  const readsToCast = standing.onShelves(({ faces, pageOfPiece }) => {
    const entries = entriesOf([shade, whole(stays), faces, standing.pages, pageOfPiece]);
    return device.createBindGroup({
      layout: casts.getBindGroupLayout(0),
      entries: [...entries, ...local],
    });
  });
  let drawn: readonly PageDrawn[] = [];
  let isClose = false;
  let heights: GroundStage['between'];
  /** Draws these faces of each page. The pages stand in the order of their shelves. */
  function drawAll(
    pass: GPURenderPassEncoder,
    reads: readonly GPUBindGroup[],
    which: 'drawn' | 'casts',
  ): void {
    let bound: number | undefined;
    for (const page of drawn) {
      const { first, many } = page[which];
      if (many === 0) continue;
      if (page.shelf !== bound) pass.setBindGroup(0, reads[page.shelf] as GPUBindGroup);
      bound = page.shelf;
      pass.draw(4, many, 0, first);
    }
  }
  return {
    get between() {
      return heights;
    },
    take(plan, held, pixels) {
      isClose = areWallsClose(plan.stays, pixels);
      heights = undefined;
      const middle = plan.things.find(({ thing }) => thing === plan.centre?.thing)?.at ?? [0, 0, 0];
      /** How far the ground in the middle of the picture lies from the middle of the body. */
      const ground = Math.hypot(...middle);
      drawn = plan.stays.flatMap(({ of, metre, risen, pages }) => {
        return pages.flatMap(({ page, radius, comesOut }): PageDrawn[] => {
          const faces = held.faces(page);
          if (standing.rowOf(page) === undefined || !faces) return [];
          if (of === plan.centre?.thing && faces.all > 0) {
            const [low, high] = [radius - ground, radius - ground + faces.high * metre * risen];
            heights = heights ? [Math.min(heights[0], low), Math.max(heights[1], high)] : [low, high];
          }
          const { shelf, row } = onShelf(faces.first, FACES_A_PIECE);
          return [{ shelf, ...runsOf(faces, row, SIZE_ON_ROOFS * metre <= comesOut) }];
        });
      });
      for (const reads of [readsToCast, ...forms.map(({ reads }) => reads)]) reads();
    },
    over(pictures) {
      cover = pictures;
      bindAll();
    },
    async walls() {
      close = await seenFrom(true);
      bindAll();
    },
    draw(pass) {
      const form = (isClose && forms[1]) || forms[0];
      if (drawn.length === 0 || !form) return;
      pass.setPipeline(form.pipeline);
      drawAll(pass, form.reads(), 'drawn');
    },
    shade(pass) {
      pass.setPipeline(casts);
      drawAll(pass, readsToCast(), 'casts');
    },
  };
}
