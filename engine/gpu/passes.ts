import type { Chip } from './chip.ts';
import { makeTimers, type PictureTimes } from './timers.ts';

/** A pass that draws. */
export interface DrawPass {
  readonly name: string;
  /** Whether the next picture does without it. It is asked for each picture, and always does its work without this. */
  idle?(): boolean;
  /** What it draws on. `screen` is where the picture is to appear, and is another texture for each picture. */
  onto(screen: GPUTextureView): GPURenderPassDescriptor;
  draw(pass: GPURenderPassEncoder): void;
}

/** A pass that works something out for a later one, and draws nothing itself. */
export interface WorkPass {
  readonly name: string;
  idle?(): boolean;
  work(pass: GPUComputePassEncoder): void;
}

export type Pass = DrawPass | WorkPass;

/**
 * Fixes the passes of a picture, in the order they run. Gives back what draws one picture on a texture, such as the one
 * that a canvas is about to show. It only hands work over to the chip, so it never waits. The passes may see that texture
 * in another format than its own, where it allows that one.
 */
export function fixPasses(
  chip: Chip,
  passes: readonly Pass[],
  tell: (times: PictureTimes) => void,
  seenAs?: GPUTextureFormat,
): (screen: GPUTexture) => void {
  const { device, about } = chip;
  const names = passes.map(({ name }) => name);
  if (new Set(names).size < names.length) throw new Error(`Two passes have one name: ${names.join(', ')}.`);
  const timers = about.hasTimer ? makeTimers(device, names, tell) : undefined;
  let picture = 0;
  return (screen) => {
    chip.drawing(() => {
      picture += 1;
      const view = screen.createView(seenAs && { format: seenAs });
      chip.sending.carry();
      const encoder = device.createCommandEncoder({ label: `picture ${picture}` });
      const timed = timers?.timersFor(picture);
      for (const [at, pass] of passes.entries()) run(encoder, pass, view, timed?.writesOf(at));
      const sendForTimes = timed?.gather(encoder);
      device.queue.submit([encoder.finish()]);
      sendForTimes?.();
    });
  };
}

function run(
  encoder: GPUCommandEncoder,
  pass: Pass,
  screen: GPUTextureView,
  timestampWrites: GPURenderPassTimestampWrites | undefined,
): void {
  const timed = timestampWrites && { timestampWrites };
  if (pass.idle?.()) {
    // Its timers have to be written all the same, or those of an earlier picture would be read. This does nothing else.
    if (timed) encoder.beginComputePass({ label: pass.name, ...timed }).end();
  } else if ('draw' in pass) {
    const running = encoder.beginRenderPass({ label: pass.name, ...pass.onto(screen), ...timed });
    pass.draw(running);
    running.end();
  } else {
    const running = encoder.beginComputePass({ label: pass.name, ...timed });
    pass.work(running);
    running.end();
  }
}
