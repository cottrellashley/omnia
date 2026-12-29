import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { faultsOf } from '../../tools/prove/crossings.ts';
import { remembering } from '../../tools/prove/memory.ts';
import type { Compared } from '../../tools/prove/page/page.ts';
import { type OpenRelease, openRelease } from '../../tools/prove/release.ts';
import { openScreen, type Screen } from '../../tools/prove/screen.ts';
import { dateSteps, lateSteps, type Step, sidesAt, WINDOW, zoomSteps } from '../../tools/prove/steps.ts';
import { cooked } from '../cook/cooked.ts';
import { giants } from '../draw/giants/giants.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* The proof of the crossings finds what is planted, and lets through what is right. It draws on the software chip. */

const REPOSITORY = resolve(import.meta.dirname, '../..');
/** To cook a world, to build all that draws and to draw a picture, on a busy machine, in milliseconds. */
const PATIENCE = 120_000;

let release: OpenRelease;
/** A town whose ground rises out of the picture from above. */
let town: OpenRelease;
let screen: Screen;
beforeAll(async () => {
  const [{ shelf }, { shelf: more }] = await Promise.all([cooked(tinyWorld('two')), cooked(giants())]);
  // Both are drawn on one screen. No two pages have one name.
  const both = { ...shelf, read: (name: string) => shelf.read(name) ?? more.read(name) };
  [release, town, screen] = await Promise.all([
    openRelease(shelf, 'two'),
    openRelease(more, 'giants'),
    openScreen(REPOSITORY, both),
  ]);
}, PATIENCE);
afterAll(() => screen?.close());

/** A view of a body that is so many of its radii wide, on the date of the first view or on another one. */
async function viewOf(id: Id, radii: number, date?: ExactDate): Promise<View> {
  const { known, bring, planned } = release;
  await bring(id);
  const { firstView, ruler } = known.release;
  const start: View = { ...firstView, release: 'two', date: date ?? firstView.date };
  const furthest = zoomTo(known, start, ruler.largest) as View;
  await planned(furthest, WINDOW);
  const { radius } = known.outside(id)?.body?.phases.at(-1) ?? { radius: 0 };
  return zoomTo(known, choose(known, furthest, id) as View, radii * radius) as View;
}

/** What the proof says of a step. */
async function said(step: Step): Promise<string[]> {
  return saidOf(step, await screen.compare(step));
}

function saidOf(step: Step, compared: Compared): string[] {
  return faultsOf({ what: '', steps: [{ step, compared }] }).map(({ said }) => said);
}

test('one picture alone is a file in PNG, as large as the window', { timeout: PATIENCE }, async () => {
  const plan = await release.planned(await viewOf('block:two/सूखा', 16), WINDOW);
  const file = Buffer.from(await screen.picture(plan));
  expect(file.subarray(1, 4).toString()).toBe('PNG');
  // Its first part says how wide and how high it is.
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([WINDOW.across, WINDOW.down]);
});

test('the two sides of a crossing pass, and each fault that is planted in one of them is found', {
  timeout: PATIENCE,
}, async () => {
  const view = await viewOf('block:two/सूखा', 16);
  const step = sidesAt(await release.planned(view, WINDOW), view) as Step;
  expect(await said(step)).toEqual([]);

  const planted = async (change: (plan: Plan) => Plan) => said({ ...step, after: change(step.after) });
  const pixel = 1 / WINDOW.down;
  const aside = await planted((plan) => ({
    ...plan,
    things: plan.things.map((thing) => ({ ...thing, at: [thing.at[0] + pixel, thing.at[1], thing.at[2]] })),
    globes: plan.globes.map((globe) => ({ ...globe, at: [globe.at[0] + pixel, globe.at[1], globe.at[2]] })),
  }));
  expect(aside[0]).toMatch(/^At a width of .+: Something jumps by \d\.\d\d pixel, .+\. The most is 0\.25\.$/);

  // One lamp that shines three times as bright is not seen, because a picture is as light as a camera would make it. So
  // the ball itself is drawn weaker.
  const darker = await planted((plan) => ({
    ...plan,
    things: plan.things.map((thing) => ({ ...thing, strength: 0.95 * thing.strength })),
  }));
  expect(darker.join()).toMatch(/The light of a ball changes by \d+\.\d%\. The most is 2%\./);

  const bare = await planted((plan) => ({
    ...plan,
    globes: plan.globes.map((globe) => ({ ...globe, layers: globe.layers.slice(1) })),
  }));
  expect(bare.join()).toContain('Something jumps by');
});

test('a still is the picture of one plan, as large as the screen', { timeout: PATIENCE }, async () => {
  const view = await viewOf('block:two/सूखा', 16);
  const step = sidesAt(await release.planned(view, WINDOW), view) as Step;
  const [still, sheet] = [
    await screen.picture(step.before),
    await screen.show({ ...step, after: step.before }),
  ].map((file) => PNG.sync.read(Buffer.from(file)));
  expect([still?.width, still?.height]).toEqual([WINDOW.across, WINDOW.down]);
  expect(sheet?.width).toBe(3 * WINDOW.across);
  // The sheet begins with the same picture. Its middle has a ball in it.
  const row = 4 * WINDOW.across * (WINDOW.down / 2);
  const inMiddle = still?.data.subarray(row, row + 4 * WINDOW.across);
  expect(inMiddle?.some((byte, at) => at % 4 < 3 && byte > 40)).toBe(true);
  expect(sheet?.data.subarray(3 * row, 3 * row + 4 * WINDOW.across)).toEqual(inMiddle);
});

test('a shadow goes over the edge of a small moon without a jump', { timeout: PATIENCE }, async () => {
  const { value: calendar } = calendarOf(release.known.release.calendar);
  const on = (date: string) => calendar?.read(date).value?.from as ExactDate;
  const view = await viewOf('block:two/месяц', 41, on('-61000001-07-01 12:00:00'));
  // At this instant the shadow of its planet leaves the moon. It lay over one edge of it alone.
  const at = on('-938125796-01-30 09:58:37.644154218');
  const around = [-1n, 1n].map((seconds) => addSpan(at, spanOf(seconds * 1_000_000_000n)));
  const steps: Step[] = [];
  for await (const step of dateSteps(release, view, around, () => 'Then')) steps.push(step);
  expect(steps.map(({ before, after }) => [before, after].map(({ shadows }) => shadows.length))).toEqual([
    [1, 0],
  ]);
  for (const step of steps) expect(await said(step)).toEqual([]);
});

test('tiles that come late come out in small steps, where coming at once would be one large one', {
  timeout: PATIENCE,
}, async () => {
  const view = await viewOf('block:two/सूखा', 5);
  const plan = await release.planned(view, WINDOW);
  const steps = [...lateSteps(release.known, plan, view)];
  expect(steps.length).toBeGreaterThan(3);
  // To draw a globe takes a software chip a second or two, so each step is drawn once.
  let softly = 0;
  for (const step of steps) {
    const compared = await screen.compare(step);
    expect(saidOf(step, compared)).toEqual([]);
    softly = Math.max(softly, compared.jump.pixels);
  }

  const [first, last] = [steps[0], steps.at(-1)] as [Step, Step];
  expect(last.after).toEqual(plan);
  const atOnce = await screen.compare({ ...first, after: plan });
  expect(atOnce.jump.pixels).toBeGreaterThan(3 * softly);
});

test('the way down to a ground passes, and houses that are there at once are found', {
  timeout: 2 * PATIENCE,
}, async () => {
  const { known } = town;
  const start = zoomTo(known, { ...known.release.firstView, release: 'giants' }, 3000) as View;
  const steps: Step[] = [];
  for await (const step of zoomSteps(town, start, 2600)) steps.push(step);
  // What fills a place is drawn without ink, and held against a finer mark.
  expect(steps.map(({ theme, mayJump }) => [theme, mayJump])).toEqual([
    ['survey', 0.25],
    [undefined, 1],
  ]);
  for (const step of steps) expect(await said(step)).toEqual([]);

  const [step] = steps as [Step];
  const stays = step.before.stays.map((stays) => ({ ...stays, pages: stays.pages.slice(1) }));
  const atOnce = await said({ ...step, before: { ...step.before, stays } });
  expect(atOnce.join()).toContain('Something jumps by');
});

test('what was drawn once is not drawn again, not even by the next proof', {
  timeout: PATIENCE,
}, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-prove-'));
  try {
    const view = await viewOf('block:two/सूखा', 20);
    const step = sidesAt(await release.planned(view, WINDOW), view) as Step;
    const path = join(folder, 'compared.json');
    const first = remembering(screen, path, REPOSITORY);
    const compared = await first.screen.compare(step);
    expect(await first.screen.compare(step)).toEqual(compared);
    expect(first.count).toEqual({ drawn: 1, known: 1 });

    const next = remembering(screen, path, REPOSITORY);
    expect(await next.screen.compare(step)).toEqual(compared);
    expect(next.count).toEqual({ drawn: 0, known: 1 });
    // Whatever nobody asks for any more is forgotten in the end.
    const last = remembering(screen, path, REPOSITORY);
    last.forget();
    const after = remembering(screen, path, REPOSITORY);
    await after.screen.compare(step);
    expect(after.count).toEqual({ drawn: 1, known: 0 });
  } finally {
    rmSync(folder, { recursive: true });
  }
});
