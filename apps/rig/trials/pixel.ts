import { makeBufferPool, makeInnerPicture } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };
import { amount } from '../bench.ts';
import { film } from '../film.ts';
import { ALL_GAS, buildGas } from '../shapes/gas.ts';
import identitiesCode from '../shapes/identities.wgsl?raw';
import { makeEyes } from '../shapes/surfaces.ts';
import { spreadOf } from '../spread.ts';
import { again, timesToFill } from '../timing.ts';
import type { Trial } from './trial.ts';

/** How many questions may wait for an answer at once. */
const WAITING = 6;
/** A row of a picture that is copied into a buffer has to be this long at least, in bytes. */
const ROW = 256;

/**
 * What is under one pixel, asked of each picture as soon as it is handed over, without waiting for the answer before.
 * The chip has as much to do for each picture as the engine may ever give it, because an answer waits for all of that.
 */
export const pixel: Trial = async (bench) => {
  const { chip } = bench;
  const { device } = chip;
  const { widthPixels, heightPixels, atMostMs } = limits.time.chip;
  const size = { width: amount(bench, widthPixels, 128), height: amount(bench, heightPixels, 72) };
  const eyes = makeEyes(chip);
  eyes.look(ALL_GAS);
  const gas = await buildGas(chip, eyes, { ...size, steps: amount(bench, 8, 2), pile: [2, 2, 1] });
  const load = again(gas.pass, 'gas');
  const times = await timesToFill(bench, load, atMostMs);

  const identities = makeInnerPicture(chip, 'identities', { ...size, format: 'r32uint' });
  const count = makeBufferPool(chip, 'count', { slots: 1, bytes: 4, usage: GPUBufferUsage.UNIFORM });
  const module = await buildShader(chip, 'apps/rig/shapes/identities.wgsl', identitiesCode);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'identities',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: [{ format: 'r32uint' }] },
  });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: count.at(0) }],
  });
  const free = Array.from({ length: WAITING }, () =>
    device.createBuffer({ size: ROW, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
  );
  const view = identities.createView();
  const [answers, delays]: [number[], number[]] = [[], []];
  const asked: Promise<void>[] = [];
  let last = 0;

  const pictures = await film(bench, {
    passes: [
      ...load(times),
      {
        name: 'identities',
        onto: () => ({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] }),
        draw(pass) {
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, reads);
          pass.draw(3);
        },
      },
    ],
    warm: amount(bench, 10, 1),
    enough: (drawn) => drawn >= amount(bench, 200, 4),
    before(picture) {
      if (picture < 0) return;
      last = picture;
      count.write(0, new Uint32Array([picture]));
      const buffer = free.pop();
      // The rest of this turn hands the picture over, and the question comes right behind it.
      if (buffer) queueMicrotask(() => asked.push(ask(buffer, picture)));
    },
  });
  await Promise.all(asked);
  const worked = pictures.flatMap(({ chip }) => (chip ? [chip.whole] : []));
  return {
    ms: spreadOf(answers),
    also: {
      'pictures handed over before the answer came, for 95%': spreadOf(delays).p95,
      ...(worked.length > 0 && {
        'ms that the chip worked on each picture, in the middle': spreadOf(worked).middle,
      }),
    },
  };

  async function ask(buffer: GPUBuffer, picture: number): Promise<void> {
    const from = performance.now();
    const [x, y] = [(picture * 37) % size.width, (picture * 23) % size.height];
    const encoder = device.createCommandEncoder();
    encoder.copyTextureToBuffer(
      { texture: identities, origin: [x, y] },
      { buffer, bytesPerRow: ROW },
      [1, 1],
    );
    device.queue.submit([encoder.finish()]);
    await buffer.mapAsync(GPUMapMode.READ);
    const [answer = 0] = new Uint32Array(buffer.getMappedRange());
    answers.push(performance.now() - from);
    delays.push(last - picture);
    buffer.unmap();
    free.push(buffer);
    const right = ((picture << 22) | (y << 11) | x) >>> 0;
    if (answer !== right)
      throw new Error(`Pixel ${x}, ${y} of picture ${picture} holds ${right}, and ${answer} came.`);
  }
};
