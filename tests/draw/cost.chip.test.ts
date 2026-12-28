import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';
import marked from './marks.json' with { type: 'json' };

/*
 * A globe takes a chip no more work than on the day on which the owner called it very nice and smooth. No machine here
 * has a real chip, and the time of a software chip says nothing by itself. But how many times as long as a plain pass a
 * picture takes is nearly the same on both (D-0071).
 */

const { day, marks } = marked;
const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 320, height: 180 };
/** The day side of the globe, with land, sea, ice and clouds. */
const BY_DAY = { day: 9860, nanoseconds: 32_400_000_000_000 };

const VIEWS: Readonly<Record<keyof typeof marks, number>> = {
  'the whole globe': 15_500_000,
  'a globe that fills the picture': 3_700_000,
  'its ground from 1,300 km': 1_300_000,
  'the whole globe before the stars': 15_500_000,
};

/**
 * On that day there was no sky behind the globe. So that is weighed by itself, and hides nothing of what a globe takes.
 * Its stars take as long in a small picture as in a large one, and this one is small, so here they weigh a lot (D-0121).
 */
const WITH_SKY: keyof typeof marks = 'the whole globe before the stars';

/** A picture may take so many times its mark, because no two readings agree better than that. */
const ROOM = 1.25;
/** Each reading takes the shortest of so many times. Another program can only make a time longer. */
const TIMES = 6;
/** On a busy machine a reading may still come out too long. So one that is too long is taken again, up to so often. */
const READINGS = 6;

/**
 * What its ground looks like. The shader holds these looks and no others: a software chip works out each look that it is
 * given at every pixel, and a real one only the look that it needs. So a new look in the kit makes no picture heavier.
 */
const LOOKS = ['ice', 'land', 'sea'];

let browser: PinnedBrowser;
let globe: DrawnWorld;
beforeAll(async () => {
  // The pictures are small, so they show no tiles finer than these.
  const whole = cooked(coarser(tinyWorld('one'), 4));
  browser = await startBrowser(REPOSITORY);
  globe = await openDrawing(browser, await whole, WINDOW);
}, 60_000);
afterAll(() => browser?.close());

function looksIn({ things, globes }: Plan): string[] {
  const balls = things.flatMap(({ ball }) => ball ?? []);
  const bodies = balls.flatMap(({ look, from }) => [look, from?.look ?? look]);
  return [...bodies, ...[...balls, ...globes].flatMap(({ layers }) => layers.map(({ look }) => look))];
}

/** How many times as long as the plain pass a plan takes. */
async function weigh(plan: Plan): Promise<number> {
  // The first picture brings its pages, and the first of each pass builds what draws it.
  await globe.draw(plan, { looks: LOOKS });
  await globe.page.evaluate(() => globalThis.drawing.plain());
  const [plain, own]: [number[], number[]] = [[], []];
  for (let time = 0; time < TIMES; time += 1) {
    plain.push(await globe.page.evaluate(() => globalThis.drawing.plain()));
    own.push((await globe.draw(plan, { looks: LOOKS })).took);
  }
  return Math.min(...own) / Math.min(...plain);
}

describe('a picture takes the chip no more work than it did', { timeout: 60_000 }, () => {
  test.for(Object.keys(VIEWS) as (keyof typeof marks)[])('%s', async (name, { annotate }) => {
    const whole = globe.planOf({
      pin: { follows: 'body' },
      angles: { stars: [30, 20], ground: [20, 24] },
      width: VIEWS[name],
      date: BY_DAY,
    });
    for (const look of looksIn(whole)) expect(LOOKS).toContain(look);
    const plan = name === WITH_SKY ? whole : { ...whole, strewn: [] };

    let took = Number.POSITIVE_INFINITY;
    for (let reading = 0; reading < READINGS && took > ROOM * marks[name]; reading += 1) {
      took = Math.min(took, await weigh(plan));
    }
    const said =
      `This takes ${(took / marks[name]).toFixed(2)} times the work that it took on ${day}, when the owner called ` +
      'the globe very nice and smooth. Make it cheaper. If what is new is worth the time, say so in a decision note ' +
      `and write ${took.toFixed(2)} into tests/draw/marks.json.`;
    await annotate(`${name}: ${took.toFixed(2)} plain passes, and the mark is ${marks[name]}`);
    expect(took, said).toBeLessThan(ROOM * marks[name]);
    expect(globe.faults).toEqual([]);
  });
});
