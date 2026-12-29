import { EYE, FILLED, KEPT, LAID, TONED } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { DrawPass } from '../../gpu/passes.ts';
import { type Format, makeInnerPicture } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import { tonedIn } from '../../plan/land.ts';
import type { Plan } from '../../plan/plan.ts';
import type { CoverPictures } from './land.ts';
import toneCode from './tone.wgsl?raw';

/*
 * The tone of the ground close by, worked out for each picture after its cover is drawn. The chip finds it out by itself, so
 * no picture waits for an answer from it. It takes three small pictures, however large the picture itself is.
 */

/** The look of the balls is laid into pictures so many pixels wide and high. */
const BALLS = 128;
/** So many squares each way have a mean of their own, for the land and for the water. */
const MEANS = 32;

export interface ToneStage {
  /** In the order they run, right after the cover is drawn. */
  readonly passes: readonly DrawPass[];
  /** Takes in a plan. The tone is that of its ground until the next one comes. */
  take(plan: Plan): void;
  /** Reads the cover from these pictures from now on. */
  over(cover: CoverPictures): void;
  /** How much lighter or darker each wide piece of the cover is to be. `toned.wgsl` in the kit reads it. */
  readonly tone: GPUTextureView;
}

export async function buildTone(
  chip: Chip,
  sight: GPUBufferBinding,
  rims: GPUBufferBinding,
  /** Lays the balls whose ground still has their colours into such pictures as those of the cover, as far as it can yet. */
  layBalls: (pass: GPURenderPassEncoder) => void,
): Promise<ToneStage> {
  const { device } = chip;
  const file = 'engine/stages/ground/tone.wgsl';
  const module = await buildShader(chip, file, toneCode, EYE, FILLED, LAID, KEPT);
  const format = 'rgba16float';
  const pipelineFor = (entryPoint: 'means' | 'tone', targets: number) => {
    return device.createRenderPipelineAsync({
      label: `ground, its ${entryPoint}`,
      layout: 'auto',
      vertex: { module, entryPoint: 'whole' },
      fragment: { module, entryPoint, targets: Array.from({ length: targets }, () => ({ format })) },
    });
  };
  const [means, tone] = await Promise.all([pipelineFor('means', 2), pipelineFor('tone', 1)]);
  const small = (name: string, width: number, height: number, format: Format) => {
    return makeInnerPicture(chip, name, { width, height, format }).createView();
  };
  const balls = LAID.formats.map((format, at) =>
    small(`balls under the cover, ${at + 1}`, BALLS, BALLS, format),
  );
  const [ofBalls, ofCover] = ['balls', 'the cover'].map((what) => {
    return small(`means of ${what}`, 2 * MEANS, MEANS, format);
  }) as [GPUTextureView, GPUTextureView];
  const tones = small('tone of the ground', 2 * TONED.across, TONED.across, format);
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const readsOf = (pipeline: GPURenderPipeline, resources: Readonly<Record<number, GPUBindingResource>>) => {
    const entries = Object.entries(resources).map(([at, resource]) => ({ binding: Number(at), resource }));
    return device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
  };
  const readsToTone = readsOf(tone, { 6: ofBalls, 7: ofCover, 8: rims });
  let readsToMean: GPUBindGroup | undefined;
  let isToned = false;
  /** Whether the picture of the tone has to be drawn, because this ground has one or the last one had. */
  let isNew = true;
  const onto = (views: readonly GPUTextureView[], clearValue?: GPUColor): GPURenderPassDescriptor => ({
    colorAttachments: views.map((view) => ({
      view,
      loadOp: 'clear',
      storeOp: 'store',
      ...(clearValue && { clearValue }),
    })),
  });
  const [ontoBalls, ontoMeans, ontoTones] = [
    onto(balls),
    onto([ofBalls, ofCover]),
    onto([tones], [1, 1, 1, 1]),
  ];
  const isNeeded = () => isToned;
  return {
    tone: tones,
    take(plan) {
      const wasToned = isToned;
      isToned = tonedIn(plan) > 0;
      isNew = isNew || isToned || wasToned;
    },
    over({ colours, rest }) {
      readsToMean = readsOf(means, {
        0: sight,
        1: between,
        2: balls[0] as GPUTextureView,
        3: balls[1] as GPUTextureView,
        4: colours,
        5: rest,
      });
    },
    passes: [
      { name: 'cover', isNeeded, onto: () => ontoBalls, draw: layBalls },
      {
        name: 'cover',
        isNeeded,
        onto: () => ontoMeans,
        draw(pass) {
          if (!readsToMean) return;
          pass.setPipeline(means);
          pass.setBindGroup(0, readsToMean);
          pass.draw(3);
        },
      },
      {
        name: 'cover',
        isNeeded: () => isNew,
        // Where nothing is told, every colour stays as it is.
        onto: () => ontoTones,
        draw(pass) {
          isNew = false;
          if (!isToned) return;
          pass.setPipeline(tone);
          pass.setBindGroup(0, readsToTone);
          pass.draw(3);
        },
      },
    ],
  };
}
