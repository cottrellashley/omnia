import { buildBall } from '../../../engine/gpu/ball.ts';
import { openChip } from '../../../engine/gpu/chip.ts';
import { pixelsOf } from '../pixels.ts';

globalThis.photograph = async ({ window }) => {
  const canvas = new OffscreenCanvas(window.across, window.down);
  const chip = await openChip();
  const drawPicture = await buildBall(chip, canvas, () => {});
  const context = canvas.getContext('webgpu') as GPUCanvasContext;
  // What a canvas shows can be copied only if that was asked for before it was drawn.
  const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
  context.configure({ ...(context.getConfiguration() as GPUCanvasConfiguration), usage });
  drawPicture();
  return pixelsOf(chip.device, context.getCurrentTexture());
};
