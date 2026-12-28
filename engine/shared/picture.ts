import { DEPTH_FORMAT, FILLED_FORMATS } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeInnerPicture } from '../gpu/pools.ts';

/** The size of a picture in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * The picture that every stage fills: which thing is under each pixel, how deep it lies, and all that the light needs to
 * know of it. `filled.wgsl` in the kit says what stands where. It is made once, at the largest size that is ever drawn.
 */
export interface SharedPicture {
  readonly things: GPUTextureView;
  readonly rest: GPUTextureView;
  readonly depths: GPUTextureView;
  /** The picture of things by itself, for whoever asks what lies under a pixel. */
  readonly thingsAt: GPUTexture;
  /** What a pass draws on that fills it from the start. */
  readonly onto: GPURenderPassDescriptor;
}

export function makeSharedPicture(chip: Chip, size: Size): SharedPicture {
  const [thingFormat, restFormat] = FILLED_FORMATS;
  const thingsAt = makeInnerPicture(chip, 'things under each pixel', { ...size, format: thingFormat });
  const things = thingsAt.createView();
  const rest = makeInnerPicture(chip, 'what each pixel shows', { ...size, format: restFormat }).createView();
  const depths = makeInnerPicture(chip, 'how deep each pixel lies', {
    ...size,
    format: DEPTH_FORMAT,
  }).createView();
  return {
    things,
    rest,
    depths,
    thingsAt,
    onto: {
      colorAttachments: [things, rest].map((view) => ({ view, loadOp: 'clear', storeOp: 'store' })),
      depthStencilAttachment: {
        view: depths,
        depthClearValue: 0,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    },
  };
}
