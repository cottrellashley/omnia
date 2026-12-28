import type { Chip } from '../../gpu/chip.ts';
import type { Pass } from '../../gpu/passes.ts';
import { makeInnerPicture } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import { ROOM, TOGETHER } from '../../plan/space.ts';
import { makeBillows } from './billows.ts';
import glowCode from './glow.wgsl?raw';
import halosCode from './halos.wgsl?raw';
import laidCode from './laid.wgsl?raw';
import type { Size } from './lens.ts';
import membersCode from './members.wgsl?raw';
import starsCode from './stars.wgsl?raw';
import { BYTES, type SpaceSeen, written } from './write.ts';

export interface SpaceStage {
  /** Its passes, in the order that they run. They add light to what was drawn before them, and take some of it away. */
  readonly passes: readonly Pass[];
  /** Says what the next picture shows. */
  show(seen: SpaceSeen): void;
}

const ADD: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};
/** Lays light over a picture, and leaves so much of what is behind as its fourth number says. */
const LAY: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'src-alpha' },
  alpha: { srcFactor: 'zero', dstFactor: 'src-alpha' },
};
const INNER = 'rgba16float';

/** Builds what draws space, for pictures of one size. It draws onto light that may be brighter than a screen can show. */
export async function buildSpace(
  chip: Chip,
  size: Size,
  light: GPUTextureView,
  format: GPUTextureFormat,
): Promise<SpaceStage> {
  const { device } = chip;
  const drawing = async (
    name: string,
    code: string,
    onto: GPUTextureFormat,
    blend: GPUBlendState,
    strip = false,
  ) => {
    const module = await buildShader(chip, `engine/stages/space/${name}.wgsl`, code);
    return await device.createRenderPipelineAsync({
      label: name,
      layout: 'auto',
      vertex: { module },
      fragment: { module, targets: [{ format: onto, blend }] },
      primitive: { topology: strip ? 'triangle-strip' : 'triangle-list' },
    });
  };
  const layingOut = async () => {
    const module = await buildShader(chip, 'engine/stages/space/members.wgsl', membersCode);
    return await device.createComputePipelineAsync({ label: 'members', layout: 'auto', compute: { module } });
  };
  const [members, stars, glow, laid, halos, billows] = await Promise.all([
    layingOut(),
    drawing('stars', starsCode, format, ADD),
    drawing('glow', glowCode, INNER, LAY, true),
    drawing('laid', laidCode, format, LAY),
    drawing('halos', halosCode, INNER, ADD),
    makeBillows(chip),
  ]);

  const buffers = makeBuffers(device);
  const laidOut = device.createBuffer({
    label: 'members laid out',
    size: ROOM.eighths * TOGETHER * 32,
    usage: GPUBufferUsage.STORAGE,
  });
  const corners = makeCorners(device);
  const inner = (name: string, part: number) => {
    const [width, height] = [Math.ceil(size.across / part), Math.ceil(size.down / part)];
    return makeInnerPicture(chip, name, { width, height, format: INNER }).createView();
  };
  // Both are smooth, so they are worked out with fewer pixels than the picture has.
  const glowing = inner('glow', 2);
  const haloed = inner('halos', 4);
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const reads = (pipeline: GPUComputePipeline | GPURenderPipeline, all: readonly GPUBindingResource[]) => {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: all.map((resource, binding) => ({ binding, resource })),
    });
  };
  const { picture, swarms, bands, cells, eighths, lens, sight, things, matters } = buffers;
  const membersRead = reads(
    members,
    [picture, swarms, bands, cells, eighths, laidOut].map((buffer) => ({ buffer })),
  );
  const starsRead = reads(stars, [{ buffer: lens }, { buffer: laidOut }]);
  const halosRead = reads(halos, [{ buffer: lens }, { buffer: laidOut }]);
  const glowReads = reads(glow, [
    { buffer: sight },
    { buffer: things },
    { buffer: matters },
    billows.view,
    billows.sampler,
  ]);
  const laidReads = reads(laid, [glowing, between, haloed]);

  const count = { eighths: 0, things: 0 };
  const drawPoints = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, read: GPUBindGroup) => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, read);
    pass.setIndexBuffer(corners, 'uint16');
    pass.drawIndexed(TOGETHER * 6, count.eighths);
  };
  return {
    show(seen) {
      const { buffers: numbers, things: seenThings } = written(seen, size);
      count.eighths = Math.min(ROOM.eighths, numbers.eighths.length);
      count.things = seenThings;
      for (const name of Object.keys(buffers) as (keyof typeof buffers)[]) {
        const data = numbers[name];
        if (data.byteLength > 0) device.queue.writeBuffer(buffers[name], 0, data);
      }
    },
    passes: [
      {
        name: 'members laid out',
        work(pass) {
          pass.setPipeline(members);
          pass.setBindGroup(0, membersRead);
          pass.dispatchWorkgroups(count.eighths);
        },
      },
      {
        name: 'glow',
        onto: () => cleared(glowing),
        draw(pass) {
          pass.setPipeline(glow);
          pass.setBindGroup(0, glowReads);
          pass.draw(4, count.things);
        },
      },
      {
        name: 'halos',
        onto: () => cleared(haloed),
        draw: (pass) => drawPoints(pass, halos, halosRead),
      },
      {
        name: 'space',
        onto: () => ({ colorAttachments: [{ view: light, loadOp: 'load', storeOp: 'store' }] }),
        draw(pass) {
          pass.setPipeline(laid);
          pass.setBindGroup(0, laidReads);
          pass.draw(3);
          drawPoints(pass, stars, starsRead);
        },
      },
    ],
  };
}

function cleared(view: GPUTextureView): GPURenderPassDescriptor {
  return { colorAttachments: [{ view, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] };
}

function makeBuffers(device: GPUDevice) {
  const make = (label: keyof typeof BYTES, usage: GPUBufferUsageFlags) => {
    return device.createBuffer({ label, size: BYTES[label], usage: usage | GPUBufferUsage.COPY_DST });
  };
  const { STORAGE, UNIFORM } = GPUBufferUsage;
  return {
    picture: make('picture', UNIFORM),
    lens: make('lens', UNIFORM),
    sight: make('sight', UNIFORM),
    swarms: make('swarms', STORAGE),
    bands: make('bands', STORAGE),
    cells: make('cells', STORAGE),
    eighths: make('eighths', STORAGE),
    things: make('things', STORAGE),
    matters: make('matters', STORAGE),
  };
}

/** The corners of 64 squares, which are drawn in one go: two triangles for each. */
function makeCorners(device: GPUDevice): GPUBuffer {
  const usage = GPUBufferUsage.INDEX;
  const buffer = device.createBuffer({
    label: 'corners',
    size: TOGETHER * 12,
    usage,
    mappedAtCreation: true,
  });
  const squares = Array.from({ length: TOGETHER }, (_, one) =>
    [0, 1, 2, 2, 1, 3].map((corner) => 4 * one + corner),
  );
  new Uint16Array(buffer.getMappedRange()).set(squares.flat());
  buffer.unmap();
  return buffer;
}
