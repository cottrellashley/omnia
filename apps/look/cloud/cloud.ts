import type { Chip } from '../../../engine/gpu/chip.ts';
import type { Pass } from '../../../engine/gpu/passes.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import type { Size } from '../draw/eye.ts';
import { add, dot, type Place } from '../draw/places.ts';
import bodiesCode from './bodies.wgsl?raw';
import gasCode from './gas.wgsl?raw';
import { axesFor, type Body, buildSpace, HEAD, type Sky } from './space.ts';

/** What the cloud shows at one moment. Lengths are in units: the track of the Earth has a radius of 1.54. */
export interface Moment extends Omit<Sky, 'right' | 'up' | 'toward' | 'sun' | 'bodies' | 'passed'> {
  /** The two angles that a person turns, in degrees: round the axis of the tracks, and up from their plane. */
  readonly round: number;
  readonly high: number;
  /** How the plane of the tracks lies in the picture, in degrees. */
  readonly roll: number;
  /** What stands in the middle: 0 is the Sun and 1 is the sixth planet. */
  readonly nearing: number;
  /**
   * How far the Moon has come together, and how much is over of the mark for the collision that made it, from 0 to 1.
   */
  readonly moon: number;
  readonly struck: number;
}

/** For the Sun and each planet: the radius of its track, where on it the planet starts, and its own radius. */
const BODIES: readonly (readonly [number, number, number])[] = [
  [0, 0, 0.42],
  [1.02, 2.2, 0.062],
  [1.27, 4.4, 0.092],
  [1.54, 5.75, 0.1],
  [1.84, 0.6, 0.078],
  [2.5, 3.75, 0.3],
  [3.2, 1.05, 0.215],
  [3.98, 5.55, 0.165],
  [4.74, 2.65, 0.16],
];
/** The planet that the Moon goes round, how far off it is, and its radius. It is drawn nearer than it is. */
const MOON = { of: 3, far: 0.215, round: 0.034 } as const;
const RIBBON = 42;
const RAYS = 60;
const PLANETS = 8;
const RINGS = 5;
const SPRINGS = 9;

export interface Cloud {
  readonly passes: readonly Pass[];
  look(moment: Moment): void;
  readonly counts: { strokes: number };
}

/** Builds what draws the cloud. Nothing is loaded: where each parcel of gas is follows from its number and the time. */
export async function buildCloud(
  chip: Chip,
  format: GPUTextureFormat,
  screen: Size,
  parcels: number,
): Promise<Cloud> {
  const space = await buildSpace(chip, format, screen);
  const [gas, bodies] = await Promise.all([
    buildShader(chip, 'apps/look/cloud/gas.wgsl', HEAD + gasCode),
    buildShader(chip, 'apps/look/cloud/bodies.wgsl', HEAD + bodiesCode),
  ]);
  const [trackPipeline, rayPipeline, markPipeline, bodyPipeline, gasPipeline] = await Promise.all([
    space.pipeline('tracks', bodies, 'tracked', 'followed'),
    space.pipeline('rays', bodies, 'rayed', 'shone'),
    space.pipeline('a passed happening', bodies, 'sprung', 'shone'),
    space.pipeline('bodies', bodies, 'stood', 'drawn'),
    space.pipeline('gas', gas, 'drawn', 'inked'),
  ]);

  const counts = { strokes: 0 };
  const passes: Pass[] = [
    {
      name: 'ink and paper',
      onto: (view) => ({
        colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
      }),
      draw(pass) {
        space.drawSheet(pass);
        pass.setPipeline(trackPipeline);
        pass.draw(242, PLANETS);
        if (counts.strokes > 0) {
          pass.setPipeline(gasPipeline);
          pass.draw(RIBBON, counts.strokes);
        }
        pass.setPipeline(rayPipeline);
        pass.draw(6, RAYS);
        pass.setPipeline(bodyPipeline);
        pass.draw(4, BODIES.length + 1);
        pass.setPipeline(trackPipeline);
        pass.draw(242, RINGS, 0, PLANETS);
        pass.setPipeline(markPipeline);
        pass.draw(6, SPRINGS);
      },
    },
  ];
  return {
    passes,
    counts,
    look(moment) {
      space.look(skyOf(moment, screen));
      // Once all of the gas is gone, none of it is asked for.
      counts.strokes = moment.clear >= 1 ? 0 : parcels;
    },
  };
}

/** How far the zone of a planet has been gathered. The shader of the gas counts the same way. */
function gathered(planet: number, gather: number): number {
  const late = planet >= 5 ? 0.045 * (planet - 5) : 0.34 + 0.05 * (5 - planet);
  return Math.max(0, Math.min(1, (gather - late) / 0.62));
}

function skyOf(moment: Moment, screen: Size): Sky {
  const axes = axesFor(moment.round, moment.high, moment.roll);
  const aUnit = Math.min(screen.width, screen.height) / moment.width;
  const places = BODIES.map(([track, start]): Place => {
    const angle = track === 0 ? 0 : moment.turn * 0.42 * track ** -1.5 + start;
    return [Math.cos(angle) * track, Math.sin(angle) * track, 0];
  });
  const inPicture = (place: Place) => [dot(place, axes.right) * aUnit, dot(place, axes.up) * aUnit] as const;
  const [x, y] = inPicture(places[6] as Place);
  const sun = [-x * moment.nearing, -y * moment.nearing] as const;
  const bodyAt = (place: Place, radius: number): Body => {
    const [a, b] = inPicture(place);
    return [a + sun[0], b + sun[1], dot(place, axes.toward), radius * aUnit];
  };
  const bodies = places.map((place, planet) => {
    const grown = planet === 0 ? Math.min(1, moment.burns * 1.4) : gathered(planet, moment.gather) ** (1 / 3);
    return bodyAt(place, (BODIES[planet]?.[2] ?? 0) * grown);
  });
  const round = moment.turn * 0.55;
  const off: Place = [
    Math.cos(round) * MOON.far,
    Math.sin(round) * MOON.far,
    0.3 * Math.sin(round) * MOON.far,
  ];
  const moon = bodyAt(add(places[MOON.of] as Place, off), MOON.round * moment.moon ** (1 / 3));
  const [a, b, , radius] = bodies[MOON.of] as Body;
  return { ...moment, ...axes, sun, bodies: [...bodies, moon], passed: [a, b, radius, moment.struck] };
}
