import { guardMaking } from './guard.ts';

/** The graphics chip, opened. Everything that is drawn goes through one of these, and it is replaced when it is lost. */
export interface Chip {
  readonly device: GPUDevice;
  readonly about: AboutChip;
  /**
   * What has been made on the chip, by name, in bytes. No browser says how much memory is in use there, so the engine
   * keeps count of its own.
   */
  readonly held: Map<string, number>;
  /** Runs the work of one picture. Nothing can be made on the chip while it runs, because making holds a picture up. */
  drawing(work: () => void): void;
}

/** What the browser says of the chip. */
export interface AboutChip {
  readonly vendor: string;
  readonly architecture: string;
  readonly description: string;
  /** Whether it is a software chip. It draws the same picture slowly, and its speed says nothing of a real one. */
  readonly isSoftware: boolean;
  /** Whether the browser offers a timer on the chip. Without one the passes are drawn and not timed. */
  readonly hasTimer: boolean;
}

/**
 * Opens the chip with the core of WebGPU and nothing more, so that the engine runs wherever WebGPU does. The timer is
 * taken where it is offered, because it changes no picture.
 */
export async function openChip(): Promise<Chip> {
  if (navigator.gpu === undefined) {
    throw new Error('This browser does not offer WebGPU, or the page was not opened over https.');
  }
  const adapter = await navigator.gpu.requestAdapter();
  if (adapter === null) {
    throw new Error('This browser offers WebGPU, and found no graphics chip to run it on.');
  }
  const hasTimer = adapter.features.has('timestamp-query');
  const device = await adapter.requestDevice({ requiredFeatures: hasTimer ? ['timestamp-query'] : [] });
  const { vendor, architecture, description, isFallbackAdapter } = adapter.info;
  return {
    device,
    // An older browser does not say whether its chip is a software one.
    about: { vendor, architecture, description, isSoftware: isFallbackAdapter === true, hasTimer },
    held: new Map(),
    drawing: guardMaking(device),
  };
}
