import { SHADE_FORMAT } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import type { DrawPass } from '../gpu/passes.ts';
import { clearPicture, giveBackPicture, makeBufferPool, makeInnerPicture } from '../gpu/pools.ts';
import { keptWhileNeeded } from '../gpu/spare.ts';
import type { Sight } from '../plan/eye.ts';
import type { Plan, Spot } from '../plan/plan.ts';
import { brightestOn } from './light.ts';

/*
 * The shadows of all that stands on the ground. Before the picture is drawn, everything that throws one is drawn as the
 * brightest lamp of that ground sees it. The pass of light then asks for each point whether something lies nearer to the
 * lamp. `kit/shaders/shade.wgsl` does both on the chip.
 */

/** Something that throws shadows. */
export interface Casts {
  /**
   * How far the lowest and the highest of it lie over the ground in the middle of the picture, in widths, or nothing
   * where it draws nothing. It has to hold for all that the picture shows of it.
   */
  readonly between: readonly [low: number, high: number] | undefined;
  /** Draws it as the lamp sees it. */
  shade(pass: GPURenderPassEncoder): void;
}

/** The picture of the lamp has so many pixels for each one on the longer side of the picture, within these two sizes. */
const FINER = 1.6;
const [LEAST, MOST, STEP] = [1024, 4096, 256] as const;

export function sideFor([across, down]: Sight['pixels']): number {
  const side = Math.ceil((FINER * Math.max(across, down)) / STEP) * STEP;
  return Math.min(MOST, Math.max(LEAST, side));
}

/**
 * How large the picture stays that is there. Pixels give way and come back many times on the way in to a town. A chip would
 * have to find up to 64 MiB anew each time, just where it has no time. So one that is larger than it has to be stays, as long
 * as it is not twice as large.
 */
export function keptFor(asked: number, side: number): number {
  return side >= asked && side ** 2 <= 2 * asked ** 2 ? side : asked;
}

/** A lamp that stands lower than this, as the sine of its height over the ground, throws no shadow that can be told. */
const LOWEST = 0.03;

/** So many pixels stay free along each side, because the pixels round a point are asked as well. */
const FREE = 4;

/** The ground as the lamp sees it, in the terms of `Shade` in `shade.wgsl`. All lengths are in widths. */
export interface LampsView {
  readonly right: Spot;
  readonly up: Spot;
  readonly toward: Spot;
  /** Where the picture of the lamp begins on these three axes, counted from the middle of the picture of the eye. */
  readonly from: Spot;
  /** How wide, how high and how deep it is. */
  readonly size: Spot;
  /** The grids that its pixels may lie on once it is laid over what the eye sees: to the right, and up. */
  readonly grids: readonly [right: Grids, up: Grids];
}

/** Four grids on the ground, one for each size that a pixel of the lamp can have between one size and its half. */
export interface Grids {
  /** How large a pixel is, from the size in this picture down. */
  readonly sizes: Four;
  /** How far before the beginning of this picture the last line of the grid lies. */
  readonly before: Four;
}

type Four = readonly [number, number, number, number];

/**
 * How the brightest lamp sees the ground in the middle of the picture, with all that stands between two heights over it
 * and shows in the picture. It is nothing where there is no ground, or the lamp is down.
 *
 * The picture of the lamp lies on the ground, and not on the view. Its pixels keep their places while the view moves
 * over the ground, so no shadow trembles. For that it moves in whole pixels, and its pixels have one of a few sizes.
 */
export function viewOfLamp(
  { centre, things, lamps, width }: Pick<Plan, 'centre' | 'things' | 'lamps' | 'width'>,
  { reach, perspective }: Sight,
  [low, high]: readonly [low: number, high: number],
  side: number,
): LampsView | undefined {
  const body = things.find(({ thing, ball }) => thing === centre?.thing && ball);
  if (!body?.ball || !(width > 0)) return undefined;
  const lamp = brightestOn(body.thing, body.at, lamps);
  if (!lamp) return undefined;
  const { at, ball, radius } = body;
  const far = length(at);
  if (far === 0) return undefined;
  const out = scaled(at, -1 / far);
  const toward = scaled(minus(lamp.at, at), 1 / length(minus(lamp.at, at)));
  const rise = dot(out, toward);
  if (rise < LOWEST) return undefined;

  // A place near the middle that stays the same until the view has gone about a width further. It stands on a grid that
  // belongs to the body, so it is found again from wherever the view comes. The grid is counted from the radius, because
  // the middle of the picture rises and falls as the view goes over hills.
  const cell = 2 ** Math.round(Math.log2(1 / radius)) * radius;
  const [x, y, z] = ball.axes;
  const [east, north, over] = [x, y, z].map((axis) => Math.round(-dot(at, axis) / cell) * cell) as Triple;
  const place = plus(plus(scaled(x, east), scaled(y, north)), scaled(z, over));
  const outThere = scaled(place, 1 / length(place));
  const still = plus(at, place);

  // Upright edges run straight up in the picture of the lamp. Most shadows have two of them.
  const upright = minus(outThere, scaled(toward, dot(outThere, toward)));
  const up = unit(length(upright) > 1e-4 ? upright : across(toward, across(z, toward)));
  const right = across(up, toward);

  // What the picture shows lies between the two heights, along the way that each of its corners looks. In perspective
  // the eye never sees more than the picture is wide at the height of the ground, as near as a wide margin says.
  const wider = 1 + perspective * Math.max(high, -low, 0);
  const falls = (reach[0] ** 2 + reach[1] ** 2) / (2 * far);
  const spots: Spot[] = [];
  for (const aside of [-reach[0] * wider, reach[0] * wider]) {
    for (const upward of [-reach[1] * wider, reach[1] * wider]) {
      for (const height of [low - falls, high]) {
        const deep = (height - out[0] * aside - out[1] * upward) / Math.max(out[2], 0.2);
        spots.push([aside, upward, deep]);
      }
    }
  }
  const spans = (axis: Spot) => {
    const along = spots.map((spot) => dot(minus(spot, still), axis));
    return [Math.min(...along), Math.max(...along)] as const;
  };
  const [alongRight, alongUp] = [onGrid(spans(right), radius, side), onGrid(spans(up), radius, side)];

  // Everything between the two heights that lies over or under that, toward the lamp and away from it.
  const deeps: number[] = [];
  for (const a of [alongRight.from, alongRight.from + alongRight.size]) {
    for (const b of [alongUp.from, alongUp.from + alongUp.size]) {
      const spot = plus(still, plus(scaled(right, a), scaled(up, b)));
      for (const height of [low - falls, high])
        deeps.push((height - dot(spot, out)) / rise + dot(spot, toward));
    }
  }
  const [back, front] = [Math.min(...deeps), Math.max(...deeps)];
  const spare = 0.01 * (front - back);
  return {
    right,
    up,
    toward,
    from: [alongRight.from + dot(still, right), alongUp.from + dot(still, up), back - spare],
    size: [alongRight.size, alongUp.size, front - back + 2 * spare],
    grids: [gridsOf(alongRight), gridsOf(alongUp)],
  };
}

/**
 * Lays so many pixels over a span. They stand on a grid that begins at 0, and their size is one of four between a size
 * and its double, and are counted from the radius of the body.
 */
function onGrid([begins, ends]: readonly [number, number], radius: number, side: number) {
  const least = (ends - begins) / (side - 2 * FREE - 1) / radius;
  const pixel = 2 ** (Math.ceil(4 * Math.log2(least)) / 4) * radius;
  const spare = side - (ends - begins) / pixel;
  return { from: Math.floor(begins / pixel - spare / 2) * pixel, size: side * pixel, pixel };
}

/** The grids for the sizes from that of such a pixel down. They all begin at 0. */
function gridsOf({ from, pixel }: ReturnType<typeof onGrid>): Grids {
  const sizes = [0, 1, 2, 3].map((step) => pixel * 2 ** (-step / 4)) as [number, number, number, number];
  return { sizes, before: sizes.map((size) => from - Math.floor(from / size) * size) as typeof sizes };
}

type Triple = [number, number, number];

const dot = (one: Spot, other: Spot) => one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
const length = (one: Spot) => Math.hypot(...one);
const scaled = (one: Spot, by: number): Spot => [one[0] * by, one[1] * by, one[2] * by];
const unit = (one: Spot) => scaled(one, 1 / length(one));
const plus = (one: Spot, other: Spot): Spot => [one[0] + other[0], one[1] + other[1], one[2] + other[2]];
const minus = (one: Spot, other: Spot): Spot => [one[0] - other[0], one[1] - other[1], one[2] - other[2]];
const across = (one: Spot, other: Spot): Spot => [
  one[1] * other[2] - one[2] * other[1],
  one[2] * other[0] - one[0] * other[2],
  one[0] * other[1] - one[1] * other[0],
];

/** The size of `Shade` in bytes. */
export const SHADE_BYTES = 64;

/** The numbers of a view of the lamp, as `Shade` in `shade.wgsl` has them. Without one, nothing throws a shadow. */
export function numbersOfShade(view: LampsView | undefined, side: number): Float32Array<ArrayBuffer> {
  if (!view) return new Float32Array(SHADE_BYTES / 4);
  const { right, up, toward, from, size } = view;
  const [wide, high, deep] = size;
  return new Float32Array([
    ...right,
    from[0],
    ...up,
    from[1],
    ...toward,
    from[2],
    1 / wide,
    1 / high,
    1 / deep,
    side,
  ]);
}

/** The size of `Grids` in `shade-fit.wgsl`, in bytes. */
const GRIDS_BYTES = 64;

/** The grids of a view of the lamp, as `Grids` in `shade-fit.wgsl` has them. */
export function numbersOfGrids({ grids }: LampsView): Float32Array<ArrayBuffer> {
  return new Float32Array(grids.flatMap(({ sizes, before }) => [...sizes, ...before]));
}

export interface ShadePass {
  readonly pass: DrawPass;
  /** The numbers that whatever throws a shadow and whatever asks for one bind. */
  readonly numbers: GPUBufferBinding;
  /** The grids that its pixels may lie on. `shade-fit.ts` takes one of them, and writes it into the numbers. */
  readonly grids: GPUBufferBinding;
  /**
   * The picture of the lamp. It is another one once the size of the window has changed much, and only a stand-in while
   * nothing throws a shadow.
   */
  readonly picture: GPUTextureView;
  /** Gives whether there is another picture of the lamp now. With `isNear` one is made though nothing throws a shadow yet. */
  take(plan: Plan, sight: Sight, isNear?: boolean): boolean;
}

/** Makes the pass that draws whatever throws a shadow, as the lamp sees it. */
export function buildShade(chip: Chip, casts: readonly Casts[]): ShadePass {
  const numbers = makeBufferPool(chip, 'shade', {
    slots: 1,
    bytes: SHADE_BYTES,
    // The chip lays the picture anew once it knows what the eye sees, so it writes these as well.
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.STORAGE,
  });
  const grids = makeBufferPool(chip, 'grids of the lamp', {
    slots: 1,
    bytes: GRIDS_BYTES,
    usage: GPUBufferUsage.UNIFORM,
  });
  const make = (side: number) => {
    return makeInnerPicture(chip, 'the lamp', { width: side, height: side, format: SHADE_FORMAT });
  };
  const isKept = keptWhileNeeded();
  let side = 1;
  let texture = make(side);
  let picture = texture.createView();
  let isNeeded = false;
  return {
    numbers: numbers.at(0),
    grids: grids.at(0),
    get picture() {
      return picture;
    },
    take(plan, sight, isNear = false) {
      const spans = casts.flatMap(({ between }) => (between ? [between] : []));
      const between = [
        Math.min(...spans.map(([low]) => low)),
        Math.max(...spans.map(([, high]) => high)),
      ] as const;
      const large = keptFor(sideFor(sight.pixels), side);
      const view = spans.length > 0 ? viewOfLamp(plan, sight, between, large) : undefined;
      isNeeded = view !== undefined;
      const wanted = isKept(isNeeded || isNear) ? large : 1;
      const isAnother = wanted !== side;
      if (isAnother) {
        giveBackPicture(chip, texture);
        side = wanted;
        texture = make(side);
        picture = texture.createView();
        if (!isNeeded) clearPicture(chip, texture);
      }
      numbers.write(0, numbersOfShade(view, side));
      if (view) grids.write(0, numbersOfGrids(view));
      return isAnother;
    },
    pass: {
      name: 'shadows',
      isNeeded: () => isNeeded,
      onto: () => ({
        colorAttachments: [],
        depthStencilAttachment: {
          view: picture,
          depthClearValue: 0,
          depthLoadOp: 'clear',
          depthStoreOp: 'store',
        },
      }),
      draw(pass) {
        for (const one of casts) if (one.between) one.shade(pass);
      },
    },
  };
}
