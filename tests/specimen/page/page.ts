import { contentIn, unpacked } from '../../../contract/page-file.ts';
import type { PageName } from '../../../contract/pages.ts';
import { type Chip, openChip } from '../../../engine/gpu/chip.ts';
import { fixPasses, type Pass } from '../../../engine/gpu/passes.ts';
import { makeBufferPool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import type { PictureTimes } from '../../../engine/gpu/timers.ts';
import type { AxesSeen, Spot } from '../../../engine/plan/plan.ts';
import type { SamplesSeen } from '../../../engine/plan/samples.ts';
import { buildFinish, NATURAL } from '../../../engine/shared/finish.ts';
import { bakeHills } from '../../../engine/shared/hills.ts';
import { LIGHT_FORMAT, makeSharedPicture, shownAs } from '../../../engine/shared/picture.ts';
import { buildSpecimenStage, type SpecimenStage } from '../../../engine/stages/specimen/stage.ts';
import { facesOf } from '../../../kit/templates/solid/faces.ts';
import wallCode from './wall.wgsl?raw';

/** What a test can do with the page, from outside the browser. */
export interface SpecimenPage {
  /** Puts a page of a specimen on the chip. It comes packed, in letters. */
  hold(page: PageName, packed: string): Promise<void>;
  /** Draws samples on the whole page, over a wall where one is given, and tells how long that took. */
  draw(seen: SamplesSeen | undefined, beat: number, wall?: Wall): Promise<Drawn>;
  /** Goes on for so many pictures without a sample. Gives how many MiB the pictures of the stage take on the chip then. */
  goOnWithout(pictures: number): Promise<number>;
}

/** A wall that stands in for what the other stages draw. */
export interface Wall {
  /** Right, up and the way to the eye, told along the wall, up along it, and out of it. */
  readonly axes: AxesSeen;
  /** How wide the picture is, in metres. */
  readonly width: number;
  /** How much light falls on it: red, green and blue. */
  readonly light: Spot;
  /** How far it is drawn in ink and colour, from 0 to 1. */
  readonly inked: number;
  /** The colour that it has in white light, where it is of one piece. Without this it is of bricks. */
  readonly plain?: Spot;
}

export interface Drawn {
  /** Between handing the work over and the chip being done with it, in milliseconds. */
  readonly took: number;
  readonly passes?: PictureTimes;
}

declare global {
  var specimens: SpecimenPage;
}

/** Some of the pictures that the stage draws on: those of the eye, and that of the lamp. */
const PICTURES_OF_THE_STAGE = ['nearest', 'depths', 'light', 'whole', 'what the lamp sees'];

const canvas = document.querySelector('canvas') as HTMLCanvasElement;
canvas.width = innerWidth;
canvas.height = innerHeight;
const context = canvas.getContext('webgpu') as GPUCanvasContext;

interface Open {
  readonly chip: Chip;
  readonly stage: SpecimenStage;
  readonly draw: (seen: SamplesSeen | undefined, beat: number, wall?: Wall) => void;
}
let times: PictureTimes | undefined;
let opened: Promise<Open> | undefined;

async function open(): Promise<Open> {
  const chip = await openChip();
  const { device } = chip;
  device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, viewFormats: [shownAs(format)], alphaMode: 'opaque' });
  const size = { width: canvas.width, height: canvas.height };
  // There is room for more pixels than are drawn, as there is in the engine once a window has been made smaller.
  const picture = makeSharedPicture(chip, { width: size.width + 64, height: size.height + 32 });
  const [stage, finish, wall] = await Promise.all([
    bakeHills(chip).then((bricks) => buildSpecimenStage(chip, bricks, LIGHT_FORMAT)),
    buildFinish(chip, shownAs(format)),
    buildWall(chip, picture.light, [size.width, size.height]),
  ]);
  stage.over(picture);
  finish.over(picture);
  const draw = fixPasses(
    chip,
    [wall.pass, ...stage.passes, finish.pass],
    (told) => {
      times = told;
    },
    shownAs(format),
  );
  return {
    chip,
    stage,
    draw(seen, beat, stands) {
      wall.take(stands);
      stage.show(seen, beat, size);
      const pixels = [size.width, size.height] as const;
      finish.take(NATURAL, { pixels, drawn: stands?.inked ?? 0 }, pixels);
      draw(context.getCurrentTexture());
    },
  };
}

async function buildWall(chip: Chip, light: GPUTextureView, [width, height]: readonly [number, number]) {
  const { device } = chip;
  const module = await buildShader(chip, 'tests/specimen/page/wall.wgsl', wallCode);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'a wall',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: [{ format: LIGHT_FORMAT }] },
  });
  const numbers = makeBufferPool(chip, 'a wall', { slots: 1, bytes: 96, usage: GPUBufferUsage.UNIFORM });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: numbers.at(0) }],
  });
  let stands = false;
  const pass: Pass = {
    name: 'a wall',
    onto: () => ({
      colorAttachments: [{ view: light, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }],
    }),
    draw(pass) {
      if (!stands) return;
      pass.setViewport(0, 0, width, height, 0, 1);
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, reads);
      pass.draw(3);
    },
  };
  return {
    pass,
    take(wall: Wall | undefined) {
      stands = wall !== undefined;
      if (!wall) return;
      const [right, up, toEye] = wall.axes;
      const across = [wall.width, 1 / Math.min(width, height), width, height];
      const plain = wall.plain ? [...wall.plain, 1] : [0, 0, 0, 0];
      const rest = [...across, ...wall.light, wall.inked, ...plain];
      numbers.write(0, new Float32Array([...right, 0, ...up, 0, ...toEye, 0, ...rest]));
    },
  };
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
    await stage.prepare(page, value.specimen);
    const solids = facesOf(value.header, value.specimen);
    if (!stage.letIn(page, { ...value, solids }, new Set())) throw new Error('There is no room left.');
  },
  async draw(seen, beat, wall) {
    opened ??= open();
    const { chip, draw } = await opened;
    const start = performance.now();
    draw(seen, beat, wall);
    await chip.device.queue.onSubmittedWorkDone();
    const took = performance.now() - start;
    await new Promise(requestAnimationFrame);
    return { took, ...(times && { passes: times }) };
  },
  async goOnWithout(pictures) {
    opened ??= open();
    const { chip, stage } = await opened;
    for (let picture = 0; picture < pictures; picture += 1) stage.show(undefined, 0, canvas);
    const own = PICTURES_OF_THE_STAGE.map((name) => chip.held.get(`specimen: ${name}`) ?? 0);
    return own.reduce((sum, bytes) => sum + bytes, 0) / 2 ** 20;
  },
};
