import { makeInnerPicture } from '../../../engine/gpu/pools.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };
import { amount, type Bench } from '../bench.ts';
import { film } from '../film.ts';
import { ALL_GAS, buildGas } from '../shapes/gas.ts';
import { buildInk } from '../shapes/ink.ts';
import { shareDrawn } from '../shapes/share.ts';
import {
  buildCopies,
  buildGround,
  type Eye,
  FIELD,
  makeEyes,
  makeInner,
  surfacesPass,
} from '../shapes/surfaces.ts';
import { again, timeOne, type Work } from '../timing.ts';
import type { Readings, Trial } from './trial.ts';

/* The four trials that time the chip on plain shapes. */

const { trials, time } = limits;

/** Toward the upper left, and well above the ground. */
const LAMP = [-0.6, 0.3, 0.742] as const;
/** The whole field, with a little room round it. */
const WHOLE_FIELD: Eye = { middle: [0, 0], reach: [885, 498], lamp: LAMP };

/** The last picture at the size of a whole screen, out of surfaces and gas that were drawn before. */
export const filling: Trial = async (bench) => {
  const { chip } = bench;
  const { eyes, inner, size } = look(bench, WHOLE_FIELD);
  const [ground, domes, gas] = await Promise.all([
    buildGround(chip, eyes, { tiles: amount(bench, FIELD.tilesAcross ** 2, 4), squares: 8 }),
    buildCopies(chip, eyes, amount(bench, trials.copies.copies, 50)),
    buildGas(chip, eyes, { width: size.width / 2, height: size.height / 2, steps: 8, pile: [2, 2, 1] }),
  ]);
  const beneath = [surfacesPass('surfaces', inner, [ground.shape, domes]), gas.pass('gas')];
  await film(bench, { passes: beneath, enough: (drawn) => drawn > 0 });

  const { widthPixels, heightPixels } = trials.filling;
  const screen = { width: amount(bench, widthPixels, 256), height: amount(bench, heightPixels, 160) };
  const whole = makeInnerPicture(chip, 'a whole screen', { ...screen, format: 'rgba8unorm' });
  const view = whole.createView();
  const ink = await buildInk(chip, inner, gas.picture, 'rgba8unorm');
  return timeDrawing(
    bench,
    again((name) => ink(name, () => view), 'ink'),
    whole,
    99,
  );
};

export const copies: Trial = async (bench) => {
  const { eyes, inner } = look(bench, WHOLE_FIELD);
  const domes = await buildCopies(bench.chip, eyes, amount(bench, trials.copies.copies, 50));
  const work = again((name) => surfacesPass(name, inner, [domes]), 'copies');
  return timeDrawing(bench, work, inner.identities, 50);
};

export const gas: Trial = async (bench) => {
  const { eyes, size } = look(bench, ALL_GAS);
  const { pass, picture } = await buildGas(bench.chip, eyes, {
    width: size.width / trials.gas.acrossARay,
    height: size.height / trials.gas.downARay,
    steps: amount(bench, trials.gas.steps, 4),
    pile: bench.isTiny ? [2, 2, 1] : [8, 8, 4],
  });
  return timeDrawing(bench, again(pass, 'gas'), picture, 95);
};

export const heights: Trial = async (bench) => {
  const { tiles, acrossSquares } = trials.heights;
  // The tiles fill the field row by row from its near edge, and the eye looks at the middle of those that there are.
  const rows = Math.ceil(tiles / FIELD.tilesAcross);
  const middle = 0.5 * (rows - FIELD.tilesAcross) * FIELD.side;
  const { eyes, inner } = look(bench, { middle: [0, middle], reach: [640, 360], lamp: LAMP });
  const ground = await buildGround(bench.chip, eyes, { tiles, squares: amount(bench, acrossSquares, 8) });
  const work = again((name) => surfacesPass(name, inner, [ground.shape]), 'ground');
  return timeDrawing(bench, work, inner.identities, 95);
};

/** An eye that looks at one place, and the pictures that it is drawn into. */
function look(bench: Bench, eye: Eye) {
  const { widthPixels, heightPixels } = time.chip;
  const size = { width: amount(bench, widthPixels, 128), height: amount(bench, heightPixels, 72) };
  const [eyes, inner] = [makeEyes(bench.chip), makeInner(bench.chip, size)];
  eyes.look(eye);
  return { eyes, inner, size };
}

/**
 * Times some work, and then looks at what it drew. A driver that draws nothing is quick as well. So the time counts
 * only where at least so many of every hundred pixels hold something.
 */
async function timeDrawing(bench: Bench, work: Work, picture: GPUTexture, least: number): Promise<Readings> {
  const took = await timeOne(bench, work);
  const share = await shareDrawn(bench.chip, picture);
  // A tiny run has few things to draw, and they cover little.
  if (share === 0 || (share < least && !bench.isTiny)) {
    throw new Error(
      `Of the picture ${share.toFixed(1)}% was drawn, where ${least}% should be. So its time says nothing.`,
    );
  }
  return { ...took, also: { ...took.also, 'of every hundred pixels, how many were drawn': share } };
}
