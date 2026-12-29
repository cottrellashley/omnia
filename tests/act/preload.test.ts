import { afterEach, expect, test, vi } from 'vitest';
import { asColumns, type Stay } from '../../contract/lives.ts';
import { contentPage } from '../../cook/page.ts';
import { openEngine, type PlanPage, preloadPlans, type StayEvent } from '../../engine/act/engine.ts';
import type { PlanReply, PlanStart } from '../../engine/act/preload.ts';
import * as reading from '../../engine/load/fetcher/cooked.ts';
import { HeldPages } from '../../engine/run/held.ts';
import { startPlans } from '../../engine/run/preload.ts';
import * as geometry from '../../kit/templates/building/faces.ts';
import { bytesOf } from '../../kit/templates/building/packed.ts';
import type { Solid } from '../../kit/templates/building/solid.ts';
import { randomSight } from '../kit/building/forms.ts';
import { madeUpPage, settled } from './made-up-page.ts';

// Two inline buildings separated by one shared model. Only the first has a courtyard.
const outline = [
  [0, 0],
  [12, 0],
  [12, 10],
  [0, 10],
] as const;
const yard = [
  [2, 2],
  [2, 4],
  [4, 4],
  [4, 2],
] as const;
async function sample() {
  const solid: Solid = {
    plan: { outline, yards: [yard] },
    from: 0,
    foot: 1,
    height: 9,
    floor: 3,
    bay: 2,
    chance: 27,
    roof: { shape: 'flat', height: 0, along: 0, top: 0, leans: [0, 0], rim: 0, lifts: 0, plant: 0, tanks: 0 },
  };
  const other = { ...solid, plan: { outline, yards: [] }, chance: 89 };
  const shapes = Uint8Array.from([
    ...bytesOf(solid, randomSight(1n, solid)),
    ...bytesOf(other, randomSight(2n, other)),
  ]);
  const dates = [
    { day: 0, nanoseconds: 0 },
    { day: 120, nanoseconds: 0 },
  ];
  const row: Stay = {
    start: 0,
    across: 100,
    up: 100,
    height: 0,
    turn: 0,
    size: 8,
    sure: 'example',
    own: new Uint8Array(5),
  };
  const rows = [
    { ...row, end: 1 },
    { ...row, model: 0 },
    { ...row, start: 1 },
  ];
  return contentPage(
    {
      contract: 0,
      holds: 'stays',
      of: 'block:sample/ball',
      plate: 'none',
      tile: { face: 0, level: 0, x: 0, y: 0 },
      entries: rows.length,
      dates: dates.length,
      first: 0,
      base: 0,
      models: ['a'.repeat(32)],
      shapes: shapes.length,
    },
    [],
    [asColumns(dates, rows), shapes],
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Run both ends of the protocol across actual message ports, using the ordinary file reader.
function harness() {
  const ended = vi.fn();
  let replyPort: MessagePort | undefined;
  class Worker {
    port?: MessagePort;
    postMessage(start: PlanStart) {
      this.port = start.port;
      replyPort = start.port;
      startPlans(start);
    }
    terminate() {
      this.port?.close();
      ended();
    }
  }
  vi.stubGlobal('document', { baseURI: 'https://example.test/app/' });
  vi.stubGlobal('Worker', Worker);
  const batches: PlanPage[] = [];
  const failures: string[] = [];
  const start = (names: string[]) =>
    preloadPlans(
      '../release/pages',
      names,
      (page) => batches.push(page),
      (why) => failures.push(why),
    );
  return { batches, failures, start, ended, reply: (message: PlanReply) => replyPort?.postMessage(message) };
}

test('one checked file gives both the aerial plans and the later faces', async () => {
  const { batches, failures, start, ended } = harness();
  const { name, file } = await sample();
  const fetch = vi.fn(async () => new Response(file));
  vi.stubGlobal('fetch', fetch);
  const faces = vi.spyOn(geometry, 'facesOf');
  const job = start([name, name]);
  try {
    await vi.waitFor(() => expect(batches).toHaveLength(1));
    expect(faces).not.toHaveBeenCalled();
    const first = batches[0];
    expect(first).not.toHaveProperty('forms');
    expect(first?.plans).toEqual([
      { row: 0, seed: 27, rings: [outline, yard] },
      { row: 2, seed: 89, rings: [outline] },
    ]);
    job.expand();
    job.expand();
    await vi.waitFor(() => expect(batches).toHaveLength(2));
    expect(batches[1]?.stays).toBe(first?.stays);
    expect(batches[1]?.plans).toBe(first?.plans);
    expect(batches[1]?.forms?.map(({ row, seed }) => [row, seed])).toEqual([
      [0, 27],
      [2, 89],
    ]);
    expect(faces).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      `https://example.test/release/pages/${name}`,
      expect.objectContaining({ cache: 'force-cache' }),
    );
    expect(failures).toEqual([]);
  } finally {
    job.end();
  }
  job.end();
  job.expand();
  expect(ended).toHaveBeenCalledOnce();
});

test('collapse and re-entry keep the checked records and discard faces from the previous visit', async () => {
  const { batches, failures, start, reply } = harness();
  const { name, file } = await sample();
  const fetch = vi.fn(async () => new Response(file));
  vi.stubGlobal('fetch', fetch);
  const decode = vi.spyOn(reading, 'opened');
  const faces = vi.spyOn(geometry, 'facesOf');
  const job = start([name]);
  try {
    job.expand();
    job.expand();
    await vi.waitFor(() => expect(batches[1]?.forms).toHaveLength(2));
    job.collapse();
    job.collapse();
    // Already in flight when the camera moves out and immediately back in.
    reply({ page: name, forms: [], generation: 1 });
    reply({ failed: 'A late expansion failed.', generation: 1 });
    job.expand();
    job.expand();
    await vi.waitFor(() => expect(batches[2]?.forms).toHaveLength(2));
    expect(batches).toHaveLength(3);
    expect(batches[2]?.forms).toEqual(batches[1]?.forms);
    expect(batches[2]?.plans).toBe(batches[0]?.plans);
    expect(batches[2]?.stays).toBe(batches[0]?.stays);
    expect(faces).toHaveBeenCalledTimes(4);
    expect(fetch).toHaveBeenCalledOnce();
    expect(decode).toHaveBeenCalledOnce();
    expect(failures).toEqual([]);
  } finally {
    job.end();
  }
});

test('an early expansion covers late pages, refusing a wrong hash and invalid path without losing the good page', async () => {
  const { batches, failures, start } = harness();
  const { name, file } = await sample();
  const ready = Promise.withResolvers<void>();
  const fetch = vi.fn(async () => {
    await ready.promise;
    return new Response(file);
  });
  vi.stubGlobal('fetch', fetch);
  const job = start(['../wrong', 'b'.repeat(32), name]);
  try {
    job.expand();
    await vi.waitFor(() => expect(failures).toHaveLength(1));
    ready.resolve();
    await vi.waitFor(() => expect(batches).toHaveLength(2));
    await vi.waitFor(() => expect(failures).toHaveLength(2));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(failures.join(' ')).toContain('hash');
    expect(batches.map((b) => [b.page, !!b.forms])).toEqual([
      [name, false],
      [name, true],
    ]);
  } finally {
    job.end();
  }
});

test('deferring forms keeps the dates, admission and notices intact and does no face work', async () => {
  const page = madeUpPage();
  const app = openEngine(page.place, { release: '../release', onStays: () => {}, deferForms: true });
  await settled();
  expect(page.workers[0]?.opening).toMatchObject({ followStays: true, deferForms: true });
  app.end();
  const { name, file } = await sample();
  const { unpacked } = await reading.cookedForm.content(file, name);
  const request = { page: name, holds: 'stays' as const, bytes: file.length };
  const faces = vi.spyOn(geometry, 'facesOf');
  const events: StayEvent[] = [];
  for (const defer of [true, false]) {
    const held = new HeldPages('sample', undefined, (event) => events.push(event), false, defer);
    expect(held.letIn(name, request, unpacked)).toBeGreaterThan(0);
    expect(held.stays(name)).toBeDefined();
    expect(held.letIn(name, request, unpacked)).toBe(0);
    expect(faces).toHaveBeenCalledTimes(defer ? 0 : 2);
  }
  const [flat, full] = events;
  expect(flat).toEqual({ ...full, forms: [] });
  expect(events).toHaveLength(2);
});
