import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { sizeOfStep } from '../../contract/lives.ts';
import { type Direction, directionIn } from '../../contract/tiles.ts';
import { compareDates, type ExactDate, isDuring } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Plan, Spot, StaysPageSeen, StaysSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { BALL, ballFrom, type Look, readOf, type TownOnBall, townOnBall } from '../brain/town.ts';
import { chances, roundTick } from '../brain/views.ts';
import type { Told } from '../cook/stays.ts';
import { type InTown, RADIUS, townsfolk } from '../cook/town.ts';
import { ACROSS, type Question, WORDS } from './lives/told.ts';

/*
 * What the chip finds out about all that stands in a made-up town: who is there at a date, and where. It writes that into
 * a pixel for each stay, and here the pixels are held against the exact dates and places.
 */

const DAY = 86_400;
const { highPixels } = limits.pictures.size;

const town = townsfolk();
const lots = chances(6n);
let browser: PinnedBrowser;
let shown: OpenPage;
let on: TownOnBall;
beforeAll(async () => {
  const root = resolve(import.meta.dirname, '../..');
  [browser, on] = await Promise.all([startBrowser(root), townOnBall(town)]);
  shown = await browser.open('tests/kit/lives/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'lives' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

/** One stay of a page that a picture asks for. */
interface Answer {
  readonly one: InTown;
  readonly told: Told;
  readonly stays: StaysSeen;
  readonly page: StaysPageSeen;
  /** What the chip has written about it. Where that is nothing, it is not drawn. */
  readonly words?: { readonly whole: Uint32Array; readonly broken: Float32Array };
}

const onChip = new Set<string>();

/** Has the chip tell of every stay in the pages that a picture asks for, while time stands still or runs, sunk so far. */
async function ask(look: Look, date: ExactDate, question: Question, days = 0, sunk = 0): Promise<Answer[]> {
  const pace = days === 0 ? STILL : { days, nanoseconds: 0 };
  const view = { width: look.width, date, pace } as unknown as View;
  const read = readOf(on.known(), view, [ballFrom(on.ball, look)]);
  expect(read.needs).toEqual([]);
  const stays = read.stays.map((one) => ({ ...one, pages: one.pages.map((page) => ({ ...page, sunk })) }));
  const rows = stays.flatMap((one) => one.pages.map((page) => ({ stays: one, page })));
  const tables = rows.flatMap(({ page: { page } }) => {
    const table = on.pages.get(page)?.stays.table;
    if (!table || onChip.has(page)) return [];
    onChip.add(page);
    return [{ page, table: Buffer.from(table).toString('base64') }];
  });
  // The ball is the second thing in the picture.
  const things = [{ thing: 'block:town' }, { thing: BALL }] as unknown as Plan['things'];
  const text = await shown.page.evaluate(
    ({ tables, plan, question }) => {
      for (const { page, table } of tables) globalThis.lives.hold(page, table);
      return globalThis.lives.tell(plan, question);
    },
    { tables, plan: { stays, things }, question },
  );
  expect(shown.faults).toEqual([]);
  const { buffer } = Uint8Array.from(Buffer.from(text, 'base64'));
  return rows.flatMap(({ stays, page }, row) => {
    return (on.pages.get(page.page)?.told ?? []).map((told, at): Answer => {
      const from = 4 * WORDS * (row * ACROSS + at);
      const whole = new Uint32Array(buffer, from, WORDS);
      const answer = { one: town[told.number] as InTown, told, stays, page };
      if (whole[0] === 0) return answer;
      return { ...answer, words: { whole, broken: new Float32Array(buffer, from, WORDS) } };
    });
  });
}

/** Somebody looks at something in the town, from so near that it is drawn by itself. */
function lookAt({ spot, height, size }: InTown): Look {
  const width = size * 10 ** lots.between(0.3, 2.3);
  const tilt = lots.isSo(4) ? 0 : 45;
  return { spot, height, width, heading: lots.between(0, 360), tilt, perspective: 0 };
}

describe('on the chip', { timeout: 60_000 }, () => {
  test('whoever is there is drawn, right to the nanosecond, and nobody else is', async () => {
    const mortal = town.filter(({ life }) => life.end);
    let [drawn, left] = [0, 0];
    for (let round = 0; round < 20; round += 1) {
      const chosen = lots.oneOf(mortal);
      const { start, end } = chosen.life;
      const look = lookAt(chosen);
      const least = (limits.pictures.standing.fromPixels / highPixels) * look.width;
      // While time runs, what lasts less than half a second of watching is not drawn by itself.
      const days = lots.isSo(3) ? Math.ceil(10 ** lots.between(0, 4)) : 0;
      const shortest = Math.fround(limits.fastTime.tooShort.seconds * days * DAY);
      for (const date of [start.date, (end as typeof start).date].flatMap(roundTick)) {
        const answers = await ask(look, date, 'who and where', days);
        const wrong = answers.filter(({ one, told, words }) => {
          const isLongEnough = Math.fround(lastsIn(one)) >= shortest;
          const isRight = isThere(one, date) && sizeOfStep(told.size) >= least && isLongEnough;
          if (words) drawn += 1;
          else left += 1;
          return isRight !== (words !== undefined);
        });
        expect(wrong, JSON.stringify({ look, date, days })).toEqual([]);
      }
    }
    expect(drawn).toBeGreaterThan(10_000);
    expect(left).toBeGreaterThan(10_000);
  });

  test('each of them stands where its page says, to a hundredth of a pixel', async () => {
    let seen = 0;
    for (let round = 0; round < 30; round += 1) {
      const chosen = lots.oneOf(town);
      const look = lookAt(chosen);
      const { at: middle } = ballFrom(on.ball, look);
      for (const { told, stays, words } of await ask(look, chosen.life.start.date, 'who and where')) {
        if (!words) continue;
        const out = seenBy(stays, wayOf(told));
        const far = (RADIUS + told.height * stays.risen) * stays.metre;
        const foot = middle.map((part, axis) => part + (out[axis] as number) * far);
        const off = farFrom(foot, words.broken.subarray(1, 4));
        // What stands far beside the picture is as exact for its distance.
        expect(off * highPixels).toBeLessThan(0.01 * Math.max(1, Math.hypot(...foot)));
        if (Math.hypot(...foot) < 1) seen += 1;
      }
    }
    expect(seen).toBeGreaterThan(1_000);
  });

  test('each of them has the axes that its page says', async () => {
    for (let round = 0; round < 20; round += 1) {
      const chosen = lots.oneOf(town);
      for (const { one, told, stays, words } of await ask(
        lookAt(chosen),
        chosen.life.start.date,
        'how it is turned',
      )) {
        if (!words) continue;
        const out = wayOf(told);
        const faces = seenBy(stays, level(one.facing, out));
        // A turn is kept to 1/10,000 of a radian, and a chip may give a sine that is off by 1/2,000.
        expect(farFrom(faces, words.broken.subarray(1, 4))).toBeLessThan(1e-3);
        expect(farFrom(seenBy(stays, out), words.broken.subarray(4, 7))).toBeLessThan(1e-6);
        expect(words.broken[7]).toBeCloseTo(1, 2);
      }
    }
  });

  test('each of them has the size, the age and all else that its page says', async () => {
    for (let round = 0; round < 10; round += 1) {
      const chosen = lots.oneOf(town);
      const { date } = chosen.life.start;
      const look = lookAt(chosen);
      for (const { one, told, stays, page, words } of await ask(look, date, 'who and where')) {
        if (!words) continue;
        const [whole = 0] = words.whole;
        expect([(whole >> 10) & 63, (whole >> 16) & 255, whole >>> 24]).toEqual([2, told.model, told.sure]);
        const [size = 0, out = 0, age = 0, chance = 0] = words.broken.subarray(4);
        const exact = sizeOfStep(told.size);
        expect(size / exact).toBeCloseTo(1, 4);
        const grown = (exact * stays.metre * highPixels) / limits.pictures.standing.fromPixels - 1;
        // In the widest of these pictures the ground itself is still on its way out.
        expect(out).toBeCloseTo(Math.min(1, Math.max(0, grown)) * stays.risen, 3);
        // The further its start and the date lie from the middle of the dates of its page, the more a small number loses.
        const loses = 2 ** -23 * (Math.abs(told.began) + Math.abs(page.now) + 1);
        expect(Math.abs(age - secondsFrom(one.life.start.date, date))).toBeLessThan(loses);
        expect(chance).toBeCloseTo(told.chance / 255, 5);
      }
    }
  });

  test('what rises late or stands in for others is as far out of the ground as its page says', async () => {
    const chosen = lots.oneOf(town);
    const { date } = chosen.life.start;
    const outAt = async (sunk: number) => {
      const answers = await ask(lookAt(chosen), date, 'who and where', 0, sunk);
      return answers.flatMap(({ told, stays, words }) => {
        const grown =
          (sizeOfStep(told.size) * stays.metre * highPixels) / limits.pictures.standing.fromPixels - 1;
        return words ? [{ out: words.broken[5] as number, grown: Math.min(1, Math.max(0, grown)) }] : [];
      });
    };
    for (const sunk of [0, 0.25, 0.75, 1]) {
      const all = await outAt(sunk);
      expect(all.length).toBeGreaterThan(0);
      // What is sunk in full lies under the ground by a tenth of its height.
      for (const { out, grown } of all) expect(out).toBeCloseTo(grown * (1 - 1.1 * sunk), 3);
    }
  });
});

function isThere({ life: { start, end } }: InTown, date: ExactDate): boolean {
  if (!end) return compareDates(start.date, date) <= 0;
  return isDuring(date, { from: start.date, to: end.date });
}

/** How long somebody is there, in seconds. */
function lastsIn({ life: { start, end } }: InTown): number {
  return end ? secondsFrom(start.date, end.date) : Number.POSITIVE_INFINITY;
}

function secondsFrom(one: ExactDate, other: ExactDate): number {
  return (other.day - one.day) * DAY + (other.nanoseconds - one.nanoseconds) / 1e9;
}

/** The direction from the middle of the ball to the place that a page gives a stay. */
function wayOf({ face, across, up }: Told): Direction {
  return directionIn({ face, level: 0, x: 0, y: 0 }, across, up);
}

/** A way along the ground, where it is not quite level there. */
function level(way: Direction, out: Direction): Direction {
  const rises = way[0] * out[0] + way[1] * out[1] + way[2] * out[2];
  const flat = way.map((part, axis) => part - rises * (out[axis] as number));
  return flat.map((part) => part / Math.hypot(...flat)) as unknown as Direction;
}

/** A way on the ball, as the eye sees it. */
function seenBy({ axes: [x, y, z] }: StaysSeen, way: Direction): Spot {
  const along = (axis: 0 | 1 | 2) => x[axis] * way[0] + y[axis] * way[1] + z[axis] * way[2];
  return [along(0), along(1), along(2)];
}

function farFrom(one: readonly number[], other: ArrayLike<number>): number {
  return Math.hypot(...one.map((part, axis) => part - (other[axis] as number)));
}
