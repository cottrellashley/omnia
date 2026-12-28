import { guardMaking } from './guard.ts';
import { makeSending, type Sending } from './sending.ts';

/** The graphics chip, opened. Everything that is drawn goes through one of these, and it is replaced when it is lost. */
export interface Chip {
  readonly device: GPUDevice;
  readonly about: AboutChip;
  /**
   * What has been made on the chip, by name, in bytes. No browser says how much memory is in use there, so the engine
   * keeps count of its own.
   */
  readonly held: Map<string, number>;
  /** How pixels get to the chip. Pools send what is written to them this way. */
  readonly sending: Sending;
  /** Runs the work of one picture. Nothing can be made on the chip while it runs, because making holds a picture up. */
  drawing(work: () => void): void;
}

/** What the browser says of the chip. */
export interface AboutChip {
  readonly vendor: string;
  readonly architecture: string;
  readonly description: string;
  /**
   * Whether it is a software chip. It draws the same picture slowly, and its speed says nothing of a real one. This is
   * missing where the browser does not say.
   */
  readonly isSoftware?: boolean;
  /** Whether the browser offers a timer on the chip. Without one the passes are drawn and not timed. */
  readonly hasTimer: boolean;
  /** What the chip could give if it were asked, by the names of WebGPU. The engine asks for none of it. */
  readonly offers: {
    readonly features: readonly string[];
    readonly limits: Readonly<Record<string, number>>;
  };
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
  const { vendor, architecture, description } = adapter.info;
  const isSoftware = isSoftwareChip(adapter);
  const limits: Record<string, number> = {};
  for (const name in adapter.limits) limits[name] = Number(adapter.limits[name as keyof GPUSupportedLimits]);
  const sending = makeSending(device);
  return {
    device,
    about: {
      vendor,
      architecture,
      description,
      ...(isSoftware !== undefined && { isSoftware }),
      hasTimer,
      offers: { features: [...adapter.features].sort(), limits },
    },
    held: new Map([['on its way to the chip', sending.bytes]]),
    sending,
    drawing: guardMaking(device),
  };
}

/** The names of the chips that are known to be software ones. */
const SOFTWARE = /swiftshader|llvmpipe|lavapipe|softpipe|basic render|\bwarp\b/i;

/** Whether a chip is a software one, by its name or by what the browser says. Some browsers say nothing. */
function isSoftwareChip(adapter: GPUAdapter): boolean | undefined {
  const { vendor, architecture, device, description, isFallbackAdapter } = adapter.info;
  if (SOFTWARE.test([vendor, architecture, device, description].join(' '))) return true;
  // Older browsers say it of the adapter, and not in what the adapter tells of itself.
  return isFallbackAdapter ?? (adapter as { readonly isFallbackAdapter?: boolean }).isFallbackAdapter;
}
