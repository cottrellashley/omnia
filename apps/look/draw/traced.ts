import type { Chip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { BYTES_OF_EYE, type Eye, grownAt, numbersOf, type Size } from './eye.ts';
import eyeCode from './eye.wgsl?raw';
import { LAYOUT } from './ink.ts';
import { chances } from './packing.ts';
import { between, dot, minus, type Place } from './places.ts';
import { bytesOf, type Stroke } from './strokes.ts';
import strokesCode from './strokes.wgsl?raw';

/** A spot in a picture, in pixels from its middle: to the right, and up. */
export type Spot = readonly [number, number];

/** One point of one stroke in one picture. */
export interface Point {
  /** Where the pen was there, as the chip tells it. */
  readonly drawn: Spot;
  /** Where the place on its thing is that the point belongs to. It is worked out here, and in twice as many digits. */
  readonly place: Spot;
  /** Which way the stroke runs there. */
  readonly way: Spot;
  /** Why the stroke may lie elsewhere for a moment. A stroke without a cause has to be at its place. */
  readonly cause?: string;
}

/** The followed points in one picture, always in the same order. Whatever is not in the picture is missing. */
export type Traced = readonly (Point | undefined)[];

/**
 * Tells of the picture at some seconds. A test may have the pen draw it for other seconds, to see that it is caught.
 */
export type Trace = (seconds: number, drawnFor?: number) => Promise<Traced>;

/** Of each stroke three points are followed: its start, its middle and its end. */
const POINTS = 3;
/** So many strokes are followed. They are looked for at so many moments of the film, a few at each. */
const [FOLLOWED, MOMENTS] = [1000, 100];
/** So many strokes are drawn by lot at each moment. Close by, few of all strokes are in the picture. */
const LOTS = 4000;
/** These numbers stand in the shader as well. */
const TOLD_A_ROW = 16;
const BYTES_A_POINT = 16;

/** Follows some strokes of a film, chosen by lot among all that it shows. */
export async function traceStrokes(
  chip: Chip,
  strokes: readonly Stroke[],
  screen: Size,
  eyeAt: (seconds: number) => Eye,
  length: number,
): Promise<Trace> {
  const followed = choose(strokes, screen, eyeAt, length);
  const tell = await askThePen(chip, followed, screen);
  const isInPicture = isIn(screen);
  return async (seconds, drawnFor = seconds) => {
    const eye = eyeAt(seconds);
    const told = await tell(eyeAt(drawnFor));
    const causeOf = causesIn(eye);
    return followed.flatMap((stroke, nth) => {
      const cause = causeOf(stroke);
      return pointsOn(stroke, eye, screen).map((point, at) => {
        const [x = 0, y = 0, isDrawn = 0] = told.subarray(4 * (nth * POINTS + at));
        if (isDrawn === 0 || !isInPicture(point.place)) return undefined;
        return { ...point, drawn: [x, y] as const, ...(cause !== undefined && { cause }) };
      });
    });
  };
}

/** Strokes that flow travel along their path, and names keep their size. Neither is fixed to one place on a thing. */
function isFixed({ sort }: Stroke): boolean {
  return sort !== 'flow' && sort !== 'letter' && sort !== 'cleared';
}

function choose(
  strokes: readonly Stroke[],
  screen: Size,
  eyeAt: (seconds: number) => Eye,
  length: number,
): readonly Stroke[] {
  const next = chances(29);
  const isInPicture = isIn(screen);
  const chosen = new Set<Stroke>();
  for (let moment = 0; moment < MOMENTS; moment += 1) {
    const eye = eyeAt(((moment + 0.5) / MOMENTS) * length);
    const causeOf = causesIn(eye);
    const enough = (FOLLOWED * (moment + 1)) / MOMENTS;
    for (let lot = 0; lot < LOTS && chosen.size < enough; lot += 1) {
      const stroke = strokes[Math.floor(next() * strokes.length)];
      if (stroke === undefined || !isFixed(stroke) || causeOf(stroke) !== undefined) continue;
      if (
        eye.date < stroke.life[1] &&
        pointsOn(stroke, eye, screen).some(({ place }) => isInPicture(place))
      ) {
        chosen.add(stroke);
      }
    }
  }
  return [...chosen];
}

function isIn({ width, height }: Size): (spot: Spot) => boolean {
  return ([x, y]) => Math.abs(x) <= width / 2 && Math.abs(y) <= height / 2;
}

/** Where the start, the middle and the end of a stroke belong in a picture, and which way it runs there. */
function pointsOn(
  { from, to, bend = between(from, to, 0.5) }: Stroke,
  { middle, right, up, width }: Eye,
  screen: Size,
): readonly Omit<Point, 'drawn'>[] {
  const aMetre = Math.min(screen.width, screen.height) / width;
  const step = (way: Place): Spot => [dot(way, right) * aMetre, dot(way, up) * aMetre];
  const halfway = between(between(from, bend, 0.5), between(bend, to, 0.5), 0.5);
  return [
    { place: step(minus(from, middle)), way: step(minus(bend, from)) },
    { place: step(minus(halfway, middle)), way: step(minus(to, from)) },
    { place: step(minus(to, middle)), way: step(minus(to, bend)) },
  ];
}

/**
 * Tells why a stroke may lie off its place in a picture: it still grows, its thing rises or sinks, or its wall opens.
 */
function causesIn(eye: Eye): (stroke: Stroke) => string | undefined {
  return ({ level, sort, life }) => {
    if (grownAt(level, eye) < 1) return 'it is still growing';
    // The pen counts how far a wall has opened where other strokes have the year of their birth.
    if (sort === 'cut') return eye.opened > life[0] + 1.7 ? undefined : 'its wall is still opening';
    if (eye.date < life[0] + eye.birth) return 'its thing is still being built';
    return eye.date > life[1] - eye.birth ? 'its thing is being taken down' : undefined;
  };
}

/** Has the chip write down where it draws the points of some strokes. The code that tells is the code that draws. */
async function askThePen(
  chip: Chip,
  strokes: readonly Stroke[],
  screen: Size,
): Promise<(eye: Eye) => Promise<Float32Array>> {
  const { device } = chip;
  const rows = Math.ceil(strokes.length / TOLD_A_ROW);
  const bytes = bytesOf(strokes);
  const strokeBuffer = device.createBuffer({
    ...{ label: 'followed strokes', size: bytes.byteLength },
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(strokeBuffer, 0, bytes);
  const eyeBuffer = device.createBuffer({
    ...{ label: 'eye of the followed', size: BYTES_OF_EYE },
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const told = device.createTexture({
    ...{ label: 'told', size: [TOLD_A_ROW * POINTS, rows], format: 'rgba32float' },
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  });
  const eyeLayout = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } }],
  });
  const group = device.createBindGroup({
    layout: eyeLayout,
    entries: [{ binding: 0, resource: { buffer: eyeBuffer } }],
  });
  const module = await buildShader(chip, 'apps/look/draw/strokes.wgsl', eyeCode + strokesCode);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'what tells',
    layout: device.createPipelineLayout({ bindGroupLayouts: [eyeLayout] }),
    vertex: { module, entryPoint: 'told', buffers: [LAYOUT], constants: { rows } },
    fragment: { module, entryPoint: 'kept', targets: [{ format: 'rgba32float' }] },
    primitive: { topology: 'point-list' },
  });
  const bytesPerRow = TOLD_A_ROW * POINTS * BYTES_A_POINT;

  return async (eye) => {
    device.queue.writeBuffer(eyeBuffer, 0, numbersOf(eye, screen, screen, 1));
    const answer = device.createBuffer({
      ...{ label: 'answer', size: bytesPerRow * rows },
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    const commands = device.createCommandEncoder();
    const pass = commands.beginRenderPass({
      colorAttachments: [
        { view: told.createView(), clearValue: [0, 0, 0, 0], loadOp: 'clear', storeOp: 'store' },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.setVertexBuffer(0, strokeBuffer);
    pass.draw(POINTS, strokes.length);
    pass.end();
    commands.copyTextureToBuffer({ texture: told }, { buffer: answer, bytesPerRow }, [
      TOLD_A_ROW * POINTS,
      rows,
    ]);
    device.queue.submit([commands.finish()]);
    await answer.mapAsync(GPUMapMode.READ);
    const numbers = new Float32Array(answer.getMappedRange().slice(0));
    answer.destroy();
    return numbers;
  };
}
