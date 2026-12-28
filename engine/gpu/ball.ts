import ballCode from './ball.wgsl?raw';
import type { Chip } from './chip.ts';
import { fixPasses, type Pass } from './passes.ts';
import { makeBufferPool, makeInnerPicture, makeTexturePool } from './pools.ts';
import { buildShader } from './shaders.ts';
import type { PictureTimes } from './timers.ts';
import toneCode from './tone.wgsl?raw';

/*
 * The first picture: one ball with a painted pattern, lit by one lamp. It stands for no thing in any world. It is here
 * to prove the layer, so it uses a slot of each sort of pool, and one pass that reads what another has drawn.
 */

/** The radius of the ball, as a share of the short side of the picture. */
const RADIUS = 0.38;
/** The way to the lamp: to the right, up, and toward the eye. */
const LAMP = [-0.48, 0.6, 0.64] as const;
/** The light that comes from every side, as a share of all the light there is. */
const SOFT = 0.04;
/** Colours as amounts of red, green and blue light. */
const DARK = [0.09, 0.17, 0.2] as const;
const BRIGHT = [0.86, 0.7, 0.45] as const;
const BEHIND = [0.005, 0.007, 0.012, 1] as const;

const PATTERN = { width: 128, height: 64 } as const;

/** Builds the ball on a chip, for a canvas of a fixed size. Gives back what draws one picture of it. */
export async function buildBall(
  chip: Chip,
  canvas: HTMLCanvasElement | OffscreenCanvas,
  tell: (times: PictureTimes) => void,
): Promise<() => void> {
  const { device } = chip;
  const { width, height } = canvas;
  const context = canvas.getContext('webgpu') as GPUCanvasContext;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });

  const numbers = makeBufferPool(chip, 'numbers', { slots: 1, bytes: 64, usage: GPUBufferUsage.UNIFORM });
  const patterns = makeTexturePool(chip, 'patterns', { slots: 1, ...PATTERN, format: 'r8unorm' });
  const light = makeInnerPicture(chip, 'light', { width, height, format: 'rgba16float' });
  const [ballNumbers, ballPattern] = [numbers.slots.take() as number, patterns.slots.take() as number];
  const radius = RADIUS * Math.min(width, height);
  const reach = [width / 2 / radius, height / 2 / radius];
  numbers.write(ballNumbers, new Float32Array([...reach, SOFT, 0, ...LAMP, 0, ...DARK, 0, ...BRIGHT, 0]));
  patterns.write(ballPattern, bands());

  const [ballShader, toneShader] = await Promise.all([
    buildShader(chip, 'engine/gpu/ball.wgsl', ballCode),
    buildShader(chip, 'engine/gpu/tone.wgsl', toneCode),
  ]);
  const [ballPipeline, tonePipeline] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'ball',
      layout: 'auto',
      vertex: { module: ballShader },
      fragment: { module: ballShader, targets: [{ format: light.format, blend: OVER }] },
      primitive: { topology: 'triangle-strip' },
    }),
    device.createRenderPipelineAsync({
      label: 'tone',
      layout: 'auto',
      vertex: { module: toneShader },
      fragment: { module: toneShader, targets: [{ format }] },
    }),
  ]);
  const ballReads = device.createBindGroup({
    layout: ballPipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: numbers.at(ballNumbers) },
      { binding: 1, resource: patterns.texture.createView({ dimension: '2d-array' }) },
      { binding: 2, resource: device.createSampler({ addressModeU: 'repeat', magFilter: 'linear' }) },
    ],
  });
  const lightView = light.createView();
  const toneReads = device.createBindGroup({
    layout: tonePipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: lightView }],
  });

  const passes: Pass[] = [
    {
      name: 'ball',
      onto: () => ({
        colorAttachments: [{ view: lightView, loadOp: 'clear', clearValue: BEHIND, storeOp: 'store' }],
      }),
      draw(pass) {
        pass.setPipeline(ballPipeline);
        pass.setBindGroup(0, ballReads);
        pass.draw(4);
      },
    },
    {
      name: 'tone',
      onto: (screen) => ({ colorAttachments: [{ view: screen, loadOp: 'clear', storeOp: 'store' }] }),
      draw(pass) {
        pass.setPipeline(tonePipeline);
        pass.setBindGroup(0, toneReads);
        pass.draw(3);
      },
    },
  ];
  const drawPicture = fixPasses(chip, passes, tell);
  return () => drawPicture(context.getCurrentTexture());
}

/** Lays a colour over what is there, by how much of the pixel it covers. */
const OVER: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
};

/** Bands of several widths round the ball, each waving a little, so that a picture shows which way up the ball is. */
function bands(): Uint8Array<ArrayBuffer> {
  const { width, height } = PATTERN;
  const pattern = new Uint8Array(width * height);
  for (let down = 0; down < height; down += 1) {
    for (let round = 0; round < width; round += 1) {
      const turn = (2 * Math.PI * round) / width;
      const at = down / height + 0.012 * Math.sin(5 * turn) + 0.008 * Math.sin(9 * turn + 1);
      const paint = 0.55 + 0.3 * Math.sin(34 * at) + 0.15 * Math.sin(83 * at * at + 2);
      pattern[down * width + round] = Math.round(255 * paint);
    }
  }
  return pattern;
}
