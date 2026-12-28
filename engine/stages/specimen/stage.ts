import type { PageName, SpecimenHeader } from '../../../contract/pages.ts';
import {
  BYTES_A_ROW,
  MOST_ROWS,
  type OpenSpecimen,
  type PieceOnPage,
} from '../../../contract/specimen-page.ts';
import { piecesOfMatter } from '../../../kit/looks/matter/matter.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { DrawPass, Pass } from '../../gpu/passes.ts';
import { makeBufferPool, makeInnerPicture } from '../../gpu/pools.ts';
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
  between,
  CLOUDS,
  type Cloud,
  cloudNumbers,
  copiesOf,
  fillingOf,
  lampNumbers,
  PIECES,
  pictureNumbers,
  piecesNumbers,
  rowsOf,
  type SampleRows,
  SORTS,
  STUFFS,
  sampleNumbers,
  sortNumbers,
  stuffNumbers,
} from './numbers.ts';
import { type InnerPictures, makePictures, type Size, type Views } from './pictures.ts';
import shownCode from './shown.wgsl?raw';

/*
 * The Specimen stage. It draws one sample of matter, or one that has begun to open inside another.
 *
 * First it finds which form is nearest behind each pixel, and then it asks that one how it looks there. The lamp sees the
 * same forms from its own side, for the shadows. Then light falls on all of it at once. What is clear and what glows is
 * laid over that. Where a second sample opens inside the first, the same is done for it, and its light is laid over that
 * of the first. The last steps are those of a camera.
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
/** The picture that the lamp sees of one sample is so many pixels across. */
const SHADE_PIXELS = 1_024;
/** The two samples that a picture can show. */
const TWO = 2;

/** Whatever is drawn says in one number whose it is, which of its pieces, and which of the many of that piece. */
const [SAMPLE_AT, PIECE_AT] = [31, 26];

interface Held extends SampleRows {
  readonly clouds: readonly Cloud[];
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
  /** Makes room for pictures of another size. No picture may be on its way while it does. */
  resize(size: Size): void;
  /** Sets what the next picture shows. What is not held is left out. */
  show(seen: SamplesSeen, beat: number): void;
  readonly passes: readonly Pass[];
}

/** Builds the stage and the passes that draw it on the screen. The first picture has the size that is given here. */
export async function buildSpecimenStage(
  chip: Chip,
  { format, ...first }: Size & { readonly format: GPUTextureFormat },
): Promise<SpecimenStage> {
  const { device } = chip;
  const { UNIFORM, STORAGE } = GPUBufferUsage;
  const pool = (name: string, slots: number, bytes: number, usage: number) => {
    return makeBufferPool(chip, `specimen: ${name}`, { slots, bytes, usage });
  };
  const pictures = pool('the picture and the lamp', 2, BYTES.picture, UNIFORM);
  const samples = pool('where the samples lie', 1, TWO * BYTES.sample, UNIFORM);
  const rows = pool('rows', HELD, MOST_ROWS * BYTES_A_ROW, STORAGE);
  const stuffs = pool('stuffs', HELD, STUFFS * BYTES.stuff, UNIFORM);
  const sorts = pool('sorts of grain', HELD, 4 * SORTS, UNIFORM);
  const pieces = pool('pieces', HELD, PIECES * BYTES.piece, UNIFORM);
  const clouds = pool('clouds of dots', HELD, CLOUDS * BYTES.dots, UNIFORM);

  const shades = makeInnerPicture(chip, 'specimen: what the lamp sees', {
    width: TWO * SHADE_PIXELS,
    height: SHADE_PIXELS,
    format: 'depth32float',
  }).createView();

  const shaderOf = ({ file, code }: ShaderPiece, ...parts: readonly ShaderPiece[]) => {
    return buildShader(chip, file, code, EYE, ...parts);
  };
  const matter = piecesOfMatter();
  const [formShader, clearShader, darkShader, lightShader, dotShader, shownShader] = await Promise.all([
    shaderOf(FORMS, EVERYWHERE, ...matter),
    shaderOf(own('clear', clearCode), FORMS, LAMP, ...matter),
    shaderOf(own('dark', darkCode), EVERYWHERE),
    shaderOf(own('light', lightCode), EVERYWHERE, LAMP),
    shaderOf(own('dots', dotsCode)),
    shaderOf(own('shown', shownCode), EVERYWHERE),
  ]);

  const { VERTEX, FRAGMENT } = GPUShaderStage;
  const anywhere = VERTEX | FRAGMENT;
  const layout = (entries: Omit<GPUBindGroupLayoutEntry, 'binding'>[]) => {
    return device.createBindGroupLayout({
      entries: entries.map((entry, binding) => ({ binding, ...entry })),
    });
  };
  const uniform = { visibility: anywhere, buffer: { type: 'uniform' } } as const;
  const pictureLayout = layout([uniform]);
  // The samples, their rows, stuffs, sorts of grain and pieces, and their clouds of dots.
  const matterLayout = layout([
    uniform,
    { visibility: anywhere, buffer: { type: 'read-only-storage' } },
    uniform,
    uniform,
    uniform,
    uniform,
  ]);
  const nearestLayout = layout([{ visibility: FRAGMENT, texture: { sampleType: 'uint' } }]);
  const depthLayout = layout([{ visibility: FRAGMENT, texture: { sampleType: 'depth' } }]);
  const layoutOf = (...groups: GPUBindGroupLayout[]) => {
    return device.createPipelineLayout({ bindGroupLayouts: groups });
  };

  const depthStencil = {
    format: 'depth32float',
    depthWriteEnabled: true,
    depthCompare: 'greater',
  } as const satisfies GPUDepthStencilState;
  const strip = { topology: 'triangle-strip' } as const;
  const everywhere = (
    label: string,
    shader: GPUShaderModule,
    entryPoint: string,
    targets: readonly GPUColorTargetState[],
  ) => {
    return device.createRenderPipelineAsync({
      label: `specimen: ${label}`,
      layout: 'auto',
      vertex: { module: shader, entryPoint: 'everywhere' },
      fragment: { module: shader, entryPoint, targets: [...targets] },
    });
  };
  const washed = (hasGrains: boolean) => {
    return device.createRenderPipelineAsync({
      label: `specimen: washed${hasGrains ? ', with grains' : ''}`,
      layout: layoutOf(pictureLayout, matterLayout, nearestLayout),
      vertex: { module: formShader, entryPoint: 'everywhere' },
      fragment: {
        module: formShader,
        entryPoint: 'washed',
        targets: [{ format: 'rgba8unorm' }, { format: 'rgba16float' }],
        constants: { has_grains: hasGrains ? 1 : 0 },
      },
      // It lies as far away as anything can, so it leaves out every pixel behind which there is no form.
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'less' },
    });
  };
  const wide = { format: 'rgba16float' } as const;
  const [
    foundPipeline,
    shadePipeline,
    [washedPipeline, grainsPipeline],
    clearPipeline,
    dotPipeline,
    darkPipeline,
    evenPipeline,
    lightPipeline,
    lightOverPipeline,
    softPipeline,
    brightPipeline,
    acrossPipeline,
    downPipeline,
    shownPipeline,
    edgesPipeline,
  ] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'specimen: nearest',
      layout: layoutOf(pictureLayout, matterLayout),
      vertex: { module: formShader, entryPoint: 'put' },
      fragment: { module: formShader, entryPoint: 'found', targets: [{ format: 'r32uint' }] },
      primitive: strip,
      depthStencil,
    }),
    device.createRenderPipelineAsync({
      label: 'specimen: shade',
      layout: layoutOf(pictureLayout, matterLayout),
      vertex: { module: formShader, entryPoint: 'put' },
      fragment: { module: formShader, entryPoint: 'shade', targets: [] },
      primitive: strip,
      depthStencil,
    }),
    Promise.all([washed(false), washed(true)]),
    device.createRenderPipelineAsync({
      label: 'specimen: clear',
      layout: layoutOf(pictureLayout, matterLayout, depthLayout),
      vertex: { module: clearShader, entryPoint: 'put', constants: { draws_clear: 1 } },
      fragment: {
        module: clearShader,
        entryPoint: 'clear',
        targets: [
          { ...wide, blend: OVER },
          { format: 'r16float', blend: OVER },
        ],
      },
      primitive: strip,
    }),
    device.createRenderPipelineAsync({
      label: 'specimen: dots',
      layout: layoutOf(pictureLayout, matterLayout),
      vertex: { module: dotShader, entryPoint: 'put_dot' },
      fragment: { module: dotShader, entryPoint: 'glow', targets: [{ ...wide, blend: ADDED }] },
      primitive: strip,
      depthStencil: { ...depthStencil, depthWriteEnabled: false },
    }),
    everywhere('dark', darkShader, 'dark', [wide]),
    everywhere('even', darkShader, 'even', [wide]),
    everywhere('light', lightShader, 'light', [wide, { format: 'r16float' }]),
    everywhere('light over', lightShader, 'light_over', [
      { ...wide, blend: OVER },
      { format: 'r16float', blend: OVER },
      { ...wide, blend: OVER },
    ]),
    everywhere('soften', shownShader, 'soften', [wide]),
    everywhere('brightest', shownShader, 'brightest', [wide]),
    everywhere('spread across', shownShader, 'spread_across', [wide]),
    everywhere('spread down', shownShader, 'spread_down', [wide]),
    everywhere('shown', shownShader, 'shown', [{ format: 'rgba8unorm' }]),
    everywhere('smooth edges', shownShader, 'smooth_edges', [{ format }]),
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
  const all = ({ buffer }: { readonly buffer: GPUBuffer }) => ({ buffer });
  const matterGroup = group(matterLayout, {
    0: samples.at(0),
    1: all(rows),
    2: all(stuffs),
    3: all(sorts),
    4: all(pieces),
    5: all(clouds),
  });
  const smooth = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const groupsOf = (
    pipeline: GPURenderPipeline,
    ...groups: Readonly<Record<number, GPUBindingResource>>[]
  ) => {
    return groups.map((resources, at) => group(pipeline.getBindGroupLayout(at), resources));
  };
  const picture = { 0: pictures.at(eyeSlot) };

  /** The pictures of one size, and what the passes read of them. */
  const on = (inner: InnerPictures) => {
    const { nearest, depths, washes, facings, darkRough, dark, light, lenses, glows } = inner.views;
    const { soft, brightRough, brightAcross, bright, flat } = inner.views;
    const lit = (pipeline: GPURenderPipeline) => {
      const forms = { 0: washes, 1: facings, 2: depths, 3: dark, 4: shades, 5: nearest };
      return groupsOf(
        pipeline,
        { 0: pictures.at(eyeSlot), 1: pictures.at(lampSlot) },
        { 0: samples.at(0) },
        forms,
      );
    };
    return {
      ...inner,
      groups: {
        washed: [eye, matterGroup, group(nearestLayout, { 0: nearest })],
        dark: groupsOf(darkPipeline, picture, { 0: facings, 1: depths }),
        even: groupsOf(evenPipeline, {}, { 2: darkRough }),
        light: lit(lightPipeline),
        lightOver: lit(lightOverPipeline),
        clear: [eye, matterGroup, group(depthLayout, { 0: depths })],
        dots: [eye, matterGroup],
        soften: groupsOf(softPipeline, picture, { 0: light, 1: lenses }),
        brightest: groupsOf(brightPipeline, {}, { 0: light, 2: smooth, 6: glows }),
        across: groupsOf(acrossPipeline, picture, { 0: brightRough, 2: smooth }),
        down: groupsOf(downPipeline, picture, { 0: brightAcross, 2: smooth }),
        shown: groupsOf(shownPipeline, picture, {
          0: light,
          1: lenses,
          2: smooth,
          3: soft,
          4: bright,
          6: glows,
        }),
        edges: groupsOf(edgesPipeline, picture, { 2: smooth, 5: flat, 6: glows }),
      },
    };
  };
  let now = on(makePictures(chip, first));

  const held = new Map<PageName, Held>();
  let shown: readonly Shown[] = [];

  type Groups = keyof typeof now.groups;
  type Onto = keyof Views | 'screen';
  const onto = (views: readonly Onto[], loadOp: GPULoadOp) => (screen: GPUTextureView) => ({
    colorAttachments: views.map((name) => ({
      view: name === 'screen' ? screen : now.views[name],
      loadOp,
      storeOp: 'store' as const,
    })),
  });
  const start = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, groups: Groups) => {
    pass.setPipeline(pipeline);
    for (const [at, group] of now.groups[groups].entries()) pass.setBindGroup(at, group);
  };

  /** Runs a pass that works on every pixel. */
  const step = (
    name: string,
    pipeline: GPURenderPipeline,
    groups: Groups,
    views: readonly Onto[],
    { loadOp = 'clear', idle }: { readonly loadOp?: GPULoadOp; idle?(): boolean } = {},
  ): DrawPass => ({
    name: `specimen: ${name}`,
    ...(idle && { idle }),
    onto: onto(views, loadOp),
    draw(pass) {
      start(pass, pipeline, groups);
      pass.draw(3);
    },
  });

  function drawPieces(
    pass: GPURenderPassEncoder,
    place: number,
    which: (piece: PieceOnPage) => boolean,
  ): void {
    for (const [nth, piece] of (shown[place]?.held.entry.pieces ?? []).entries()) {
      if (which(piece)) pass.draw(4, piece.forms[1] * copiesOf(piece), 0, firstOf(place, nth));
    }
  }
  const isSolid = ({ hasSolid, forms }: PieceOnPage) => hasSolid && forms[1] > 0;
  const isClear = ({ hasClear, forms }: PieceOnPage) => hasClear && forms[1] > 0;

  /** Draws one of the samples: the first one over the whole picture, and the second one where it has opened. */
  function passesFor(place: 0 | 1): Pass[] {
    const isInner = place === 1;
    const over = isInner ? ', of the inner one' : '';
    const idle = () => shown.length <= place;
    const loadOp = isInner ? 'load' : 'clear';
    return [
      {
        name: `specimen: nearest${over}`,
        idle,
        onto: () => ({
          colorAttachments: [{ view: now.views.nearest, loadOp: 'clear', storeOp: 'store' }],
          depthStencilAttachment: {
            view: now.views.depths,
            depthLoadOp: 'clear',
            depthClearValue: 0,
            depthStoreOp: 'store',
          },
        }),
        draw(pass) {
          pass.setPipeline(foundPipeline);
          pass.setBindGroup(0, eye);
          pass.setBindGroup(1, matterGroup);
          drawPieces(pass, place, isSolid);
        },
      },
      {
        name: `specimen: washed${over}`,
        idle,
        onto: (screen) => ({
          ...onto(['washes', 'facings'], 'clear')(screen),
          depthStencilAttachment: { view: now.views.depths, depthReadOnly: true },
        }),
        draw(pass) {
          const { block } = (shown[place] as Shown).held.entry;
          start(pass, block ? grainsPipeline : washedPipeline, 'washed');
          pass.draw(3);
        },
      },
      step(`dark${over}`, darkPipeline, 'dark', ['darkRough'], { idle }),
      step(`even${over}`, evenPipeline, 'even', ['dark'], { idle }),
      isInner
        ? step('light over', lightOverPipeline, 'lightOver', ['light', 'lenses', 'glows'], { idle, loadOp })
        : step('light', lightPipeline, 'light', ['light', 'lenses']),
      {
        name: `specimen: clear${over}`,
        idle,
        onto: onto(['light', 'lenses'], 'load'),
        draw(pass) {
          start(pass, clearPipeline, 'clear');
          drawPieces(pass, place, isClear);
        },
      },
      {
        name: `specimen: dots${over}`,
        idle,
        onto: (screen) => ({
          ...onto(['glows'], loadOp)(screen),
          depthStencilAttachment: { view: now.views.depths, depthReadOnly: true },
        }),
        draw(pass) {
          start(pass, dotPipeline, 'dots');
          for (const [nth, { count, copies }] of (shown[place] as Shown).held.clouds.entries()) {
            pass.draw(4, count * copies[1], 0, firstOf(place, nth));
          }
        },
      },
    ];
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
        pass.setBindGroup(1, matterGroup);
        for (const place of shown.keys()) {
          pass.setViewport(place * SHADE_PIXELS, 0, SHADE_PIXELS, SHADE_PIXELS, 0, 1);
          drawPieces(pass, place, isSolid);
        }
      },
    },
    ...passesFor(0),
    ...passesFor(1),
    step('soften', softPipeline, 'soften', ['soft']),
    step('brightest', brightPipeline, 'brightest', ['brightRough']),
    step('spread across', acrossPipeline, 'across', ['brightAcross']),
    step('spread down', downPipeline, 'down', ['bright']),
    step('shown', shownPipeline, 'shown', ['flat']),
    step('smooth edges', edgesPipeline, 'edges', ['screen']),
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
      const own = entry.pieces.flatMap(({ dots, copies }) => dots.map((cloud) => ({ ...cloud, copies })));
      rows.write(slot, written);
      stuffs.write(slot, stuffNumbers(entry.surfaces));
      sorts.write(slot, sortNumbers(entry.block?.sorts ?? []));
      pieces.write(slot, piecesNumbers(entry.pieces));
      clouds.write(slot, cloudNumbers(own, entry.surfaces));
      held.set(page, { slot, entry, rows: rowsOf(header), clouds: own });
      return true;
    },
    resize(size) {
      if (size.width === now.size.width && size.height === now.size.height) return;
      now.giveBack();
      now = on(makePictures(chip, size));
    },
    show({ samples: seen, opening, perspective, lamp }, beat) {
      shown = seen.flatMap((sample) => {
        const known = held.get(sample.page);
        return known ? [{ held: known, seen: sample }] : [];
      });
      const numbers = { ...now.size, perspective, beat, lamp, opening };
      pictures.write(eyeSlot, pictureNumbers(numbers));
      pictures.write(lampSlot, lampNumbers(numbers, SHADE_PIXELS));
      const [outer, inner] = shown.map(({ held, seen }) => fillingOf(held, seen));
      if (!outer) return;
      // One thing fills the whole picture, so there is no line where the one sample ends and the other begins.
      const filling = inner ? between(outer, inner, opening?.mixed ?? 1) : outer;
      const placed = new Uint8Array(TWO * BYTES.sample);
      for (const [place, { held, seen }] of shown.entries()) {
        placed.set(sampleNumbers(held, seen, filling), place * BYTES.sample);
      }
      samples.write(0, placed);
    },
    passes,
  };
}

/** The number of the first of what one piece of a sample is drawn as. The others follow it. */
function firstOf(place: number, nth: number): number {
  return ((place << SAMPLE_AT) | (nth << PIECE_AT)) >>> 0;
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
