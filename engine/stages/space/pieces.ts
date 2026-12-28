import type { ShaderPiece } from '../../gpu/shaders.ts';
import armsCode from './arms.wgsl?raw';
import behindCode from './behind.wgsl?raw';
import gridCode from './grid.wgsl?raw';
import partsCode from './parts.wgsl?raw';
import pointsCode from './points.wgsl?raw';
import seenCode from './seen.wgsl?raw';

/* The parts that more than one shader of this stage uses. */

const piece = (name: string, code: string): ShaderPiece => ({
  file: `engine/stages/space/${name}.wgsl`,
  code,
});

/** How bright the arms of a disc make a place. */
export const ARMS = piece('arms', armsCode);

/** How deep the picture lies under a pixel of the glow. */
export const BEHIND = piece('behind', behindCode);

/** The grid of empty places that all webs lie in, and the numbers that follow from a seed. */
export const GRID = piece('grid', gridCode);

/** Which pixels of the glow a picture works out, and where it takes the others from. */
export const PARTS = piece('parts', partsCode);

/** What a point of light is made of, and how its light is packed. */
export const POINTS = piece('points', pointsCode);

/** Where whoever draws the points finds them, and what hides them. */
export const SEEN = piece('seen', seenCode);
