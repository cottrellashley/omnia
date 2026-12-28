import type { Chip } from '../../engine/gpu/chip.ts';
import type { Stretch } from './clock.ts';
import type { Rhythm } from './pictures.ts';

/** What a trial and a journey are given to work with, in the thread that drives the chip. */
export interface Bench {
  readonly chip: Chip;
  /** The canvas on the page, ready to be drawn on. */
  readonly screen: GPUCanvasContext;
  readonly format: GPUTextureFormat;
  readonly rhythm: Rhythm;
  /** Whether this only shows that the rig runs to its end. Everything is then small and short, and measures nothing. */
  readonly isTiny: boolean;
  /** The inputs that came in and were not yet answered. Each is an instant, on the clock of this thread. */
  readonly inputs: number[];
  /** Keeps the thread of the page busy for so many milliseconds, and says from when until when it was. */
  holdPage(ms: number): Promise<Stretch>;
}

/** Makes a canvas ready to be drawn on by a chip. */
export function openScreen(
  { device }: Chip,
  canvas: HTMLCanvasElement | OffscreenCanvas,
): Pick<Bench, 'screen' | 'format'> {
  const screen = canvas.getContext('webgpu') as GPUCanvasContext | null;
  if (screen === null) throw new Error('This browser cannot draw with WebGPU on this canvas.');
  const format = navigator.gpu.getPreferredCanvasFormat();
  screen.configure({ device, format, alphaMode: 'opaque' });
  return { screen, format };
}

/** An amount in full for a laptop, or a small one where only the way to the end is of interest. */
export function amount({ isTiny }: Bench, full: number, tiny: number): number {
  return isTiny ? Math.min(full, tiny) : full;
}
