import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { bakeHills } from '../../../engine/shared/hills.ts';
import { makePrints } from '../../../engine/shared/prints.ts';
import { LOOKS_OF_GROUNDS, looksBuiltLate } from '../../../kit/looks/cover.ts';
import { drawnLikeLate, numberOfGround } from '../../../kit/looks/grounds.ts';
import { inNumbers, PAINT_BYTES, PAINTS } from '../../../kit/looks/themes.ts';
import { DRAWN, EYE, FILLED, LAID, NOISE, STRIPES } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

/** A picture of one sort of ground. */
export interface GroundAsked {
  readonly look: string;
  /** The place in the middle, on the pattern of the ground, and how many metres the shorter side shows. */
  readonly middle: readonly [number, number];
  /** From which square of 6,144 m the place is told, as each page of the engine tells it from its own. Else from the one that it lies in. */
  readonly from?: readonly [number, number];
  readonly width: number;
  /** How far the eye leans back, in degrees. */
  readonly leans: number;
  /** Where the lamp stands: from which side, in degrees from the top of the picture to the right, and how high. */
  readonly lamp: readonly [side: number, high: number];
  readonly size: readonly [across: number, down: number];
  readonly isBare?: boolean;
  /** How many leaves are out, and how far they have turned, are young and are withered. In summer all are out and none is. */
  readonly year?: readonly [out: number, turned: number, young: number, withered: number];
  readonly theme?: keyof typeof PAINTS;
}

export interface WildsPage {
  /** Draws it, and gives its pixels: red, green, blue and one more, as amounts of light from 0 to 1. */
  draw(asked: GroundAsked): Promise<number[]>;
}

declare global {
  var wilds: WildsPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const bricks = await bakeHills(chip);
const { prints, plates } = await makePrints(chip);
const canvas = document.querySelector('#ground') as HTMLCanvasElement;
const shown = canvas.getContext('webgpu') as GPUCanvasContext;
const format = 'rgba8unorm';
// Not every look reads every brick, so the page says itself what it binds.
const brickEntry = { visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '3d' } } as const;
const layout = device.createBindGroupLayout({
  entries: [
    { visibility: GPUShaderStage.FRAGMENT, buffer: {} },
    { visibility: GPUShaderStage.FRAGMENT, buffer: {} },
    { visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ...bricks.map(() => brickEntry),
  ].map((entry, binding) => ({ binding, ...entry })),
});
const flat = { visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d-array' } } as const;
const printed = device.createBindGroupLayout({
  entries: [
    { binding: 0, ...flat },
    { binding: 1, ...flat },
  ],
});
const readsPrinted = device.createBindGroup({
  layout: printed,
  entries: [prints, plates].map((one, binding) => ({
    binding,
    resource: one.createView({ dimension: '2d-array' }),
  })),
});
/** What draws each ground, by its number. A ground gets its own once it is asked for. */
const pipelines = new Map<number, Promise<GPURenderPipeline>>();
async function pipelineFor(look: number): Promise<GPURenderPipeline> {
  const looks = drawnLikeLate(look) !== undefined ? looksBuiltLate(look) : LOOKS_OF_GROUNDS;
  const pieces = [EYE, FILLED, LAID, NOISE, STRIPES, DRAWN, looks];
  const module = await buildShader(chip, 'tests/kit/wilds/ask.wgsl', code, ...pieces);
  return device.createRenderPipelineAsync({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout, printed] }),
    vertex: { module },
    fragment: { module, targets: [{ format: `${format}-srgb` }] },
  });
}
const roundAgain = device.createSampler({
  addressModeU: 'repeat',
  addressModeV: 'repeat',
  addressModeW: 'repeat',
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
});

globalThis.wilds = {
  async draw({
    look,
    middle,
    from,
    width,
    leans,
    lamp,
    size,
    isBare = false,
    year = [1, 0, 0, 0],
    theme = 'ink',
  }) {
    const squares = from ?? middle.map((place) => Math.floor(place / 6144));
    const { COPY_DST, UNIFORM, MAP_READ } = GPUBufferUsage;
    const number = numberOfGround(look);
    const shares = drawnLikeLate(number) ?? number;
    const building = pipelines.get(shares) ?? pipelineFor(number);
    pipelines.set(shares, building);
    const pipeline = await building;
    [canvas.width, canvas.height] = size;
    shown.configure({ device, format, viewFormats: [`${format}-srgb`], usage: 0x10 | 0x1 });
    const [side, high] = lamp.map((degrees) => (degrees * Math.PI) / 180) as [number, number];
    const asked = device.createBuffer({ size: 80, usage: UNIFORM | COPY_DST });
    const given = new DataView(new ArrayBuffer(80));
    const numbers = [
      ...middle.map((place, way) => place - 6144 * (squares[way] as number)),
      width,
      Math.cos((leans * Math.PI) / 180),
      Math.sin(side) * Math.cos(high),
      Math.cos(side) * Math.cos(high),
      Math.sin(high),
    ];
    for (const [at, number] of numbers.entries()) given.setFloat32(4 * at, number, true);
    given.setUint32(28, number, true);
    given.setFloat32(32, size[0], true);
    given.setFloat32(36, size[1], true);
    given.setUint32(40, isBare ? 1 : 0, true);
    given.setFloat32(48, middle[0] % 96, true);
    given.setFloat32(52, middle[1] % 96, true);
    given.setFloat32(56, squares[0] as number, true);
    given.setFloat32(60, squares[1] as number, true);
    for (const [at, share] of year.entries()) given.setFloat32(64 + 4 * at, share, true);
    device.queue.writeBuffer(asked, 0, given);
    const paints = device.createBuffer({ size: PAINT_BYTES, usage: UNIFORM | COPY_DST });
    device.queue.writeBuffer(paints, 0, inNumbers(PAINTS[theme]));
    const picture = shown.getCurrentTexture();
    const commands = device.createCommandEncoder();
    const pass = commands.beginRenderPass({
      colorAttachments: [
        { view: picture.createView({ format: `${format}-srgb` }), loadOp: 'clear', storeOp: 'store' },
      ],
    });
    pass.setPipeline(pipeline);
    const reads = [
      { buffer: asked },
      { buffer: paints },
      roundAgain,
      ...bricks.map((one) => one.createView()),
    ];
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout,
        entries: reads.map((resource, binding) => ({ binding, resource })),
      }),
    );
    pass.setBindGroup(1, readsPrinted);
    pass.draw(3);
    pass.end();
    const row = 256 * Math.ceil((4 * size[0]) / 256);
    const back = device.createBuffer({ size: row * size[1], usage: MAP_READ | COPY_DST });
    commands.copyTextureToBuffer({ texture: picture }, { buffer: back, bytesPerRow: row }, [...size]);
    device.queue.submit([commands.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const bytes = new Uint8Array(back.getMappedRange());
    const told = Array.from({ length: size[1] }, (_, down) => [
      ...bytes.subarray(row * down, row * down + 4 * size[0]),
    ]).flat();
    for (const buffer of [asked, paints, back]) buffer.destroy();
    return told;
  },
};
