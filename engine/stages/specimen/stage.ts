import type { PageName, SpecimenHeader } from '../../../contract/pages.ts';
import {
  BYTES_A_ROW,
  MOST_ROWS,
  type OpenSpecimen,
  type PieceOnPage,
  type SpecimenOnPage,
} from '../../../contract/specimen-page.ts';
import { knowsOnly, piecesOfMatter } from '../../../kit/looks/matter/matter.ts';
import { NOISE } from '../../../kit/shaders/pieces.ts';
import {
  BYTES_OF_FACES,
  MOST_FACES,
  type PieceFaces,
  type SolidFaces,
} from '../../../kit/templates/solid/faces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { DrawPass, Pass } from '../../gpu/passes.ts';
import { giveBackPicture, makeBufferPool, makeInnerPicture } from '../../gpu/pools.ts';
import { buildShader, type ShaderPiece } from '../../gpu/shaders.ts';
import { keptWhileNeeded } from '../../gpu/spare.ts';
import type { Plan } from '../../plan/plan.ts';
import type { SampleSeen, SamplesSeen } from '../../plan/samples.ts';
import bricksCode from './bricks.wgsl?raw';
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
  cloudsOf,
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
import { FEWER, type InnerPictures, makePictures, type Size, type Views } from './pictures.ts';
import shownCode from './shown.wgsl?raw';
import solidsCode from './solids.wgsl?raw';

/*
 * The Specimen stage. It draws one sample of matter, or one that has begun to open inside another.
 *
 * First it finds which form is nearest behind each pixel, and then it asks that one how it looks there. The lamp sees the
 * same forms from its own side, for the shadows. Then light falls on all of it at once. What is clear and what glows is
 * laid over that. Where a second sample opens inside the first, the same is done for it, and its light is laid over that
 * of the first. The last steps are those of a camera, and the very last lays all of it over the picture of light that the
 * other stages have filled.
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
  /** What of each piece is drawn as triangles. */
  readonly solids: readonly PieceFaces[];
}

/** What keeps how near a sample is at each pixel, for one who sees it: its solids, and all else that nobody looks through. */
interface Nearest {
  readonly solids: GPURenderPipeline;
  readonly others: GPURenderPipeline;
}

/** What asks each form of a specimen how it looks: one pipeline for what is solid, and one for what is clear. */
interface Painters {
  readonly washed: GPURenderPipeline;
  readonly clear?: GPURenderPipeline;
}

/** One sample in the picture, with the page of it that is held. */
interface Shown {
  readonly held: Held;
  readonly painters: Painters;
  readonly seen: SampleSeen;
}

/** A page of a specimen, with its solids as triangles. */
export interface SpecimenHeld {
  readonly header: SpecimenHeader;
  readonly specimen: OpenSpecimen;
  readonly solids: SolidFaces;
}

/** Whoever holds the pages of samples. The chip has room for a few of them only, so each goes there with its first picture. */
export interface SpecimensHeld {
  specimen(page: PageName): SpecimenHeld | undefined;
}

export interface SpecimenStage {
  /**
   * Builds what asks the forms of a specimen how they look, where nobody has begun to. A pipeline knows only the looks that
   * its specimen has, so there is one for each such set. Until it is there the pictures leave the specimen out.
   */
  prepare(page: PageName, specimen: OpenSpecimen): Promise<void>;
  /** Whether all of that is there for these samples. */
  canDraw(seen: SamplesSeen): boolean;
  /** Gets ready to draw what a plan shows of matter from within, with as many pixels as are drawn. */
  take(plan: Pick<Plan, 'samples' | 'window'>, held: SpecimensHeld, drawn: Size): void;
  /** Puts a specimen on the chip. Says no where every place is taken by one that `keep` names. */
  letIn(page: PageName, held: SpecimenHeld, keep: ReadonlySet<PageName>): boolean;
  has(page: PageName): boolean;
  /** Lays the samples over this picture of light from now on. No picture may be on its way while it does. */
  over(picture: Below): void;
  /**
   * Sets what the next picture shows, and how many pixels of it are drawn. What is not held is left out. Without samples
   * the passes do nothing.
   */
  show(seen: SamplesSeen | undefined, beat: number, drawn: Size): void;
  readonly passes: readonly Pass[];
}

/** The picture of light that the samples are laid over. It may have room for more pixels than are drawn. */
export interface Below {
  readonly light: GPUTextureView;
  readonly room: Size;
}

/**
 * Builds the stage, for a picture of light in this format. `bricks` are those of the kit, in its order. Its own pictures
 * are made once there is a sample to draw.
 */
export async function buildSpecimenStage(
  chip: Chip,
  bricks: readonly GPUTexture[],
  format: GPUTextureFormat,
): Promise<SpecimenStage> {
  const { device } = chip;
  const { UNIFORM, STORAGE, VERTEX: CORNERS, INDEX } = GPUBufferUsage;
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
  const corners = pool('corners of solids', HELD, MOST_FACES.corners * BYTES_OF_FACES.corner, CORNERS);
  const triangles = pool('triangles of solids', HELD, MOST_FACES.triangles * BYTES_OF_FACES.triangle, INDEX);

  const shaderOf = ({ file, code }: ShaderPiece, ...parts: readonly ShaderPiece[]) => {
    return buildShader(chip, file, code, EYE, ...parts);
  };
  const matter = [own('bricks', bricksCode), NOISE, ...piecesOfMatter()];
  const [formShader, clearShader, darkShader, lightShader, dotShader, shownShader] = await Promise.all([
    shaderOf(FORMS, own('solids', solidsCode), EVERYWHERE, LAMP, ...matter),
    shaderOf(own('clear', clearCode), FORMS, EVERYWHERE, LAMP, ...matter),
    shaderOf(own('dark', darkCode), EVERYWHERE),
    shaderOf(own('light', lightCode), EVERYWHERE, LAMP),
    shaderOf(own('dots', dotsCode)),
    shaderOf(own('shown', shownCode), EVERYWHERE, LAMP),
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
  const bricksLayout = layout([
    ...bricks.map(() => ({ visibility: FRAGMENT, texture: { viewDimension: '3d' } }) as const),
    { visibility: FRAGMENT, sampler: {} },
  ]);
  const layoutOf = (...groups: GPUBindGroupLayout[]) => {
    return device.createPipelineLayout({ bindGroupLayouts: groups });
  };

  const depthStencil = {
    format: 'depth32float',
    depthWriteEnabled: true,
    depthCompare: 'greater',
  } as const satisfies GPUDepthStencilState;
  const strip = { topology: 'triangle-strip' } as const;
  /** Keeps which form is nearest at each pixel, or with no picture to write to only how near it is. */
  const nearestOf = async (
    label: string,
    [ofSolids, ofOthers]: readonly [solids: string, others: string],
    targets: readonly GPUColorTargetState[],
  ): Promise<Nearest> => {
    const shared = { layout: layoutOf(pictureLayout, matterLayout), depthStencil };
    const corner = { shaderLocation: 0, offset: 0, format: 'float32x4' } as const;
    const [solids, others] = await Promise.all([
      device.createRenderPipelineAsync({
        ...shared,
        label: `specimen: ${label}, for solids`,
        vertex: {
          module: formShader,
          entryPoint: 'put_solid',
          buffers: [{ arrayStride: BYTES_OF_FACES.corner, attributes: [corner] }],
        },
        fragment: { module: formShader, entryPoint: ofSolids, targets: [...targets] },
        primitive: { topology: 'triangle-list', cullMode: 'back' },
      }),
      device.createRenderPipelineAsync({
        ...shared,
        label: `specimen: ${label}`,
        vertex: { module: formShader, entryPoint: 'put' },
        fragment: { module: formShader, entryPoint: ofOthers, targets: [...targets] },
        primitive: strip,
      }),
    ]);
    return { solids, others };
  };
  const everywhere = (
    label: string,
    shader: GPUShaderModule,
    entryPoint: string,
    targets: readonly GPUColorTargetState[],
    corners = 'everywhere',
  ) => {
    return device.createRenderPipelineAsync({
      label: `specimen: ${label}`,
      layout: 'auto',
      vertex: { module: shader, entryPoint: corners },
      fragment: { module: shader, entryPoint, targets: [...targets] },
    });
  };
  type Looks = ReturnType<typeof knowsOnly>;
  const washedWith = (looks: Looks, hasGrains: boolean) => {
    return device.createRenderPipelineAsync({
      label: `specimen: washed${hasGrains ? ', with grains' : ''}`,
      layout: layoutOf(pictureLayout, matterLayout, nearestLayout, bricksLayout),
      vertex: { module: formShader, entryPoint: 'everywhere' },
      fragment: {
        module: formShader,
        entryPoint: 'washed',
        targets: [{ format: 'rgba8unorm' }, { format: 'rgba16float' }],
        constants: { ...looks, has_grains: hasGrains ? 1 : 0 },
      },
      // It lies as far away as anything can, so it leaves out every pixel behind which there is no form.
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'less' },
    });
  };
  const wide = { format: 'rgba16float' } as const;
  const clearWith = (looks: Looks) => {
    return device.createRenderPipelineAsync({
      label: 'specimen: clear',
      layout: layoutOf(pictureLayout, matterLayout, depthLayout, bricksLayout),
      vertex: { module: clearShader, entryPoint: 'put', constants: { draws_clear: 1 } },
      fragment: {
        module: clearShader,
        entryPoint: 'clear',
        targets: [
          { ...wide, blend: HIDES },
          { format: 'r16float', blend: OVER },
        ],
        constants: looks,
      },
      primitive: strip,
    });
  };
  const [
    found,
    shade,
    dotPipeline,
    darkPipeline,
    evenPipeline,
    bedPipeline,
    lightPipeline,
    lightOverPipeline,
    softPipeline,
    brightPipeline,
    acrossPipeline,
    downPipeline,
    shownPipeline,
    laidPipeline,
  ] = await Promise.all([
    nearestOf('nearest', ['found_solid', 'found'], [{ format: 'r32uint' }]),
    nearestOf('shade', ['shade_solid', 'shade'], []),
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
    device.createRenderPipelineAsync({
      label: 'specimen: bed',
      layout: layoutOf(pictureLayout, matterLayout),
      vertex: { module: formShader, entryPoint: 'laid_out' },
      fragment: { module: formShader, entryPoint: 'bedded', targets: [{ format: 'r32uint' }] },
      depthStencil,
    }),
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
    everywhere('shown', shownShader, 'shown', [wide], 'taken'),
    everywhere('laid over', shownShader, 'laid_over', [{ format, blend: COVERS }]),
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
  const roundAgain = device.createSampler({
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    addressModeW: 'repeat',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const patterns = group(bricksLayout, {
    ...bricks.map((brick) => brick.createView()),
    [bricks.length]: roundAgain,
  });
  const smooth = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const groupsOf = (
    pipeline: GPURenderPipeline,
    ...groups: Readonly<Record<number, GPUBindingResource>>[]
  ) => {
    return groups.map((resources, at) => group(pipeline.getBindGroupLayout(at), resources));
  };
  const picture = { 0: pictures.at(eyeSlot) };

  /** The pictures of one size, that of the lamp, and what the passes read of them. */
  const on = (inner: InnerPictures, surface: GPUTextureView) => {
    const seenByLamp = makeInnerPicture(chip, 'specimen: what the lamp sees', {
      width: TWO * SHADE_PIXELS,
      height: SHADE_PIXELS,
      format: 'depth32float',
    });
    const shades = seenByLamp.createView();
    const { nearest, depths, washes, facings, darkRough, dark, light, lenses, glows } = inner.views;
    const { soft, brightRough, brightAcross, bright, whole } = inner.views;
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
      shades,
      giveBack() {
        inner.giveBack();
        giveBackPicture(chip, seenByLamp);
      },
      groups: {
        washed: [eye, matterGroup, group(nearestLayout, { 0: nearest }), patterns],
        dark: groupsOf(darkPipeline, picture, { 0: facings, 1: depths }),
        even: groupsOf(evenPipeline, {}, { 2: darkRough }),
        light: lit(lightPipeline),
        lightOver: lit(lightOverPipeline),
        clear: [eye, matterGroup, group(depthLayout, { 0: depths }), patterns],
        dots: [eye, matterGroup],
        soften: groupsOf(softPipeline, picture, { 0: light, 1: lenses }),
        brightest: groupsOf(brightPipeline, picture, { 0: light, 2: smooth, 6: glows }),
        across: groupsOf(acrossPipeline, picture, { 0: brightRough, 2: smooth }),
        down: groupsOf(downPipeline, picture, { 0: brightAcross, 2: smooth }),
        shown: groupsOf(
          shownPipeline,
          { ...picture, 1: samples.at(0) },
          { 0: light, 1: lenses, 2: smooth, 3: soft, 4: bright, 6: glows, 7: depths, 8: surface },
        ),
        laid: groupsOf(laidPipeline, picture, { 2: smooth, 5: whole, 6: glows }),
      },
    };
  };
  type Now = ReturnType<typeof on>;
  let below: Below | undefined;
  let made: Now | undefined;
  /** What the passes draw on. They only run once something is shown, and that makes it. */
  const now = () => made as Now;
  /** They take more than half of what a whole picture may hold on the chip, and few pictures show a sample. */
  const isKept = keptWhileNeeded();
  function giveBack(): void {
    made?.giveBack();
    made = undefined;
  }

  /** What has been asked for, by the looks that it knows. Many specimens have the same ones. */
  const asked = new Map<string, Promise<Painters>>();
  /** What is there, for each specimen that it was asked for. */
  const painters = new Map<PageName, Painters>();
  async function paintersFor({ surfaces, block, pieces }: SpecimenOnPage): Promise<Painters> {
    const looks = knowsOnly(surfaces.map(({ look }) => look));
    const [washed, clear] = await Promise.all([
      washedWith(looks, block !== undefined),
      pieces.some(isClear) ? clearWith(looks) : undefined,
    ]);
    return { washed, ...(clear && { clear }) };
  }

  const held = new Map<PageName, Held>();
  let shown: readonly Shown[] = [];
  /** The surface that the first sample is cut from, while it goes on round it: which form it looks like, if it does. */
  let bed: { readonly like?: SpecimenOnPage['cutOut'] } | undefined;
  let drawn: Size = { width: 1, height: 1 };

  type Groups = keyof Now['groups'];
  const onto = (views: readonly (keyof Views)[], loadOp: GPULoadOp) => () => ({
    colorAttachments: views.map((name) => ({ view: now().views[name], loadOp, storeOp: 'store' as const })),
  });
  /** Keeps a pass to the pixels that are drawn, in a picture that has so many times fewer of them along each side. */
  const keepTo = (pass: GPURenderPassEncoder, fewer = 1) => {
    pass.setViewport(0, 0, Math.ceil(drawn.width / fewer), Math.ceil(drawn.height / fewer), 0, 1);
  };
  const start = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, groups: Groups) => {
    pass.setPipeline(pipeline);
    for (const [at, group] of now().groups[groups].entries()) pass.setBindGroup(at, group);
  };

  const isAny = () => shown.length > 0;
  /** Runs a pass that works on every pixel. */
  const step = (
    name: string,
    pipeline: GPURenderPipeline,
    groups: Groups,
    views: readonly (keyof Views)[],
    { loadOp = 'clear', isNeeded = isAny }: Partial<Pick<DrawPass, 'isNeeded'>> & { loadOp?: GPULoadOp } = {},
  ): DrawPass => ({
    name: `specimen: ${name}`,
    isNeeded,
    onto: onto(views, loadOp),
    draw(pass) {
      keepTo(pass, FEWER[views[0] as keyof Views]);
      start(pass, pipeline, groups);
      pass.draw(3);
    },
  });

  function drawPieces(
    pass: GPURenderPassEncoder,
    place: number,
    which: (piece: PieceOnPage, nth: number) => boolean,
  ): void {
    for (const [nth, piece] of (shown[place]?.held.entry.pieces ?? []).entries()) {
      if (which(piece, nth)) pass.draw(4, piece.forms[1] * copiesOf(piece), 0, firstOf(place, nth));
    }
  }
  /** Draws whatever hides what lies behind it: the solids as triangles, and then all else. */
  function drawNearest(pass: GPURenderPassEncoder, place: number, by: Nearest): void {
    const { entry, slot, solids } = (shown[place] as Shown).held;
    pass.setPipeline(by.solids);
    pass.setVertexBuffer(0, corners.buffer, corners.at(slot).offset);
    pass.setIndexBuffer(triangles.buffer, 'uint16', triangles.at(slot).offset);
    for (const [nth, { own }] of solids.entries()) {
      const [first, count] = own;
      if (count === 0) continue;
      pass.drawIndexed(count, copiesOf(entry.pieces[nth] as PieceOnPage), first, 0, firstOf(place, nth));
    }
    pass.setPipeline(by.others);
    drawPieces(pass, place, (piece, nth) => isSolid(piece) && !solids[nth]?.isAll);
  }
  /** Draws one of the samples: the first one over the whole picture, and the second one where it has opened. */
  function passesFor(place: 0 | 1): Pass[] {
    const isInner = place === 1;
    const over = isInner ? ', of the inner one' : '';
    const isNeeded = () => shown.length > place;
    const loadOp = isInner ? 'load' : 'clear';
    return [
      {
        name: `specimen: nearest${over}`,
        isNeeded,
        onto: () => ({
          ...onto(['nearest'], 'clear')(),
          depthStencilAttachment: {
            view: now().views.depths,
            depthLoadOp: 'clear',
            depthClearValue: 0,
            depthStoreOp: 'store',
          },
        }),
        draw(pass) {
          keepTo(pass);
          pass.setBindGroup(0, eye);
          pass.setBindGroup(1, matterGroup);
          drawNearest(pass, place, found);
          if (isInner || !bed) return;
          const [piece, form] = bed.like ?? [0, 0];
          pass.setPipeline(bedPipeline);
          pass.draw(3, 1, 0, firstOf(place, piece) + form);
        },
      },
      {
        name: `specimen: washed${over}`,
        isNeeded,
        onto: () => ({
          ...onto(['washes', 'facings'], 'clear')(),
          depthStencilAttachment: { view: now().views.depths, depthReadOnly: true },
        }),
        draw(pass) {
          const { held, painters } = shown[place] as Shown;
          // Dots have no outside. Where a sample has nothing else, a chip would look for one at every pixel.
          if (!held.entry.pieces.some(isSolid)) return;
          keepTo(pass);
          start(pass, painters.washed, 'washed');
          pass.draw(3);
        },
      },
      step(`dark${over}`, darkPipeline, 'dark', ['darkRough'], { isNeeded }),
      step(`even${over}`, evenPipeline, 'even', ['dark'], { isNeeded }),
      isInner
        ? step('light over', lightOverPipeline, 'lightOver', ['light', 'lenses', 'glows'], {
            isNeeded,
            loadOp,
          })
        : step('light', lightPipeline, 'light', ['light', 'lenses']),
      {
        name: `specimen: clear${over}`,
        isNeeded: () => shown[place]?.painters.clear !== undefined,
        onto: onto(['light', 'lenses'], 'load'),
        draw(pass) {
          keepTo(pass);
          start(pass, (shown[place] as Shown).painters.clear as GPURenderPipeline, 'clear');
          drawPieces(pass, place, isClear);
        },
      },
      {
        name: `specimen: dots${over}`,
        // That of the first one clears what glowed in the picture before.
        isNeeded,
        onto: () => ({
          ...onto(['glows'], loadOp)(),
          depthStencilAttachment: { view: now().views.depths, depthReadOnly: true },
        }),
        draw(pass) {
          keepTo(pass);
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
      isNeeded: isAny,
      onto: () => ({
        colorAttachments: [],
        depthStencilAttachment: {
          view: now().shades,
          depthLoadOp: 'clear',
          depthClearValue: 0,
          depthStoreOp: 'store',
        },
      }),
      draw(pass) {
        pass.setBindGroup(0, lamp);
        pass.setBindGroup(1, matterGroup);
        for (const place of shown.keys()) {
          pass.setViewport(place * SHADE_PIXELS, 0, SHADE_PIXELS, SHADE_PIXELS, 0, 1);
          drawNearest(pass, place, shade);
        }
      },
    },
    ...passesFor(0),
    ...passesFor(1),
    step('soften', softPipeline, 'soften', ['soft']),
    step('brightest', brightPipeline, 'brightest', ['brightRough']),
    step('spread across', acrossPipeline, 'across', ['brightAcross']),
    step('spread down', downPipeline, 'down', ['bright']),
    step('shown', shownPipeline, 'shown', ['whole']),
    {
      name: 'specimen: laid over',
      isNeeded: isAny,
      onto: () => ({
        colorAttachments: [{ view: (below as Below).light, loadOp: 'load', storeOp: 'store' }],
      }),
      draw(pass) {
        keepTo(pass);
        start(pass, laidPipeline, 'laid');
        pass.draw(3);
      },
    },
  ];

  const stage: SpecimenStage = {
    async prepare(page, { entry }) {
      const { surfaces, block, pieces } = entry;
      const looks = Object.values(knowsOnly(surfaces.map(({ look }) => look)));
      const key = [...looks, block !== undefined, pieces.some(isClear)].join();
      const building = asked.get(key) ?? paintersFor(entry);
      asked.set(key, building);
      painters.set(page, await building);
    },
    canDraw: ({ samples }) => samples.every(({ page }) => painters.has(page)),
    take({ samples: seen, window }, pages, drawn) {
      const keep = new Set(seen?.samples.map(({ page }) => page));
      for (const page of keep) {
        const known = stage.has(page) ? undefined : pages.specimen(page);
        if (known) stage.letIn(page, known, keep);
      }
      stage.show(seen, window.beat, drawn);
    },
    has: (page) => held.has(page),
    letIn(page, { header, specimen: { entry, rows: written }, solids }, keep) {
      if (held.has(page)) return true;
      let slot = rows.slots.take();
      if (slot === undefined) {
        const out = [...held].find(([other]) => !keep.has(other));
        if (!out) return false;
        held.delete(out[0]);
        slot = out[1].slot;
      }
      const own = cloudsOf(entry.pieces);
      rows.write(slot, written);
      stuffs.write(slot, stuffNumbers(entry.surfaces));
      sorts.write(slot, sortNumbers(entry.block?.sorts ?? []));
      pieces.write(slot, piecesNumbers(entry.pieces));
      clouds.write(slot, cloudNumbers(own, entry.surfaces));
      corners.write(slot, solids.corners);
      triangles.write(slot, solids.triangles);
      held.set(page, { slot, entry, rows: rowsOf(header), clouds: own, solids: solids.pieces });
      return true;
    },
    over(picture) {
      below = picture;
      giveBack();
    },
    show(plan, beat, size) {
      shown = (plan?.samples ?? []).flatMap((sample) => {
        const [known, own] = [held.get(sample.page), painters.get(sample.page)];
        return known && own ? [{ held: known, painters: own, seen: sample }] : [];
      });
      if (!isKept(shown.length > 0)) giveBack();
      if (!plan || !below || shown.length === 0) {
        shown = [];
        return;
      }
      made ??= on(makePictures(chip, below.room), below.light);
      drawn = size;
      const { opening, perspective, lamp } = plan;
      // Where the outer one of two is not held yet, the inner one is not cut from anything either.
      const cut = shown[0]?.seen === plan.samples[0] ? plan.cut : undefined;
      const { cutOut: like, round } = shown[0]?.held.entry ?? {};
      bed = cut?.sunk === undefined ? undefined : { ...(like && { like }) };
      const numbers = { ...drawn, perspective, beat, lamp, opening, cut };
      const looks = like || round !== undefined ? 'with a look' : 'plain';
      pictures.write(eyeSlot, pictureNumbers({ ...numbers, bed: bed && looks }));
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
  return stage;
}

const isSolid = ({ hasSolid, forms }: PieceOnPage) => hasSolid && forms[1] > 0;
const isClear = ({ hasClear, forms }: PieceOnPage) => hasClear && forms[1] > 0;

/** The number of the first of what one piece of a sample is drawn as. The others follow it. */
function firstOf(place: number, nth: number): number {
  return ((place << SAMPLE_AT) | (nth << PIECE_AT)) >>> 0;
}

/** Lays a colour over what is there, by how much of the pixel it covers. */
const OVER: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};
/** The same, and the last number of a pixel goes on telling how much is still seen of what is solid behind it. */
const HIDES: GPUBlendState = { ...OVER, alpha: { srcFactor: 'zero', dstFactor: 'one-minus-src-alpha' } };
/** The same, for something that says itself how much of the pixel it covers. */
const COVERS: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
};
/** Adds light to what is there. */
const ADDED: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};
