import type { ShaderPiece } from '../../gpu/shaders.ts';
import armsCode from './arms.wgsl?raw';
import behindCode from './behind.wgsl?raw';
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

/** What a point of light is made of, and how its light is packed. */
export const POINTS = piece('points', pointsCode);

/** Where whoever draws the points finds them, and what hides them. */
export const SEEN = piece('seen', seenCode);
