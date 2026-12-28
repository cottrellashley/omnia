import type { PageName, SpecimenHeader } from '../../../contract/pages.ts';
import type { DotsOnPage } from '../../../contract/specimen-page.ts';
import { BYTES_A_ROW, MOST_ROWS, type OpenSpecimen } from '../../../contract/specimen-page.ts';
import { piecesOfMatter } from '../../../kit/looks/matter/matter.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { DrawPass, Pass } from '../../gpu/passes.ts';
import { type BufferPool, makeBufferPool, makeInnerPicture } from '../../gpu/pools.ts';
import { buildShader, type ShaderPiece } from '../../gpu/shaders.ts';
import type { SampleSeen, SamplesSeen } from '../../plan/samples.ts';
import clearCode from './clear.wgsl?raw';
import darkCode from './dark.wgsl?raw';
import dotsCode from './dots.wgsl?raw';
import everywhereCode from './everywhere.wgsl?raw';
import eyeCode from './eye.wgsl?raw';
import formsCode from './forms.wgsl?raw';
import lampCode from './lamp.wgsl?raw';
import lightCode from './light.wgsl?raw';
import {
  BYTES,
  copiesOf,
  dotsNumbers,
  lampNumbers,
  pictureNumbers,
  pieceNumbers,
  rowsOf,
  type SampleRows,
  SORTS,
  STUFFS,
  sampleNumbers,
  sortNumbers,
  stuffNumbers,
} from './numbers.ts';
import shownCode from './shown.wgsl?raw';

/*
 * The Specimen stage. It draws one sample of matter, or one that has begun to open inside another.
 *
 * First everything solid goes into a picture of washes, of the ways it faces, and of depth. The lamp sees the same forms
 * from its own side, for the shadows. Then light falls on all of it at once. What is clear and what glows is laid over
 * that, and the last steps are those of a camera.
 */

/** A file of this stage. */
function own(name: string, code: string): ShaderPiece {
  return { file: `engine/stages/specimen/${name}.wgsl`, code };
}

const EYE = own('eye', eyeCode);
const FORMS = own('forms', formsCode);
const LAMP = own('lamp', lampCode);
const EVERYWHERE = own('everywhere', everywhereCode);

/** How many specimens are held: the two that a picture can show, and the next one on the way in or out. */
export const HELD = 4;
/** The most pieces of one specimen, and the most clouds of dots. */
const PIECES = 32;
const CLOUDS = 16;
/** A struct that is chosen by its offset starts at a multiple of this. */
const STEP = 256;
/** The picture that the lamp sees of one sample is so many pixels across. */
const SHADE_PIXELS = 1_024;
/** The two samples that a picture can show. */
const TWO = 2;

interface Held extends SampleRows {
  readonly slot: number;
  readonly dots: readonly (DotsOnPage & { readonly copies: readonly [number, number] })[];
}

/** One sample in the picture, with the page of it that is held. */
interface Shown {
  readonly held: Held;
  readonly seen: SampleSeen;
}

export interface SpecimenStage {
  /** Puts a specimen on the chip. Says no where every place is taken by one that `keep` names. */
  letIn(page: PageName, header: SpecimenHeader, specimen: OpenSpecimen, keep: ReadonlySet<PageName>): boolean;
  has(page: PageName): boolean;
  /** Sets what the next picture shows. What is not held is left out. */
  show(seen: SamplesSeen, beat: number): void;
  readonly passes: readonly Pass[];
}

/** Builds the stage for a picture of one size, and the passes that draw it on the screen. */
export async function buildSpecimenStage(
  chip: Chip,
  {
    width,
    height,
    format,
  }: { readonly width: number; readonly height: number; readonly format: GPUTextureFormat },
): Promise<SpecimenStage> {
  const { device } = chip;
  const { UNIFORM, STORAGE } = GPUBufferUsage;
  const pool = (name: string, slots: number, bytes: number, usage: number): BufferPool => {
    return makeBufferPool(chip, `specimen: ${name}`, { slots, bytes, usage });
  };
  const pictures = pool('the picture and the lamp', 2, BYTES.picture, UNIFORM);
  const samples = pool('where the samples lie', TWO, BYTES.sample, UNIFORM);
  const both = pool('both samples', 1, 2 * BYTES.sample, UNIFORM);
  const rows = pool('rows', HELD, MOST_ROWS * BYTES_A_ROW, STORAGE);
  const stuffs = pool('stuffs', HELD, STUFFS * BYTES.stuff, UNIFORM);
  const sorts = pool('sorts of grain', HELD, 4 * SORTS, UNIFORM);
  const pieces = pool('pieces', HELD, PIECES * STEP, UNIFORM);
  const clouds = pool('clouds of dots', HELD, CLOUDS * STEP, UNIFORM);

  const inner = (name: string, format: 'rgba8unorm' | 'rgba16float' | 'depth32float', part = 1) => {
    return makeInnerPicture(chip, `specimen: ${name}`, {
      width: Math.ceil(width / part),
      height: Math.ceil(height / part),
      format,
    }).createView();
  };
  const washes = inner('washes', 'rgba8unorm');
  const facings = inner('the ways it faces', 'rgba16float');
  const depths = inner('depth', 'depth32float');
  const shades = makeInnerPicture(chip, 'specimen: what the lamp sees', {
    width: TWO * SHADE_PIXELS,
    height: SHADE_PIXELS,
    format: 'depth32float',
  }).createView();
  const darkRough = inner('the dark, uneven', 'rgba16float', 2);
  const dark = inner('the dark', 'rgba16float', 2);
  const light = inner('light', 'rgba16float');
  const glows = inner('dots that glow', 'rgba16float');
  const soft = inner('what is soft', 'rgba16float', 2);
  const brightRough = inner('what is bright', 'rgba16float', 4);
  const brightAcross = inner('what is bright, spread across', 'rgba16float', 4);
  const bright = inner('what is bright, spread', 'rgba16float', 4);
  const flat = inner('the picture before its edges are smooth', 'rgba8unorm');

  const shaderOf = ({ file, code }: ShaderPiece, ...parts: readonly ShaderPiece[]) => {
    return buildShader(chip, file, code, EYE, ...parts);
  };
  const matter = piecesOfMatter();
  const [formShader, clearShader, darkShader, lightShader, dotShader, shownShader] = await Promise.all([
    shaderOf(FORMS, ...matter),
    shaderOf(own('clear', clearCode), FORMS, LAMP, ...matter),
    shaderOf(own('dark', darkCode), EVERYWHERE),
    shaderOf(own('light', lightCode), EVERYWHERE, LAMP),
    shaderOf(own('dots', dotsCode)),
    shaderOf(own('shown', shownCode), EVERYWHERE),
  ]);

  const { VERTEX, FRAGMENT } = GPUShaderStage;
  const anywhere = VERTEX | FRAGMENT;
  const uniform = { type: 'uniform' } as const;
  const layout = (entries: Omit<GPUBindGroupLayoutEntry, 'binding'>[]) => {
    return device.createBindGroupLayout({
      entries: entries.map((entry, binding) => ({ binding, ...entry })),
    });
  };
  const pictureLayout = layout([{ visibility: anywhere, buffer: uniform }]);
  const sampleLayout = layout([
    { visibility: anywhere, buffer: uniform },
    { visibility: anywhere, buffer: { type: 'read-only-storage' } },
    { visibility: anywhere, buffer: uniform },
    { visibility: FRAGMENT, buffer: uniform },
  ]);
  const chosen = { type: 'uniform', hasDynamicOffset: true } as const;
  const pieceLayout = layout([{ visibility: anywhere, buffer: chosen }]);
  const cloudLayout = layout([{ visibility: VERTEX, buffer: chosen }]);
  const depthTexture = { visibility: FRAGMENT, texture: { sampleType: 'depth' } } as const;
  const behindLayout = layout([depthTexture, depthTexture]);
  const layoutOf = (...groups: GPUBindGroupLayout[]) =>
    device.createPipelineLayout({ bindGroupLayouts: groups });

  const depthStencil = {
    format: 'depth32float',
    depthWriteEnabled: true,
    depthCompare: 'greater',
  } as const satisfies GPUDepthStencilState;
  const strip = { topology: 'triangle-strip' } as const;
  const everywhere = (label: string, shader: GPUShaderModule, entry: string, onto: GPUTextureFormat) => {
    return device.createRenderPipelineAsync({
      label: `specimen: ${label}`,
      layout: 'auto',
      vertex: { module: shader, entryPoint: 'everywhere' },
      fragment: { module: shader, entryPoint: entry, targets: [{ format: onto }] },
    });
  };
  const [
    solidPipeline,
    shadePipeline,
    clearPipeline,
    dotPipeline,
    darkPipeline,
    evenPipeline,
    lightPipeline,
    softPipeline,
    brightPipeline,
    acrossPipeline,
    downPipeline,
    shownPipeline,
    edgesPipeline,
  ] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'specimen: solid',
      layout: layoutOf(pictureLayout, sampleLayout, pieceLayout),
      vertex: { module: formShader, entryPoint: 'put' },
      fragment: {
        module: formShader,
        entryPoint: 'solid',
        targets: [{ format: 'rgba8unorm' }, { format: 'rgba16float' }],
      },
      primitive: strip,
      depthStencil,
    }),
    device.createRenderPipelineAsync({
      label: 'specimen: shade',
      layout: layoutOf(pictureLayout, sampleLayout, pieceLayout),
      vertex: { module: formShader, entryPoint: 'put' },
      fragment: { module: formShader, entryPoint: 'shade', targets: [] },
      primitive: strip,
      depthStencil,
    }),
    device.createRenderPipelineAsync({
      label: 'specimen: clear',
      layout: layoutOf(pictureLayout, sampleLayout, pieceLayout, behindLayout),
      vertex: { module: clearShader, entryPoint: 'put', constants: { draws_clear: 1 } },
      fragment: {
        module: clearShader,
        entryPoint: 'clear',
        targets: [{ format: 'rgba16float', blend: OVER }],
      },
      primitive: strip,
    }),
    device.createRenderPipelineAsync({
      label: 'specimen: dots',
      layout: layoutOf(pictureLayout, sampleLayout, cloudLayout),
      vertex: { module: dotShader, entryPoint: 'put_dot' },
      fragment: { module: dotShader, entryPoint: 'glow', targets: [{ format: 'rgba16float', blend: ADDED }] },
      primitive: strip,
      depthStencil: { ...depthStencil, depthWriteEnabled: false },
    }),
    everywhere('dark', darkShader, 'dark', 'rgba16float'),
    everywhere('even', darkShader, 'even', 'rgba16float'),
    everywhere('light', lightShader, 'light', 'rgba16float'),
    everywhere('soften', shownShader, 'soften', 'rgba16float'),
    everywhere('brightest', shownShader, 'brightest', 'rgba16float'),
    everywhere('spread across', shownShader, 'spread_across', 'rgba16float'),
    everywhere('spread down', shownShader, 'spread_down', 'rgba16float'),
    everywhere('shown', shownShader, 'shown', 'rgba8unorm'),
    everywhere('smooth edges', shownShader, 'smooth_edges', format),
  ]);

  const [eyeSlot, lampSlot] = [0, 1];
  const group = (layout: GPUBindGroupLayout, resources: Readonly<Record<number, GPUBindingResource>>) => {
    return device.createBindGroup({
      layout,
      entries: Object.entries(resources).map(([binding, resource]) => ({
        binding: Number(binding),
        resource,
      })),
    });
  };
  const eye = group(pictureLayout, { 0: pictures.at(eyeSlot) });
  const lamp = group(pictureLayout, { 0: pictures.at(lampSlot) });
  const inPlace = Array.from({ length: TWO }, (_, place) => {
    return Array.from({ length: HELD }, (_, slot) => {
      return group(sampleLayout, {
        0: samples.at(place),
        1: rows.at(slot),
        2: stuffs.at(slot),
        3: sorts.at(slot),
      });
    });
  });
  const part = (pool: BufferPool, slot: number, bytes: number) => ({ ...pool.at(slot), size: bytes });
  const pieceGroups = Array.from({ length: HELD }, (_, slot) => {
    return group(pieceLayout, { 0: part(pieces, slot, BYTES.piece) });
  });
  const cloudGroups = Array.from({ length: HELD }, (_, slot) => {
    return group(cloudLayout, { 0: part(clouds, slot, BYTES.dots) });
  });
  const behind = group(behindLayout, { 0: depths, 1: shades });
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const both0 = both.at(0);
  const groupsOf = (
    pipeline: GPURenderPipeline,
    ...groups: Readonly<Record<number, GPUBindingResource>>[]
  ) => {
    return groups.map((resources, at) => group(pipeline.getBindGroupLayout(at), resources));
  };
  const picture = { 0: pictures.at(eyeSlot) };

  const held = new Map<PageName, Held>();
  let shown: readonly Shown[] = [];

  /** Runs a pass that works on every pixel. */
  const step = (
    name: string,
    pipeline: GPURenderPipeline,
    groups: readonly GPUBindGroup[],
    onto: GPUTextureView | 'screen',
  ): DrawPass => ({
    name,
    onto: (screen) => ({
      colorAttachments: [{ view: onto === 'screen' ? screen : onto, loadOp: 'clear', storeOp: 'store' }],
    }),
    draw(pass) {
      pass.setPipeline(pipeline);
      for (const [at, group] of groups.entries()) pass.setBindGroup(at, group);
      pass.draw(3);
    },
  });

  function drawPieces(pass: GPURenderPassEncoder, place: number, which: 'hasSolid' | 'hasClear'): void {
    const { held: sample } = shown[place] as Shown;
    pass.setBindGroup(1, (inPlace[place] as GPUBindGroup[])[sample.slot] as GPUBindGroup);
    for (const [nth, piece] of sample.entry.pieces.entries()) {
      if (!piece[which] || piece.forms[1] === 0) continue;
      pass.setBindGroup(2, pieceGroups[sample.slot] as GPUBindGroup, [nth * STEP]);
      pass.draw(4, piece.forms[1] * copiesOf(piece));
    }
  }

  const passes: Pass[] = [
    {
      name: 'specimen: shade',
      onto: () => ({
        colorAttachments: [],
        depthStencilAttachment: {
          view: shades,
          depthLoadOp: 'clear',
          depthClearValue: 0,
          depthStoreOp: 'store',
        },
      }),
      draw(pass) {
        pass.setPipeline(shadePipeline);
        pass.setBindGroup(0, lamp);
        for (const place of shown.keys()) {
          pass.setViewport(place * SHADE_PIXELS, 0, SHADE_PIXELS, SHADE_PIXELS, 0, 1);
          drawPieces(pass, place, 'hasSolid');
        }
      },
    },
    {
      name: 'specimen: forms',
      onto: () => ({
        colorAttachments: [
          { view: washes, loadOp: 'clear', storeOp: 'store' },
          { view: facings, loadOp: 'clear', storeOp: 'store' },
        ],
        depthStencilAttachment: {
          view: depths,
          depthLoadOp: 'clear',
          depthClearValue: 0,
          depthStoreOp: 'store',
        },
      }),
      draw(pass) {
        pass.setPipeline(solidPipeline);
        pass.setBindGroup(0, eye);
        for (const place of shown.keys()) drawPieces(pass, place, 'hasSolid');
      },
    },
    step(
      'specimen: dark',
      darkPipeline,
      groupsOf(darkPipeline, picture, { 0: facings, 1: depths }),
      darkRough,
    ),
    step('specimen: even', evenPipeline, groupsOf(evenPipeline, {}, { 2: darkRough }), dark),
    step(
      'specimen: light',
      lightPipeline,
      groupsOf(
        lightPipeline,
        { 0: pictures.at(eyeSlot), 1: pictures.at(lampSlot) },
        { 0: both0 },
        { 0: washes, 1: facings, 2: depths, 3: dark, 4: shades },
      ),
      light,
    ),
    {
      name: 'specimen: clear',
      onto: () => ({ colorAttachments: [{ view: light, loadOp: 'load', storeOp: 'store' }] }),
      draw(pass) {
        pass.setPipeline(clearPipeline);
        pass.setBindGroup(0, eye);
        pass.setBindGroup(3, behind);
        for (const place of shown.keys()) drawPieces(pass, place, 'hasClear');
      },
    },
    {
      name: 'specimen: dots',
      onto: () => ({
        colorAttachments: [{ view: glows, loadOp: 'clear', storeOp: 'store' }],
        depthStencilAttachment: { view: depths, depthReadOnly: true },
      }),
      draw(pass) {
        pass.setPipeline(dotPipeline);
        pass.setBindGroup(0, eye);
        for (const [place, { held: sample }] of shown.entries()) {
          pass.setBindGroup(1, (inPlace[place] as GPUBindGroup[])[sample.slot] as GPUBindGroup);
          for (const [nth, { count, copies }] of sample.dots.entries()) {
            pass.setBindGroup(2, cloudGroups[sample.slot] as GPUBindGroup, [nth * STEP]);
            pass.draw(4, count * copies[1]);
          }
        }
      },
    },
    step('specimen: soften', softPipeline, groupsOf(softPipeline, picture, { 0: light, 1: depths }), soft),
    step(
      'specimen: brightest',
      brightPipeline,
      groupsOf(brightPipeline, {}, { 0: light, 2: between, 6: glows }),
      brightRough,
    ),
    step(
      'specimen: spread across',
      acrossPipeline,
      groupsOf(acrossPipeline, picture, { 0: brightRough, 2: between }),
      brightAcross,
    ),
    step(
      'specimen: spread down',
      downPipeline,
      groupsOf(downPipeline, picture, { 0: brightAcross, 2: between }),
      bright,
    ),
    step(
      'specimen: shown',
      shownPipeline,
      groupsOf(shownPipeline, picture, { 0: light, 1: depths, 2: between, 3: soft, 4: bright, 6: glows }),
      flat,
    ),
    step(
      'specimen: smooth edges',
      edgesPipeline,
      groupsOf(edgesPipeline, picture, { 2: between, 5: flat, 6: glows }),
      'screen',
    ),
  ];

  return {
    has: (page) => held.has(page),
    letIn(page, header, { entry, rows: written }, keep) {
      if (held.has(page)) return true;
      let slot = rows.slots.take();
      if (slot === undefined) {
        const out = [...held].find(([other]) => !keep.has(other));
        if (!out) return false;
        held.delete(out[0]);
        slot = out[1].slot;
      }
      const dots = entry.pieces.flatMap(({ dots, copies }) => dots.map((cloud) => ({ ...cloud, copies })));
      rows.write(slot, written);
      stuffs.write(slot, stuffNumbers(entry.surfaces));
      sorts.write(slot, sortNumbers(entry.block?.sorts ?? []));
      pieces.write(slot, inSteps(entry.pieces.map((piece, nth) => pieceNumbers(piece, 1 + nth * 9_973))));
      const surfaceOf = (nth: number) => entry.surfaces[nth] as (typeof entry.surfaces)[number];
      clouds.write(
        slot,
        inSteps(dots.map((cloud) => dotsNumbers(cloud, surfaceOf(cloud.surface), cloud.copies))),
      );
      held.set(page, { slot, entry, rows: rowsOf(header), dots });
      return true;
    },
    show({ samples: seen, perspective, lamp }, beat) {
      shown = seen.flatMap((sample) => {
        const known = held.get(sample.page);
        return known ? [{ held: known, seen: sample }] : [];
      });
      const numbers = { width, height, perspective, beat, lamp };
      pictures.write(eyeSlot, pictureNumbers(numbers));
      pictures.write(lampSlot, lampNumbers(numbers, SHADE_PIXELS));
      const window = shown[1]?.seen.window;
      const placed = shown.map(({ held, seen }, nth) => {
        const side = window ? (nth === 0 ? -1 : 1) : 0;
        return sampleNumbers(held, seen, window, side);
      });
      const together = new Uint8Array(2 * BYTES.sample);
      for (const [nth, written] of placed.entries()) {
        samples.write(nth, written);
        together.set(written, nth * BYTES.sample);
      }
      both.write(0, together);
    },
    passes,
  };
}

/** Structs one after another, each at a step of its own, so that a pass can choose one by its offset. */
function inSteps(structs: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(Math.max(1, structs.length) * STEP);
  for (const [nth, struct] of structs.entries()) all.set(struct, nth * STEP);
  return all;
}

/** Lays a colour over what is there, by how much of the pixel it covers. */
const OVER: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};
/** Adds light to what is there. */
const ADDED: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};
