import { STAY_BYTES, STAYS_A_PAGE } from '../../../contract/lives.ts';
import type { PageName } from '../../../contract/pages.ts';
import { openChip } from '../../../engine/gpu/chip.ts';
import { makeBufferPool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { StaysNumbers } from '../../../engine/plan/lives.ts';
import type { Plan } from '../../../engine/plan/plan.ts';
import { LIVES } from '../../../kit/shaders/pieces.ts';
import code from './tell.wgsl?raw';
import { ACROSS, DOWN, type Question, WORDS } from './told.ts';

/** What a test can do with the page, from outside the browser. Bytes go in and out as text in base 64. */
export interface LivesPage {
  /** Puts the table of a page on the chip. */
  hold(page: PageName, table: string): void;
  /**
   * Has the chip tell of all that a plan names, and gives eight words for each stay. The pages come in the order of the
   * plan, and each has as many stays as fit into one.
   */
  tell(plan: Pick<Plan, 'stays' | 'things'>, question: Question): Promise<string>;
}

declare global {
  var lives: LivesPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
// There is room for every page of the town that the test looks at.
const pool = makeBufferPool(chip, 'stays', {
  slots: 512,
  bytes: STAYS_A_PAGE * STAY_BYTES,
  usage: GPUBufferUsage.STORAGE,
});
const slots = new Map<PageName, number>();
const numbers = new StaysNumbers(DOWN);
const { bytes } = numbers.rows;
const pages = makeBufferPool(chip, 'pages', { slots: 1, bytes, usage: GPUBufferUsage.STORAGE });

const module = await buildShader(chip, 'tests/kit/lives/tell.wgsl', code, LIVES);
const format = 'rgba32uint';
const reads = device.createBindGroupLayout({
  entries: [0, 1].map((binding) => {
    return { binding, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' as const } };
  }),
});
const pipelineFrom = (entryPoint: string) => {
  return device.createRenderPipelineAsync({
    layout: device.createPipelineLayout({ bindGroupLayouts: [reads] }),
    vertex: { module, entryPoint, constants: { ACROSS, DOWN } },
    fragment: { module, targets: [{ format }, { format }] },
    primitive: { topology: 'point-list' },
  });
};
const pipelines: Readonly<Record<Question, GPURenderPipeline>> = {
  'who and where': await pipelineFrom('who_and_where'),
  'how it is turned': await pipelineFrom('how_it_is_turned'),
};
const given = device.createBindGroup({
  layout: reads,
  entries: [
    { binding: 0, resource: { buffer: pool.buffer } },
    { binding: 1, resource: pages.at(0) },
  ],
});
const halves = [0, 1].map(() => {
  const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
  return device.createTexture({ size: [ACROSS, DOWN], format, usage });
});
const bytesPerRow = 16 * ACROSS;
const back = device.createBuffer({
  size: halves.length * bytesPerRow * DOWN,
  usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
});

globalThis.lives = {
  hold(page, table) {
    const slot = pool.slots.take();
    if (slot === undefined) throw new Error('No slot is free.');
    pool.write(
      slot,
      Uint8Array.from(atob(table), (letter) => letter.charCodeAt(0)),
    );
    slots.set(page, slot);
  },
  async tell(plan, question) {
    numbers.take(plan as Plan, { stays: (page) => slots.get(page) });
    const { count, written } = numbers.rows;
    pages.write(0, written);
    const work = device.createCommandEncoder();
    const pass = work.beginRenderPass({
      colorAttachments: halves.map((half) => {
        return { view: half.createView(), loadOp: 'clear', storeOp: 'store' };
      }),
    });
    pass.setPipeline(pipelines[question]);
    pass.setBindGroup(0, given);
    pass.draw(ACROSS, count);
    pass.end();
    for (const [at, texture] of halves.entries()) {
      const offset = at * bytesPerRow * DOWN;
      work.copyTextureToBuffer({ texture }, { buffer: back, offset, bytesPerRow }, [ACROSS, DOWN]);
    }
    device.queue.submit([work.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const words = new Uint32Array(back.getMappedRange());
    const named = plan.stays.flatMap(({ pages }) => pages.map(({ page }) => numbers.rowOf(page)));
    const told = new Uint32Array(WORDS * ACROSS * named.length);
    for (const [place, row] of named.entries()) {
      if (row === undefined) continue;
      for (let word = 0; word < WORDS * ACROSS; word += 1) {
        const [half, pixel] = [Math.floor(word / 4) % 2, Math.floor(word / WORDS)];
        const from = 4 * (ACROSS * (half * DOWN + row) + pixel) + (word % 4);
        told[WORDS * ACROSS * place + word] = words[from] as number;
      }
    }
    back.unmap();
    return inBase64(new Uint8Array(told.buffer));
  },
};

function inBase64(bytes: Uint8Array): string {
  let letters = '';
  for (let at = 0; at < bytes.length; at += 32_768) {
    letters += String.fromCharCode(...bytes.subarray(at, at + 32_768));
  }
  return btoa(letters);
}
