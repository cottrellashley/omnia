import type { Journey } from '../../../contract/journeys.ts';
import { NANOSECONDS_A_SECOND, SECONDS_A_DAY } from '../../../contract/time/dates.ts';
import type { View } from '../../../contract/view.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };
import type { Bench } from '../bench.ts';
import { film } from '../film.ts';
import { type Drawn, type Rhythm, type Smoothness, shown, smoothnessOf } from '../pictures.ts';
import { buildScene, type Weight } from '../shapes/scene.ts';
import type { Eye } from '../shapes/surfaces.ts';
import { type Spread, spreadOf } from '../spread.ts';
import type { Strays } from '../strays.ts';
import { timeScene } from '../timing.ts';
import { lengthOf, viewAt } from './way.ts';

/** What a journey has shown of the engine that played it. */
export interface Ride extends Smoothness {
  readonly journey: string;
  readonly seconds: number;
  readonly pictures: number;
  /** From an input to the first picture that shows it. Where no input came there is none. */
  readonly answer?: Spread;
  /**
   * How long the chip took over one picture, and over each pass of it, as the journey went. A chip with room to spare
   * slows itself down, so this can be far more than it needs. Without a timer on the chip there is none.
   */
  readonly chip?: Spread;
  readonly passes: Readonly<Record<string, Spread>>;
  /** How long the chip needs for one picture at its full speed, at some views along the way. */
  readonly needed?: Spread;
  /** What the engine did in its own thread for one picture, by name. */
  readonly doings: Readonly<Record<string, Spread>>;
  /** What the engine held on the chip, in MiB, by its own count. */
  readonly held: number;
  /** What each part of a film needs of the chip. A journey over the plain field has no parts. */
  readonly parts?: readonly PartRead[];
  /** What the chip needs for the surfaces of one picture and their light, and for its ink and its sheet. */
  readonly shares?: Readonly<Record<'surfaces' | 'ink', Spread>>;
  /** How the strokes of a film held to their things. */
  readonly strokes?: Strays;
}

/** One part of a film, by what it shows, with what the chip needs for one picture of it and for each pass. */
export interface PartRead {
  readonly shows: string;
  readonly needed: Spread;
  readonly passes: Readonly<Record<string, Spread>>;
}

/** An input, and which picture was the first to show it. */
export interface Answered {
  readonly input: number;
  readonly picture: number;
}

/** So many pictures stand still at the first view, until the browser, the chip and its caches have settled. */
export const WARM = 60;

const { copies, gas, heights } = limits.trials;

/** The scene at the weight of the trials, all in one picture, and a light one that only shows the way to the end. */
const FULL: Weight = {
  width: limits.time.chip.widthPixels,
  height: limits.time.chip.heightPixels,
  squares: heights.acrossSquares,
  copies: copies.copies,
  pixelsARay: gas.acrossARay,
  steps: gas.steps,
  pile: [8, 8, 4],
};
const TINY: Weight = { ...FULL, width: 128, height: 72, squares: 8, copies: 50, steps: 4, pile: [2, 2, 1] };
/** A tiny ride goes this many times as fast. */
export const HURRY = 40;

/** How far one degree on the ground of the plain field is, in metres. */
const METRES_A_DEGREE = 10_000;
/** How far one input moves the eye, as a share of the width of the picture. The next one moves it back. */
const NUDGE = 0.002;

/** A ride, and why the timing at the end of it gave no number, where it did not. */
export type Ridden = Ride & { readonly trouble?: string };

/**
 * Plays a journey over the plain scene, while tiles arrive and inputs come in, and gathers how it went. Then it times
 * the chip at some views along the same way.
 */
export async function ride(bench: Bench, journey: Journey): Promise<Ridden> {
  const { chip, format, isTiny, inputs } = bench;
  const { eyes, ground, passes } = await buildScene(chip, format, isTiny ? TINY : FULL);
  const { width, height } = bench.screen.canvas;
  const [length, hurry] = [lengthOf(journey), isTiny ? HURRY : 1];
  const lookAt = (seconds: number, nudged = 0) => {
    eyes.look(eyeOf(viewAt(journey, seconds), width / height, nudged));
  };
  const answered: Answered[] = [];
  let [began, nudged] = [0, 0];

  const pictures = await film(bench, {
    passes,
    warm: isTiny ? 5 : WARM,
    enough: (drawn) => drawn > 2 && performance.now() - began > (1000 * length) / hurry,
    before(picture, doing) {
      if (picture === 0) began = performance.now();
      doing('answering inputs', () => {
        for (const input of inputs.splice(0)) {
          if (picture > 0) answered.push({ input, picture });
          nudged = NUDGE - nudged;
        }
      });
      doing('finding the view', () => {
        lookAt(picture < 0 ? 0 : ((performance.now() - began) / 1000) * hurry, nudged);
      });
      doing('sending tiles', () => ground.send(1));
    },
  });
  const ridden = { journey: journey.name, seconds: length / hurry, ...rideOf(bench, pictures, answered) };
  const costs = await orTrouble(async () => {
    const needed = await timeScene(bench, passes, (share) => lookAt(share * length));
    return needed ? { needed } : {};
  });
  return { ...ridden, ...costs };
}

/** What a timing gives, or why it gave no number. What the ride has told before it stays true. */
export async function orTrouble<Costs extends Partial<Ride>>(
  timing: () => Promise<Costs>,
): Promise<Costs | Pick<Ridden, 'trouble'>> {
  try {
    return await timing();
  } catch (error) {
    return { trouble: error instanceof Error ? error.message : String(error) };
  }
}

/** What some pictures show of the engine that drew them, and of how it answered the inputs that came in meanwhile. */
export function rideOf(
  { chip, rhythm }: Pick<Bench, 'chip' | 'rhythm'>,
  pictures: readonly Drawn[],
  answered: readonly Answered[],
): Omit<Ride, 'journey' | 'seconds'> {
  const timed = pictures.flatMap((picture) => (picture.chip ? [picture.chip] : []));
  const answers = answersIn(pictures, answered, rhythm);
  return {
    pictures: pictures.length,
    ...smoothnessOf(pictures, rhythm),
    ...(answers.length > 0 && { answer: spreadOf(answers) }),
    ...(timed.length > 0 && { chip: spreadOf(timed.map(({ whole }) => whole)) }),
    passes: spreadsOf(timed.map((one) => one.passes)),
    doings: spreadsOf(pictures.map(({ doings }) => doings)),
    held: [...chip.held.values()].reduce((sum, bytes) => sum + bytes, 0) / 2 ** 20,
  };
}

/** How long each input took to show. */
function answersIn(pictures: readonly Drawn[], answered: readonly Answered[], rhythm: Rhythm): number[] {
  const seen = shown(pictures, rhythm);
  return answered.flatMap(({ input, picture }) => {
    const { at } = seen[picture] ?? {};
    return at === undefined ? [] : [at - input];
  });
}

/** The spread of each name over many records. */
export function spreadsOf(records: readonly Readonly<Record<string, number>>[]): Record<string, Spread> {
  const names = new Set(records.flatMap((record) => Object.keys(record)));
  return Object.fromEntries(
    [...names].map((name) => [name, spreadOf(records.map((record) => record[name] ?? 0))]),
  );
}

/** What the eye sees of the plain field in a view. The lamp goes round once a day, and never quite sets. */
export function eyeOf({ angles, width, date }: View, aspect: number, nudged = 0): Eye {
  const [longitude, latitude] = angles.ground ?? [0, 0];
  const turn = (2 * Math.PI * date.nanoseconds) / (SECONDS_A_DAY * NANOSECONDS_A_SECOND);
  const [right, away, up] = [Math.sin(turn), 0.35, Math.max(0.3, -Math.cos(turn))];
  const length = Math.hypot(right, away, up);
  return {
    middle: [METRES_A_DEGREE * longitude + nudged * width, METRES_A_DEGREE * latitude],
    reach: [(aspect * width) / 2, width / 2],
    lamp: [right / length, away / length, up / length],
  };
}
