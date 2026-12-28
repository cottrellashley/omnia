import type { Chip } from './chip.ts';
import { makeTimers, type PictureTimes } from './timers.ts';

/** A pass that draws. */
export interface DrawPass {
  readonly name: string;
  /** What it draws on. `screen` is where the picture is to appear, and is another texture for each picture. */
  onto(screen: GPUTextureView): GPURenderPassDescriptor;
  draw(pass: GPURenderPassEncoder): void;
  /** Whether this picture needs it. Without this, every picture does. What it draws on stays as it was where none does. */
  isNeeded?(): boolean;
}

/** A pass that works something out for a later one, and draws nothing itself. */
export interface WorkPass {
  readonly name: string;
  work(pass: GPUComputePassEncoder): void;
  /** Whether this picture needs it. Without this, every picture does. */
  isNeeded?(): boolean;
}

export type Pass = DrawPass | WorkPass;

/** Some passes that count as one where a picture is timed. They may be built later than the others. */
export interface PassGroup {
  readonly name: string;
  /** In the order they run. Until they are built there are none. */
  passes(): readonly Pass[];
}

/**
 * Fixes the passes of a picture, in the order they run. Gives back what draws one picture on a texture, such as the one
 * that a canvas is about to show. It only hands work over to the chip, so it never waits. The passes may see that texture
 * in another format than its own, where it allows that one.
 */
export function fixPasses(
  chip: Chip,
  passes: readonly (Pass | PassGroup)[],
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
      for (const [at, pass] of passes.entries()) runAll(encoder, pass, view, timed?.writesOf(at));
      const sendForTimes = timed?.gather(encoder);
      device.queue.submit([encoder.finish()]);
      sendForTimes?.();
    });
  };
}

/** Runs a pass, or all of a group that this picture needs, and writes down when the first starts and the last ends. */
function runAll(
  encoder: GPUCommandEncoder,
  pass: Pass | PassGroup,
  screen: GPUTextureView,
  writes: GPURenderPassTimestampWrites | undefined,
): void {
  const all = 'passes' in pass ? pass.passes() : [pass];
  const needed = all.filter((one) => one.isNeeded?.() !== false);
  for (const [at, one] of needed.entries()) {
    const [isFirst, isLast] = [at === 0, at === needed.length - 1];
    run(encoder, one, screen, isFirst || isLast ? partOf(writes, isFirst, isLast) : undefined);
  }
  // A picture tells no times at all where one of them has none. So what is left out takes the time of no work.
  if (needed.length === 0 && writes) {
    encoder.beginComputePass({ label: pass.name, timestampWrites: writes }).end();
  }
}

/** Of the two instants of a group, those that one of its passes writes down. */
function partOf(
  writes: GPURenderPassTimestampWrites | undefined,
  isFirst: boolean,
  isLast: boolean,
): GPURenderPassTimestampWrites | undefined {
  if (!writes || (isFirst && isLast)) return writes;
  const { querySet, beginningOfPassWriteIndex: from = 0, endOfPassWriteIndex: until = 0 } = writes;
  return { querySet, ...(isFirst ? { beginningOfPassWriteIndex: from } : { endOfPassWriteIndex: until }) };
}

function run(
  encoder: GPUCommandEncoder,
  pass: Pass,
  screen: GPUTextureView,
  timestampWrites: GPURenderPassTimestampWrites | undefined,
): void {
  const timed = timestampWrites && { timestampWrites };
  if ('draw' in pass) {
    const running = encoder.beginRenderPass({ label: pass.name, ...pass.onto(screen), ...timed });
    pass.draw(running);
    running.end();
  } else {
    const running = encoder.beginComputePass({ label: pass.name, ...timed });
    pass.work(running);
    running.end();
  }
}
