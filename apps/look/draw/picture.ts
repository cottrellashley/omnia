import type { Chip } from '../../../engine/gpu/chip.ts';
import type { Pass } from '../../../engine/gpu/passes.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { BLOTS, makeBlots } from './blots.ts';
import { BYTES_OF_EYE, type Eye, numbersOf, type Size, TO_LAMP } from './eye.ts';
import eyeCode from './eye.wgsl?raw';
import { BYTES_A_CORNER } from './faces.ts';
import facesCode from './faces.wgsl?raw';
import finalCode from './final.wgsl?raw';
import { isLit, isSeen, type Run, runsOf } from './groups.ts';
import { BYTES_OF_RULE, type Hatching, hatchingFor } from './hatch.ts';
import hatchCode from './hatch.wgsl?raw';
import { buildInk, OVER } from './ink.ts';
import lightCode from './light.wgsl?raw';
import type { Scene } from './solids.ts';
import { widthOf } from './strokes.ts';

export interface Sizes {
  readonly screen: Size;
  /** The size that surfaces, light and washes are worked at. */
  readonly inner: Size;
  /** The side of the picture that the lamp sees, in pixels. */
  readonly shade: number;
}

export interface Picture {
  readonly passes: readonly Pass[];
  /** Says what the next picture shows. */
  look(eye: Eye): void;
  /** What the last picture held, for the record of what the look costs. */
  readonly counts: { strokes: number; shades: number; triangles: number };
}

/** Builds what draws a scene: its surfaces, their shadows, the light, the sheet and the ink. */
export async function buildPicture(
  chip: Chip,
  format: GPUTextureFormat,
  { faces, strokes }: Scene,
  { screen, inner, shade }: Sizes,
): Promise<Picture> {
  const { device } = chip;
  const buffer = (label: string, data: ArrayBufferView<ArrayBuffer>, usage: GPUBufferUsageFlags) => {
    const size = Math.max(16, Math.ceil(data.byteLength / 4) * 4);
    chip.held.set(label, size);
    const made = device.createBuffer({ label, size, usage: usage | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(made, 0, data);
    return made;
  };
  const target = (label: string, { width, height }: Size, texture: GPUTextureFormat, bytes: number) => {
    chip.held.set(label, width * height * bytes);
    const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
    return device.createTexture({ label, size: [width, height], format: texture, usage }).createView();
  };

  const { corners, order, groups: tiles } = faces.packed();
  const cornerBuffer = buffer('faces', corners, GPUBufferUsage.VERTEX);
  const orderBuffer = buffer('order', order, GPUBufferUsage.INDEX);
  const ruleBuffer = buffer('rule of the shade', new Uint8Array(BYTES_OF_RULE), GPUBufferUsage.UNIFORM);
  const eyeBuffer = buffer('eye', new Uint8Array(BYTES_OF_EYE), GPUBufferUsage.UNIFORM);

  const washes = target('washes', inner, 'rgba8unorm', 4);
  const facings = target('facings', inner, 'rgba8unorm', 4);
  const things = target('things', inner, 'r32uint', 4);
  const depths = target('depths', inner, 'depth32float', 4);
  const shades = target('shades', { width: shade, height: shade }, 'depth32float', 4);
  const washed = target('washed', inner, 'rgba8unorm', 4);
  const blots = device.createTexture({
    label: 'blots',
    size: [BLOTS, BLOTS],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: blots }, makeBlots(), { bytesPerRow: 4 * BLOTS }, [BLOTS, BLOTS]);

  const smoothOut = device.createSampler({
    ...{ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' },
  });
  const enlarging = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const inShade = device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' });

  const ink = await buildInk(chip, format, strokes, eyeBuffer, { depths, shades });
  const { eyeLayout, eyeGroup } = ink;
  const [facesShader, lightShader, finalShader, hatchShader] = await Promise.all([
    buildShader(chip, 'apps/look/draw/faces.wgsl', eyeCode + facesCode),
    buildShader(chip, 'apps/look/draw/light.wgsl', eyeCode + lightCode),
    buildShader(chip, 'apps/look/draw/final.wgsl', eyeCode + finalCode),
    buildShader(chip, 'apps/look/draw/hatch.wgsl', eyeCode + hatchCode),
  ]);

  const layoutOf = (label: string, ...entries: Omit<GPUBindGroupLayoutEntry, 'binding' | 'visibility'>[]) => {
    return device.createBindGroupLayout({
      label,
      entries: entries.map((entry, binding) => ({ binding, visibility: GPUShaderStage.FRAGMENT, ...entry })),
    });
  };
  const float = { texture: { sampleType: 'float' } } as const;
  const depth = { texture: { sampleType: 'depth' } } as const;
  const filtering = { sampler: { type: 'filtering' } } as const;
  const comparing = { sampler: { type: 'comparison' } } as const;
  const facesReads = layoutOf('faces', float, filtering);
  const lightReads = layoutOf('light', float, float, depth, depth, comparing);
  const finalReads = layoutOf('final', float, filtering, float);
  const hatchReads = layoutOf('hatch', float, filtering);
  const pipelineLayout = (...reads: GPUBindGroupLayout[]) => {
    return device.createPipelineLayout({ bindGroupLayouts: [eyeLayout, ...reads] });
  };

  const cornerLayout: GPUVertexBufferLayout = {
    arrayStride: BYTES_A_CORNER,
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'snorm8x4' },
      { shaderLocation: 2, offset: 16, format: 'unorm8x4' },
      { shaderLocation: 3, offset: 20, format: 'float32x4' },
      { shaderLocation: 4, offset: 36, format: 'float32x2' },
      { shaderLocation: 5, offset: 44, format: 'float16x2' },
      { shaderLocation: 6, offset: 48, format: 'uint32' },
      { shaderLocation: 7, offset: 52, format: 'uint8x4' },
    ],
  };
  const nearer = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' } as const;
  const [facesPipeline, shadePipeline, lightPipeline, finalPipeline, hatchPipeline] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'faces',
      layout: pipelineLayout(facesReads),
      vertex: { module: facesShader, entryPoint: 'stood', buffers: [cornerLayout] },
      fragment: {
        module: facesShader,
        targets: [{ format: 'rgba8unorm' }, { format: 'rgba8unorm' }, { format: 'r32uint' }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: nearer,
    }),
    device.createRenderPipelineAsync({
      label: 'shades',
      layout: pipelineLayout(),
      vertex: { module: facesShader, entryPoint: 'shading', buffers: [cornerLayout] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { ...nearer, depthBias: 1, depthBiasSlopeScale: 1.5 },
    }),
    device.createRenderPipelineAsync({
      label: 'light',
      layout: pipelineLayout(lightReads),
      vertex: { module: lightShader },
      fragment: { module: lightShader, targets: [{ format: 'rgba8unorm' }] },
    }),
    device.createRenderPipelineAsync({
      label: 'sheet',
      layout: pipelineLayout(finalReads),
      vertex: { module: finalShader },
      fragment: { module: finalShader, targets: [{ format }] },
    }),
    device.createRenderPipelineAsync({
      label: 'hatch',
      layout: pipelineLayout(hatchReads, eyeLayout),
      vertex: { module: hatchShader },
      fragment: { module: hatchShader, targets: [{ format, blend: OVER }] },
      primitive: { topology: 'triangle-strip' },
    }),
  ]);

  const group = (layout: GPUBindGroupLayout, ...resources: GPUBindingResource[]) => {
    return device.createBindGroup({
      layout,
      entries: resources.map((resource, binding) => ({ binding, resource })),
    });
  };
  const facesGroup = group(facesReads, blots.createView(), smoothOut);
  const lightGroup = group(lightReads, washes, facings, depths, shades, inShade);
  const finalGroup = group(finalReads, washed, enlarging, blots.createView());
  const hatchGroup = group(hatchReads, washed, enlarging);
  const ruleGroup = group(eyeLayout, { buffer: ruleBuffer });

  let hatching: Hatching = { numbers: new ArrayBuffer(BYTES_OF_RULE), count: 0 };
  let [lying, shading]: [readonly Run[], readonly Run[]] = [[], []];
  const counts = { strokes: 0, shades: 0, triangles: 0 };
  const clear = (view: GPUTextureView, clearValue: GPUColor) => {
    return { view, clearValue, loadOp: 'clear', storeOp: 'store' } as const;
  };
  const cleared = (view: GPUTextureView) => {
    return { view, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } as const;
  };
  const passes: Pass[] = [
    {
      name: 'shadow',
      onto: () => ({ colorAttachments: [], depthStencilAttachment: cleared(shades) }),
      draw(pass) {
        pass.setPipeline(shadePipeline);
        pass.setBindGroup(0, eyeGroup);
        pass.setVertexBuffer(0, cornerBuffer);
        pass.setIndexBuffer(orderBuffer, 'uint32');
        for (const { first, count } of shading) pass.drawIndexed(count, 1, first);
      },
    },
    {
      name: 'surfaces',
      onto: () => ({
        colorAttachments: [
          clear(washes, [1, 1, 1, 0]),
          clear(facings, [0.5, 0.5, 1, 0]),
          clear(things, [0, 0, 0, 0]),
        ],
        depthStencilAttachment: cleared(depths),
      }),
      draw(pass) {
        pass.setPipeline(facesPipeline);
        pass.setBindGroup(0, eyeGroup);
        pass.setBindGroup(1, facesGroup);
        pass.setVertexBuffer(0, cornerBuffer);
        pass.setIndexBuffer(orderBuffer, 'uint32');
        for (const { first, count } of lying) pass.drawIndexed(count, 1, first);
      },
    },
    {
      name: 'light',
      onto: () => ({ colorAttachments: [clear(washed, [0, 0, 0, 1])] }),
      draw(pass) {
        pass.setPipeline(lightPipeline);
        pass.setBindGroup(0, eyeGroup);
        pass.setBindGroup(1, lightGroup);
        pass.draw(3);
      },
    },
    {
      name: 'ink and paper',
      onto: (view) => ({ colorAttachments: [clear(view, [1, 1, 1, 1])] }),
      draw(pass) {
        pass.setPipeline(finalPipeline);
        pass.setBindGroup(0, eyeGroup);
        pass.setBindGroup(1, finalGroup);
        pass.draw(3);
        pass.setPipeline(hatchPipeline);
        pass.setBindGroup(1, hatchGroup);
        pass.setBindGroup(2, ruleGroup);
        pass.draw(10, hatching.count);
        ink.draw(pass);
      },
    },
  ];

  return {
    passes,
    counts,
    look(eye) {
      const numbers = numbersOf(eye, screen, inner, shade);
      device.queue.writeBuffer(eyeBuffer, 0, numbers);
      hatching = hatchingFor(eye, screen);
      device.queue.writeBuffer(ruleBuffer, 0, hatching.numbers);
      // What has not begun to grow at this width is not even handed to the chip.
      const there = tiles.filter(({ level }) => level === 0 || eye.width < widthOf(level));
      lying = runsOf(there.filter((one) => isSeen(one, eye, screen)));
      shading = runsOf(there.filter((one) => isLit(one, numbers.subarray(TO_LAMP))));
      counts.strokes = ink.look(eye, screen);
      counts.shades = hatching.count;
      counts.triangles = [...lying, ...shading].reduce((sum, { count }) => sum + count / 3, 0);
    },
  };
}
