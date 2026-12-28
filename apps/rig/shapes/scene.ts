import type { Chip } from '../../../engine/gpu/chip.ts';
import type { Pass } from '../../../engine/gpu/passes.ts';
import type { Pile } from '../../../engine/gpu/pools.ts';
import { buildGas } from './gas.ts';
import { buildGround, type GroundTiles, makeGroundTiles } from './ground.ts';
import { buildInk } from './ink.ts';
import { buildCopies, type Eyes, FIELD, makeEyes, makeInner, surfacesPass } from './surfaces.ts';

/** How much the plain scene holds, and how large it is worked. */
export interface Weight {
  /** The size at which colour and light are worked, in pixels. */
  readonly width: number;
  readonly height: number;
  /** The small squares along the side of a tile. */
  readonly squares: number;
  readonly copies: number;
  /** The gas has one ray for each square of so many pixels a side, with so many steps. */
  readonly pixelsARay: number;
  readonly steps: number;
  readonly pile: Pile;
}

export interface Scene {
  readonly eyes: Eyes;
  readonly ground: Pick<GroundTiles, 'send'>;
  readonly passes: readonly Pass[];
}

/** The plain shapes together in one picture, with the passes that the engine will have. The journey runs over it. */
export async function buildScene(chip: Chip, format: GPUTextureFormat, weight: Weight): Promise<Scene> {
  const { squares, copies, pixelsARay, steps, pile } = weight;
  const eyes = makeEyes(chip);
  const inner = makeInner(chip, weight);
  const [width, height] = [Math.ceil(weight.width / pixelsARay), Math.ceil(weight.height / pixelsARay)];
  const tiles = makeGroundTiles(chip, eyes, FIELD.tilesAcross ** 2);
  const [ground, domes, gas] = await Promise.all([
    buildGround(chip, tiles, { squares }),
    buildCopies(chip, eyes, copies),
    buildGas(chip, eyes, { width, height, steps, pile }),
  ]);
  const ink = await buildInk(chip, inner, gas.picture, format);
  return {
    eyes,
    ground: tiles,
    passes: [
      surfacesPass('surfaces', inner, [ground, domes]),
      gas.pass('gas'),
      ink('ink and the last picture', (screen) => screen),
    ],
  };
}
