import { DEPTH_FORMAT, FILLED_FORMATS } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import { giveBackPicture, makeInnerPicture } from '../gpu/pools.ts';

/** The size of a picture in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * The picture that every stage fills: which thing is under each pixel, how deep it lies, and all that the light needs to
 * know of it. `filled.wgsl` in the kit says what stands where. Beside it lies the picture of the light that comes of it.
 * A window may be drawn with fewer pixels than there is room for.
 */
export interface SharedPicture {
  readonly room: Size;
  readonly things: GPUTextureView;
  readonly rest: GPUTextureView;
  readonly depths: GPUTextureView;
  readonly light: GPUTextureView;
  /** The picture of things by itself, for whoever asks what lies under a pixel. */
  readonly thingsAt: GPUTexture;
  /** What a pass draws on that fills it from the start. */
  readonly onto: GPURenderPassDescriptor;
  /** Gives all of it back to the chip. */
  giveBack(): void;
}

/** Light is held in numbers without an end, because the Sun is far brighter than what it shines on. */
export const LIGHT_FORMAT = 'rgba16float';

/**
 * How a texture is seen while something is drawn on it that a screen shows. The chip then works in amounts of light, and
 * turns them into the numbers of the screen by itself. So thin lines look as thick over the dark as over what is bright.
 */
export function shownAs(format: GPUTextureFormat): GPUTextureFormat {
  return `${format}-srgb` as GPUTextureFormat;
}

/** So many bytes a pixel takes in all of them together. */
export const BYTES_A_PIXEL = 32;

export function makeSharedPicture(chip: Chip, room: Size): SharedPicture {
  const [thingFormat, restFormat] = FILLED_FORMATS;
  const thingsAt = makeInnerPicture(chip, 'things under each pixel', { ...room, format: thingFormat });
  const restAt = makeInnerPicture(chip, 'what each pixel shows', { ...room, format: restFormat });
  const depthsAt = makeInnerPicture(chip, 'how deep each pixel lies', { ...room, format: DEPTH_FORMAT });
  const lightAt = makeInnerPicture(chip, 'light', { ...room, format: LIGHT_FORMAT });
  const [things, rest, depths] = [thingsAt.createView(), restAt.createView(), depthsAt.createView()];
  return {
    room,
    things,
    rest,
    depths,
    light: lightAt.createView(),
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
    giveBack() {
      for (const one of [thingsAt, restAt, depthsAt, lightAt]) giveBackPicture(chip, one);
    },
  };
}
