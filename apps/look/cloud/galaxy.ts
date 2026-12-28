import type { Chip } from '../../../engine/gpu/chip.ts';
import type { Pass } from '../../../engine/gpu/passes.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import type { Size } from '../draw/eye.ts';
import gasCode from './gas.wgsl?raw';
import { axesFor, buildSpace, HEAD } from './space.ts';

/** How many corners the ribbon of one stroke has. */
const RIBBON = 42;

/** Galaxies: one near, and some that are so far off that they are small. Places are in units from the middle. */
const GALAXIES: readonly {
  readonly strokes: number;
  readonly constants: Readonly<Record<string, number>>;
}[] = [
  { strokes: 11500, constants: { arms: 2 } },
  { strokes: 1500, constants: { arms: 2, size: 0.13, aside_x: 4.75, aside_y: 2.35, lean: 0.75 } },
  { strokes: 1000, constants: { arms: 2, size: 0.07, aside_x: -5.05, aside_y: 2.55, lean: -0.9 } },
  { strokes: 900, constants: { arms: 2, size: 0.05, aside_x: -4.3, aside_y: -2.75, lean: 1.25 } },
];

export interface GalaxyView {
  readonly round: number;
  readonly high: number;
  readonly roll: number;
  readonly width: number;
  readonly turn: number;
  readonly beat: number;
}

/** Builds what draws a sky: the dark sheet, its stars, and galaxies in the strokes that the cloud is drawn with. */
export async function buildGalaxy(
  chip: Chip,
  format: GPUTextureFormat,
  { screen, isTiny }: { readonly screen: Size; readonly isTiny: boolean },
): Promise<{ readonly passes: readonly Pass[]; look(view: GalaxyView): void }> {
  const space = await buildSpace(chip, format, screen);
  const gas = await buildShader(chip, 'apps/look/cloud/gas.wgsl', HEAD + gasCode);
  const pipelines = await Promise.all(
    GALAXIES.map(({ constants }) => space.pipeline('galaxy', gas, 'drawn', 'inked', constants)),
  );
  return {
    passes: [
      {
        name: 'ink and paper',
        onto: (view) => ({
          colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
        }),
        draw(pass) {
          space.drawSheet(pass);
          for (const [nth, pipeline] of pipelines.entries()) {
            pass.setPipeline(pipeline);
            pass.draw(RIBBON, Math.ceil((GALAXIES[nth]?.strokes ?? 0) / (isTiny ? 40 : 1)));
          }
        },
      },
    ],
    look({ round, high, roll, width, turn, beat }) {
      space.look({
        ...{
          ...axesFor(round, high, roll),
          width,
          sun: [0, 0],
          turn,
          drawnOut: 0,
          fall: 0,
          gather: 0,
          clear: 0,
        },
        ...{ light: -1, burns: 0, beat, stars: 1, bodies: [] },
      });
    },
  };
}
