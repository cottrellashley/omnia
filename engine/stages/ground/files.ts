import type { ExactDate } from '../../../contract/time/dates.ts';
import { TRAILS } from '../../../kit/looks/crowds.ts';
import {
  CROWDS,
  DEPTH_FORMAT,
  EDGES,
  EYE,
  FILES,
  FILLED,
  FILLED_FORMATS,
  LIVES,
  SHADE,
  SHADE_FORMAT,
  WAYS,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { WorkPass } from '../../gpu/passes.ts';
import { buildShader, type ShaderPiece } from '../../gpu/shaders.ts';
import type { CrowdLists, DrawCrowds } from './crowds.ts';
import fileShadeCode from './file-shade.wgsl?raw';
import filesCode from './files.wgsl?raw';
import foamCode from './foam.wgsl?raw';
import { type BlocksDrawn, buildWho, type SortDrawn } from './who.ts';

/* Boats, cars, lamps and people: whoever stands or goes along a line. All of a sort in the picture take one draw. */

export interface FilesStage extends DrawCrowds {
  /** Finds who is in the picture. It runs before anything of theirs is drawn. */
  readonly who: WorkPass;
  /** Takes the blocks of each page. A metre of theirs is so many pixels long in the picture. */
  take(blocks: readonly BlocksDrawn[], date: ExactDate, metre: number): void;
}

/** The sheet of foam behind a boat bends in so many pieces. */
const PIECES = 24;

export async function buildFiles(
  chip: Chip,
  sight: GPUBufferBinding,
  shade: GPUBufferBinding,
  lists: CrowdLists,
): Promise<FilesStage> {
  const { device } = chip;
  const build = (file: string, code: string, ...pieces: readonly ShaderPiece[]) => {
    return buildShader(chip, `engine/stages/ground/${file}`, code, ...pieces, LIVES, CROWDS, FILES);
  };
  const [who, files, casting, stirring] = await Promise.all([
    buildWho(chip, sight, lists, PIECES),
    build('files.wgsl', filesCode, EYE, FILLED, EDGES),
    build('file-shade.wgsl', fileShadeCode, SHADE),
    build('foam.wgsl', foamCode, EYE, FILLED, EDGES, WAYS),
  ]);
  const drawing = { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true } as const;
  const targets = FILLED_FORMATS.map((format) => ({ format }));
  const [shown, casts, foam] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'boats, cars and people',
      layout: 'auto',
      vertex: { module: files },
      fragment: { module: files, targets },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: drawing,
    }),
    device.createRenderPipelineAsync({
      label: 'shadows of boats, cars and people',
      layout: 'auto',
      vertex: { module: casting },
      primitive: { topology: 'triangle-list' },
      depthStencil: { ...drawing, format: SHADE_FORMAT },
    }),
    device.createRenderPipelineAsync({
      label: 'foam behind boats',
      layout: 'auto',
      vertex: { module: stirring, constants: { ...lists.constants, PIECES, TRAILS } },
      fragment: { module: stirring, targets },
      primitive: { topology: 'triangle-list' },
      depthStencil: drawing,
    }),
  ]);
  const reading = (from: GPURenderPipeline, ...resources: readonly GPUBindingResource[]) => {
    const entries = resources.map((resource, binding) => ({ binding, resource }));
    return device.createBindGroup({ layout: from.getBindGroupLayout(0), entries });
  };
  const reads = {
    shown: reading(shown, sight, ...who.found),
    casts: reading(casts, shade, ...who.found),
  };
  const readsOfFoam = lists.onShelves((onShelf, shelf) => {
    return reading(foam, sight, ...who.found, ...onShelf, who.shelf(shelf));
  });

  let drawn: readonly SortDrawn[] = [];
  const drawShapes = (
    pass: GPURenderPassEncoder,
    by: GPURenderPipeline,
    group: GPUBindGroup,
    sorts: readonly SortDrawn[],
  ) => {
    if (sorts.length === 0) return;
    pass.setPipeline(by);
    pass.setBindGroup(0, group);
    for (const { sort } of sorts) pass.drawIndirect(who.draws, who.placeOf(sort, 'shape'));
  };
  /** The way of a boat stands on the shelf of its page. So each shelf draws the foam of those whose way it has. */
  const drawFoam = (pass: GPURenderPassEncoder) => {
    const stirring = drawn.filter(({ hasFoam }) => hasFoam);
    if (stirring.length === 0) return;
    pass.setPipeline(foam);
    const groups = readsOfFoam();
    for (const shelf of new Set(stirring.flatMap(({ shelves }) => shelves))) {
      pass.setBindGroup(0, groups[shelf] as GPUBindGroup);
      for (const { sort, shelves } of stirring) {
        if (shelves.includes(shelf)) pass.drawIndirect(who.draws, who.placeOf(sort, 'foam'));
      }
    }
  };
  return {
    who: who.pass,
    take(blocks, date, metre) {
      drawn = who.take(blocks, date, metre);
      readsOfFoam();
    },
    draw(pass) {
      drawShapes(pass, shown, reads.shown, drawn);
      drawFoam(pass);
    },
    shade(pass) {
      // The shadow of a thing of a few pixels is lost in the picture of the lamp.
      drawShapes(
        pass,
        casts,
        reads.casts,
        drawn.filter(({ far }) => far < 2),
      );
    },
  };
}
