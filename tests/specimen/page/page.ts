import { contentIn, unpacked } from '../../../contract/page-file.ts';
import type { PageName } from '../../../contract/pages.ts';
import { type Chip, openChip } from '../../../engine/gpu/chip.ts';
import { fixPasses } from '../../../engine/gpu/passes.ts';
import type { PictureTimes } from '../../../engine/gpu/timers.ts';
import type { SamplesSeen } from '../../../engine/plan/samples.ts';
import { buildSpecimenStage, type SpecimenStage } from '../../../engine/stages/specimen/stage.ts';

/** What a test can do with the page, from outside the browser. */
export interface SpecimenPage {
  /** Puts a page of a specimen on the chip. It comes packed, in letters. */
  hold(page: PageName, packed: string): Promise<void>;
  /** Draws samples on the whole page, and tells how long that took. */
  draw(seen: SamplesSeen, beat: number): Promise<Drawn>;
}

export interface Drawn {
  /** Between handing the work over and the chip being done with it, in milliseconds. */
  readonly took: number;
  readonly passes?: PictureTimes;
}

declare global {
  var specimens: SpecimenPage;
}

const canvas = document.querySelector('canvas') as HTMLCanvasElement;
canvas.width = innerWidth;
canvas.height = innerHeight;
const context = canvas.getContext('webgpu') as GPUCanvasContext;

interface Open {
  readonly chip: Chip;
  readonly stage: SpecimenStage;
  readonly draw: (screen: GPUTexture) => void;
}
let times: PictureTimes | undefined;
let opened: Promise<Open> | undefined;

async function open(): Promise<Open> {
  const chip = await openChip();
  chip.device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device: chip.device, format, alphaMode: 'opaque' });
  const stage = await buildSpecimenStage(chip, { width: canvas.width, height: canvas.height, format });
  const draw = fixPasses(chip, stage.passes, (told) => {
    times = told;
  });
  return { chip, stage, draw };
}

globalThis.specimens = {
  async hold(page, packed) {
    opened ??= open();
    const { stage } = await opened;
    const { value: whole, fault } = await unpacked(Uint8Array.from(atob(packed), (one) => one.charCodeAt(0)));
    if (!whole) throw new Error(fault);
    const { value, fault: wrong } = await contentIn(page, whole);
    if (!value) throw new Error(wrong);
    if (!('specimen' in value)) throw new Error('This page holds no specimen.');
    if (!stage.letIn(page, value.header, value.specimen, new Set()))
      throw new Error('There is no room left.');
  },
  async draw(seen, beat) {
    opened ??= open();
    const { chip, stage, draw } = await opened;
    stage.show(seen, beat);
    const start = performance.now();
    draw(context.getCurrentTexture());
    await chip.device.queue.onSubmittedWorkDone();
    const took = performance.now() - start;
    await new Promise(requestAnimationFrame);
    return { took, ...(times && { passes: times }) };
  },
};
