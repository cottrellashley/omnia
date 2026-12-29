import {
  COVER,
  CROWDS,
  DEPTH_FORMAT,
  EDGES,
  EYE,
  FILLED,
  FILLED_FORMATS,
  LAID,
  LEAVES,
  LIVES,
  SHADE,
  SHADE_FORMAT,
  TREES,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { CrowdLists, DrawCrowds, Drawn } from './crowds.ts';
import { paintCrowns } from './crowns.ts';
import type { CoverPictures } from './land.ts';
import { buildLeaves, type LeavesStage } from './leaves.ts';
import treeShadeCode from './tree-shade.wgsl?raw';
import treesCode from './trees.wgsl?raw';

/** The trees of a picture. All those of a page are drawn in one go, and those that are close leaf by leaf. */
export interface TreesStage extends DrawCrowds, Pick<LeavesStage, 'finds' | 'take'> {
  /** Reads what covers the ground from these pictures from now on. */
  over(cover: CoverPictures): void;
}

/** The corners of a crown, and those of a stem, which gets thinner in four steps. */
const [OF_A_CROWN, OF_A_STEM] = [4, 8];

/** What is bound for each shelf. */
type OnShelves = ReturnType<CrowdLists['onShelves']>;

export async function buildTrees(
  chip: Chip,
  sight: GPUBufferBinding,
  shade: GPUBufferBinding,
  lists: CrowdLists,
): Promise<TreesStage> {
  const { device } = chip;
  const { constants, onShelves } = lists;
  const ground = 'engine/stages/ground';
  const [crowns, trees, casting] = await Promise.all([
    paintCrowns(chip),
    buildShader(
      chip,
      `${ground}/trees.wgsl`,
      treesCode,
      EYE,
      FILLED,
      EDGES,
      LIVES,
      CROWDS,
      TREES,
      LAID,
      COVER,
    ),
    buildShader(chip, `${ground}/tree-shade.wgsl`, treeShadeCode, SHADE, LIVES, CROWDS, TREES, LEAVES),
  ]);
  const leaves = await buildLeaves(chip, sight, crowns, lists);
  const topology = 'triangle-strip';
  const drawing = { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true } as const;
  const targets = FILLED_FORMATS.map((format) => ({ format }));
  const [crown, stem, casts, stemCasts] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'crowns of trees',
      layout: 'auto',
      vertex: { module: trees, entryPoint: 'crown', constants },
      fragment: { module: trees, entryPoint: 'leaf', targets },
      primitive: { topology },
      depthStencil: drawing,
    }),
    device.createRenderPipelineAsync({
      label: 'stems of trees',
      layout: 'auto',
      vertex: { module: trees, entryPoint: 'stem', constants },
      fragment: { module: trees, entryPoint: 'bark', targets },
      primitive: { topology },
      depthStencil: drawing,
    }),
    device.createRenderPipelineAsync({
      label: 'shadows of crowns',
      layout: 'auto',
      vertex: { module: casting, entryPoint: 'throw_shadow', constants },
      fragment: { module: casting, targets: [] },
      primitive: { topology },
      depthStencil: { ...drawing, format: SHADE_FORMAT },
    }),
    device.createRenderPipelineAsync({
      label: 'shadows of stems',
      layout: 'auto',
      vertex: { module: casting, entryPoint: 'throw_stem', constants },
      primitive: { topology },
      depthStencil: { ...drawing, format: SHADE_FORMAT },
    }),
  ]);
  const smoothly = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const reading = (
    from: GPURenderPipeline,
    first: GPUBufferBinding,
    pictures: readonly GPUTextureView[],
    ...more: readonly GPUBindingResource[]
  ) => {
    return onShelves((lists) => {
      const all = [first, ...lists, ...(pictures.length > 0 ? [smoothly, ...pictures] : []), ...more];
      const entries = all.map((resource, binding) => ({ binding, resource }));
      return device.createBindGroup({ layout: from.getBindGroupLayout(0), entries });
    });
  };
  const reads: { crown?: OnShelves } & Readonly<Record<'stem' | 'casts' | 'stemCasts', OnShelves>> = {
    stem: reading(stem, sight, []),
    casts: reading(casts, shade, [crowns.leaves, crowns.skins]),
    stemCasts: reading(stemCasts, shade, []),
  };
  let drawn: readonly Drawn[] = [];
  const drawAll = (
    pass: GPURenderPassEncoder,
    by: GPURenderPipeline,
    groups: readonly GPUBindGroup[],
    corners: number,
  ) => {
    if (drawn.length === 0) return;
    pass.setPipeline(by);
    let bound: number | undefined;
    for (const { shelf, first, many } of drawn) {
      if (shelf !== bound) pass.setBindGroup(0, groups[shelf] as GPUBindGroup);
      bound = shelf;
      pass.draw(corners, many, 0, first);
    }
  };
  return {
    finds: leaves.finds,
    take(trees, widest, least) {
      drawn = trees;
      leaves.take(trees, widest, least);
      for (const groups of Object.values(reads)) groups();
    },
    over({ colours, lamps }) {
      leaves.lit({ colours, lamps });
      const pictures = [crowns.leaves, crowns.skins];
      reads.crown = reading(crown, sight, pictures, lamps, between, colours);
    },
    draw(pass) {
      leaves.draw(pass);
      drawAll(pass, stem, reads.stem(), OF_A_STEM);
      if (reads.crown) drawAll(pass, crown, reads.crown(), OF_A_CROWN);
    },
    shade(pass) {
      drawAll(pass, casts, reads.casts(), OF_A_CROWN);
      drawAll(pass, stemCasts, reads.stemCasts(), OF_A_CROWN);
    },
  };
}
