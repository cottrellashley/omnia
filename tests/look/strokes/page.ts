import eyeCode from '../../../apps/look/draw/eye.wgsl?raw';
import strokesCode from '../../../apps/look/draw/strokes.wgsl?raw';
import { traceStrokes } from '../../../apps/look/draw/traced.ts';
import { lengthOf } from '../../../apps/look/films.ts';
import { PARTS, townAt } from '../../../apps/look/town/film.ts';
import { buildTown } from '../../../apps/look/town/town.ts';
import { followFilm, type Strays } from '../../../apps/rig/strays.ts';
import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';

/** What a test can ask of the pen. */
export interface StrokesPage {
  /** Follows the strokes of the town through some seconds of its film. */
  follow(asked: Asked): Promise<Strays>;
  /** How far the pen is down along the broken line of a typical thing, from its start to its end, from 0 to 1. */
  broken(line: Broken): Promise<readonly number[]>;
}

/** The line of a typical thing, by how many of the shortest pieces fit into it, and by where its gaps wander to. */
export interface Broken {
  readonly pieces: number;
  readonly turn: number;
}

export interface Asked {
  readonly from: number;
  readonly to: number;
  /** From one picture to the next, in seconds. */
  readonly step: number;
  /** Plants a fault: the strokes stay where they were on the screen in the first picture, and only the view goes on. */
  readonly isStuck?: boolean;
}

declare global {
  var strokes: StrokesPage;
}

/** Nothing is drawn on a screen here. The pen only writes down where it would draw on one of this size. */
const SCREEN = { width: 2560, height: 1600 };

const chip = await openChip();
chip.device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const town = buildTown();
const trace = await traceStrokes(chip, town.strokes.all, SCREEN, townAt, lengthOf(PARTS));

/** At so many places along a line the pen is asked how far it is down. */
const PLACES = 4096;
const askCode = /* wgsl */ `
@group(0) @binding(8) var<uniform> asked: vec2f;
@group(0) @binding(9) var<storage, read_write> downs: array<f32>;

@compute @workgroup_size(64)
fn ask(@builtin(global_invocation_id) id: vec3u) {
  downs[id.x] = down_at((f32(id.x) + 0.5) / ${PLACES}, asked);
}`;
const module = await buildShader(
  chip,
  'tests/look/strokes/page.ts',
  `${eyeCode}\n${strokesCode}\n${askCode}`,
);
const pipeline = await chip.device.createComputePipelineAsync({
  label: 'how far the pen is down',
  layout: 'auto',
  compute: { module, entryPoint: 'ask' },
});

async function broken({ pieces, turn }: Broken): Promise<readonly number[]> {
  const { device } = chip;
  const { COPY_DST, COPY_SRC, MAP_READ, STORAGE, UNIFORM } = GPUBufferUsage;
  const line = device.createBuffer({ label: 'line', size: 8, usage: UNIFORM | COPY_DST });
  const downs = device.createBuffer({ label: 'downs', size: 4 * PLACES, usage: STORAGE | COPY_SRC });
  const answer = device.createBuffer({ label: 'answer', size: 4 * PLACES, usage: MAP_READ | COPY_DST });
  device.queue.writeBuffer(line, 0, new Float32Array([pieces, turn]));
  const commands = device.createCommandEncoder();
  const pass = commands.beginComputePass();
  pass.setPipeline(pipeline);
  const entries = [
    { binding: 8, resource: { buffer: line } },
    { binding: 9, resource: { buffer: downs } },
  ];
  pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
  pass.dispatchWorkgroups(PLACES / 64);
  pass.end();
  commands.copyBufferToBuffer(downs, answer);
  device.queue.submit([commands.finish()]);
  await answer.mapAsync(GPUMapMode.READ);
  const told = [...new Float32Array(answer.getMappedRange())];
  for (const buffer of [line, downs, answer]) buffer.destroy();
  return told;
}

globalThis.strokes = {
  broken,
  follow({ from, to, step, isStuck = false }) {
    const seconds = Array.from({ length: Math.ceil((to - from) / step) }, (_, nth) => from + nth * step);
    return followFilm((at) => trace(at, isStuck ? from : at), seconds, SCREEN.height);
  },
};
