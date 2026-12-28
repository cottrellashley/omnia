import type { Chip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import type { Eye, Size } from './eye.ts';
import eyeCode from './eye.wgsl?raw';
import { isSeen, type Run, runsOf } from './groups.ts';
import { BYTES_A_STROKE, type Group, levelAt, type Strokes } from './strokes.ts';
import strokesCode from './strokes.wgsl?raw';

/** Into how many parts a stroke is cut, so that it can bend and grow thin. */
const SHORT = 3;
const LONG = 6;

/** What draws the strokes of a scene in their last pass. */
export interface Ink {
  readonly eyeLayout: GPUBindGroupLayout;
  readonly eyeGroup: GPUBindGroup;
  /** Picks the strokes that a picture shows, and gives back how many they are. */
  look(eye: Eye, screen: Size): number;
  draw(pass: GPURenderPassEncoder): void;
}

/** What may stand in front of a stroke, and what may keep the lamp from it. */
export interface Before {
  readonly depths: GPUTextureView;
  readonly shades: GPUTextureView;
}

export async function buildInk(
  chip: Chip,
  format: GPUTextureFormat,
  strokes: Strokes,
  eyeBuffer: GPUBuffer,
  { depths, shades }: Before = nothingBefore(chip),
): Promise<Ink> {
  const { device } = chip;
  const { bytes, groups } = strokes.packed();
  chip.held.set('strokes', bytes.byteLength);
  const strokeBuffer = device.createBuffer({
    ...{ label: 'strokes', size: Math.max(BYTES_A_STROKE, bytes.byteLength) },
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(strokeBuffer, 0, bytes);

  const visibility = GPUShaderStage.FRAGMENT;
  const eyeLayout = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | visibility, buffer: { type: 'uniform' } }],
  });
  const reads = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility, texture: { sampleType: 'depth' } },
      { binding: 1, visibility, sampler: { type: 'non-filtering' } },
      { binding: 2, visibility, texture: { sampleType: 'depth' } },
      { binding: 3, visibility, sampler: { type: 'comparison' } },
    ],
  });
  const eyeGroup = device.createBindGroup({
    layout: eyeLayout,
    entries: [{ binding: 0, resource: { buffer: eyeBuffer } }],
  });
  const readGroup = device.createBindGroup({
    layout: reads,
    entries: [
      { binding: 0, resource: depths },
      { binding: 1, resource: device.createSampler() },
      { binding: 2, resource: shades },
      {
        binding: 3,
        resource: device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' }),
      },
    ],
  });
  const shader = await buildShader(chip, 'apps/look/draw/strokes.wgsl', eyeCode + strokesCode);
  const [shortPipeline, longPipeline] = await Promise.all(
    [SHORT, LONG].map((parts) => {
      return device.createRenderPipelineAsync({
        label: `ink in ${parts} parts`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [eyeLayout, reads] }),
        vertex: { module: shader, entryPoint: 'drawn', buffers: [LAYOUT], constants: { parts } },
        fragment: { module: shader, entryPoint: 'inked', targets: [{ format, blend: OVER }] },
        primitive: { topology: 'triangle-strip' },
      });
    }),
  );

  let [short, long]: [readonly Run[], readonly Run[]] = [[], []];
  return {
    eyeLayout,
    eyeGroup,
    look(eye, screen) {
      const shown = shownIn(groups, eye, screen);
      // The strokes of a level that has only just begun are short, and need fewer corners.
      const isShort = (one: Group) => !one.isName && levelAt(eye.width) - one.level < 2;
      short = runsOf(shown.filter(isShort));
      long = runsOf(shown.filter((one) => !isShort(one)));
      return shown.reduce((sum, { count }) => sum + count, 0);
    },
    draw(pass) {
      pass.setBindGroup(0, eyeGroup);
      pass.setBindGroup(1, readGroup);
      pass.setVertexBuffer(0, strokeBuffer);
      for (const [parts, pipeline, runs] of [
        [SHORT, shortPipeline, short],
        [LONG, longPipeline, long],
      ] as const) {
        if (pipeline === undefined) continue;
        pass.setPipeline(pipeline);
        for (const { first, count } of runs) pass.draw(2 * (parts + 1), count, 0, first);
      }
    },
  };
}

/** Where nothing has been drawn before the ink, nothing hides it. */
function nothingBefore({ device }: Chip): Before {
  const nothing = device.createTexture({
    ...{ label: 'nothing', size: [1, 1], format: 'depth32float' },
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  });
  const view = nothing.createView();
  const commands = device.createCommandEncoder();
  commands
    .beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: { view, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
    })
    .end();
  device.queue.submit([commands.finish()]);
  return { depths: view, shades: view };
}

/** How the chip reads a stroke. */
export const LAYOUT: GPUVertexBufferLayout = {
  arrayStride: BYTES_A_STROKE,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x4' },
    { shaderLocation: 1, offset: 16, format: 'float32x4' },
    { shaderLocation: 2, offset: 32, format: 'float32x4' },
    { shaderLocation: 3, offset: 48, format: 'float32x2' },
    { shaderLocation: 4, offset: 56, format: 'uint32x4' },
    { shaderLocation: 5, offset: 72, format: 'float16x4' },
    { shaderLocation: 6, offset: 80, format: 'float16x4' },
    { shaderLocation: 7, offset: 88, format: 'float16x2' },
  ],
};

/** Lays a colour over what is there, by how much of the pixel it covers. */
export const OVER: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
};

/** The groups that a picture may show: they have begun, something of them stands at the date, and they lie in it. */
export function shownIn(groups: readonly Group[], eye: Eye, screen: Size): readonly Group[] {
  const [level, date] = [levelAt(eye.width), eye.date];
  return groups.filter((one) => {
    if (one.level >= level || date < one.life[0] || date >= one.life[1]) return false;
    return one.isName || isSeen(one, eye, screen);
  });
}
