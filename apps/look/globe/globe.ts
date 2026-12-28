import type { Chip } from '../../../engine/gpu/chip.ts';
import type { Pass } from '../../../engine/gpu/passes.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { axesFor, blotsOn, buildSpace, smoothOn } from '../cloud/space.ts';
import dawnCode from '../draw/dawn.wgsl?raw';
import { BYTES_OF_EYE, type Eye, numbersOf, type Size } from '../draw/eye.ts';
import eyeCode from '../draw/eye.wgsl?raw';
import { buildInk, OVER } from '../draw/ink.ts';
import { cross, dot, type Place, way } from '../draw/places.ts';
import { inkTheEarth, RADIUS } from './earth.ts';
import globeCode from './globe.wgsl?raw';
import { MAP, mapOfTheEarth, onBall, type Spot } from './map.ts';

/** What the globe shows: the spot in the middle, the spot under the Sun, and how the picture is rolled, in degrees. */
export interface GlobeView {
  readonly middle: Spot;
  readonly sun: Spot;
  readonly roll: number;
  /** How many radii of the ball fit into the short side of the picture. */
  readonly width: number;
  readonly beat: number;
}

export interface Globe {
  readonly passes: readonly Pass[];
  look(view: GlobeView): void;
  readonly counts: { strokes: number };
}

export async function buildGlobe(
  chip: Chip,
  format: GPUTextureFormat,
  { screen, isTiny }: { readonly screen: Size; readonly isTiny: boolean },
): Promise<Globe> {
  const { device } = chip;
  const space = await buildSpace(chip, format, screen);
  const earth = mapOfTheEarth();
  chip.held.set('map', earth.pixels.byteLength);
  const map = device.createTexture({
    ...{ label: 'map', size: [MAP.width, MAP.height], format: 'rgba8unorm' },
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: map }, earth.pixels, { bytesPerRow: 4 * MAP.width }, [
    MAP.width,
    MAP.height,
  ]);
  const eyeBuffer = device.createBuffer({
    ...{ label: 'eye', size: BYTES_OF_EYE, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST },
  });
  const ink = await buildInk(chip, format, inkTheEarth(earth, isTiny), eyeBuffer);

  const reads = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
    ],
  });
  const readGroup = device.createBindGroup({
    layout: reads,
    entries: [
      { binding: 0, resource: map.createView() },
      { binding: 1, resource: blotsOn(chip).createView() },
      { binding: 2, resource: smoothOn(device) },
    ],
  });
  const shader = await buildShader(chip, 'apps/look/globe/globe.wgsl', eyeCode + dawnCode + globeCode);
  const ballPipeline = await device.createRenderPipelineAsync({
    ...{ label: 'ball', layout: device.createPipelineLayout({ bindGroupLayouts: [ink.eyeLayout, reads] }) },
    vertex: { module: shader },
    fragment: { module: shader, targets: [{ format, blend: OVER }] },
    primitive: { topology: 'triangle-strip' },
  });

  const counts = { strokes: 0 };
  const passes: Pass[] = [
    {
      name: 'ink and paper',
      onto: (view) => ({
        colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
      }),
      draw(pass) {
        space.drawSheet(pass);
        pass.setPipeline(ballPipeline);
        pass.setBindGroup(0, ink.eyeGroup);
        pass.setBindGroup(1, readGroup);
        pass.draw(4);
        ink.draw(pass);
      },
    },
  ];
  return {
    passes,
    counts,
    look(view) {
      const eye = eyeOf(view);
      device.queue.writeBuffer(eyeBuffer, 0, numbersOf(eye, screen, screen, 1));
      counts.strokes = ink.look(eye, screen);
      space.look({
        ...{
          ...axesFor(view.middle[0], view.middle[1], view.roll),
          width: 10,
          sun: [1e6, 1e6],
          turn: 0,
          drawnOut: 0,
        },
        ...{ fall: 0, gather: 0, clear: 1, light: -1, burns: 0, beat: view.beat, stars: 1, bodies: [] },
      });
    },
  };
}

function eyeOf({ middle, sun, roll, width, beat }: GlobeView): Eye {
  const toward = onBall(middle);
  const east = way(cross([0, 0, 1], toward));
  const north = cross(toward, east);
  const [cos, sin] = [Math.cos((roll * Math.PI) / 180), Math.sin((roll * Math.PI) / 180)];
  const turned = (a: number, b: number): Place => [
    east[0] * a + north[0] * b,
    east[1] * a + north[1] * b,
    east[2] * a + north[2] * b,
  ];
  const [right, up] = [turned(cos, sin), turned(-sin, cos)];
  const lamp = { way: onBall(sun), sharp: 1, tint: [1, 1, 1], day: dot(toward, onBall(sun)) } as const;
  return {
    ...{ middle: [0, 0, 0], width: width * RADIUS, right, up, date: 0, beat, lamp, birth: 1, opened: 0 },
    ...{ ball: RADIUS, reach: 2 * RADIUS, heights: [0, 0] },
  };
}
