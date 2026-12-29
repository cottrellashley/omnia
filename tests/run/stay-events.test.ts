import { beforeAll, describe, expect, test, vi } from 'vitest';
import { STAY_BYTES } from '../../contract/lives.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { notchAt } from '../../contract/time/notches.ts';
import type { View } from '../../contract/view.ts';
import type { StayEvent } from '../../engine/act/engine.ts';
import type { Notice } from '../../engine/act/notices.ts';
import type { Opening, Start } from '../../engine/act/threads.ts';
import type { Pools } from '../../engine/draw/draw.ts';
import type { Command, Start as FetchStart } from '../../engine/load/fetcher/serve.ts';
import { HeldPages, PLACES } from '../../engine/run/held.ts';
import { wire } from '../../engine/run/wire.ts';
import { ROOFINGS } from '../../kit/looks/roofs.ts';
import { WALLS } from '../../kit/looks/walls.ts';
import { dressIn } from '../../kit/templates/building/dress.ts';
import { facesOf } from '../../kit/templates/building/faces.ts';
import { solidAt } from '../../kit/templates/building/packed.ts';
import { shapeAt } from '../../kit/templates/cover/packed.ts';
import { madeUpPage, settled } from '../act/made-up-page.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';

type Admission = Extract<StayEvent, { page: string }>;
const size = { across: 1280, down: 720 };
const window = { ...size, quality: { ...size, pictures: 60 }, beat: 0 };

/**
 * Each form has to describe the faces, colours and dimensions of its own row in the original page. What covers the ground,
 * what is there by the many and the bridges stand on the same page, and have none.
 */
function checkForms({ forms, header, stays }: Admission): void {
  const byRow = new Map(forms.map((form) => [form.row, form]));
  let next = 0;
  for (let row = 0; row < header.entries; row += 1) {
    const from = next;
    const { isCover, isCrowd, isBridge, next: after } = shapeAt(stays.shapes, from);
    next = after;
    const form = byRow.get(row);
    byRow.delete(row);
    if (isCover || isCrowd || isBridge) {
      expect(form).toBeUndefined();
      continue;
    }
    if (!form) throw new Error(`Row ${row} is a building, and nobody told its form.`);
    const { solid, sight, next: ends } = solidAt(stays.shapes, from);
    expect(ends).toBe(after);
    const at = row * STAY_BYTES;
    const dress = dressIn(stays.table.subarray(at + 27, at + 32));
    expect(form).toMatchObject({
      row,
      height: solid.height + solid.roof.height,
      floor: solid.floor,
      bay: solid.bay,
      seed: solid.chance,
      walls: WALLS[dress.walls]?.name,
      roofing: ROOFINGS[dress.roofing]?.name,
      wallColour: dress.wallColour,
      roofColour: dress.roofColour,
    });
    const faces = facesOf(solid);
    expect(form.faces).toHaveLength(faces.length);
    for (const [index, face] of faces.entries()) {
      const bare = face.edge !== undefined && sight.walls[face.edge]?.look === 'bare';
      expect(form.faces[index]?.sort).toBe(bare ? 'bare wall' : face.sort);
      expect(form.faces[index]?.corners).toEqual(face.corners);
    }
  }
  expect(next).toBe(header.shapes);
  expect(byRow.size).toBe(0);
}

test('only a worker that draws waits for a chip', async ({ onTestFinished }) => {
  const world = coarser(tinyWorld('one'), 32);
  const { release } = world;
  const pages = await pagesOn((await cooked(world)).shelf);
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  madeUpPage();
  // A chip that never opens. The same release must settle when the page does its own drawing.
  const requestAdapter = vi.fn(() => new Promise<never>(() => {}));
  vi.stubGlobal('navigator', { gpu: { requestAdapter } });
  let start!: (event: { data: Start }) => void;
  let refresh!: (now: number) => void;
  vi.stubGlobal('addEventListener', (kind: string, hear: typeof start) => {
    if (kind === 'message') start = hear;
  });
  vi.stubGlobal('requestAnimationFrame', (next: typeof refresh) => {
    refresh = next;
  });
  await import('../../engine/run/worker.ts');
  for (const draws of ['page', 'worker']) {
    const host = new Host(pages);
    vi.spyOn(performance, 'now').mockImplementation(() => host.now);
    const channel = new MessageChannel();
    const fetching = new MessageChannel();
    const fetchers = host.fetchersFor((news) => {
      for (const told of news) fetching.port2.postMessage(told);
    });
    fetching.port2.onmessage = ({ data }: MessageEvent<Command | FetchStart>) => {
      if ('send' in data) fetchers.send(data.send);
      if ('callBack' in data) fetchers.callBack(data.callBack);
    };
    const heard: (Notice | { stayEvent: StayEvent })[] = [];
    channel.port2.onmessage = ({ data }) => heard.push(data);
    start({ data: { canvas: {} as OffscreenCanvas, port: channel.port1, fetchers: [fetching.port1] } });
    const opening: Opening = {
      release: `https://omnia.test/worlds/${release.name}/`,
      size,
      picture: 0,
      theme: 'ink',
      first: [],
      ...(draws === 'page' && { followStays: true }),
    };
    channel.port2.postMessage({ opening });
    await settled();
    for (let picture = 0; picture < 90; picture++) {
      refresh(host.now);
      for (let step = 0; step < 17; step++) host.step();
      await settled();
    }
    const shown = heard.filter((notice) => 'view' in notice).at(-1);
    expect(shown?.settled).toBe(draws === 'page' ? 'yes' : 'not here yet');
    expect(heard.some((notice) => 'stayEvent' in notice)).toBe(draws === 'page');
    expect(requestAdapter).toHaveBeenCalledTimes(draws === 'page' ? 0 : 1);
  }
});

describe.each(WORLDS)('a page drawing the stays of world %s', (name) => {
  const world = coarser(tinyWorld(name), 32);
  const { release } = world;
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  beforeAll(async () => {
    pages = await pagesOn((await cooked(world)).shelf);
  }, 60_000);

  test('the plan alone chooses what shows, in either direction and down to a close view', () => {
    const ground = world.parts.find((part) => part.kind === 'ground');
    const town = world.things.find((thing) => thing.id === ground?.of);
    if (!ground || !town) throw new Error('This world needs a town.');
    const host = new Host(pages);
    const held = new Map<string, Admission>();
    const events: StayEvent[] = [];
    const engine = wire({
      release: release.name,
      fetchersFor: (hear) => host.fetchersFor(hear),
      now: () => host.now,
      onStays(event) {
        events.push(event);
        if ('page' in event) {
          expect(held.has(event.page)).toBe(false);
          const sent = pages.get(event.page)?.unpacked;
          if (!sent || !('stays' in sent)) throw new Error('A page was never requested from this host.');
          expect(event.stays).toBe(sent.stays);
          checkForms(event);
          held.set(event.page, event);
        } else if ('evicted' in event) held.delete(event.evicted);
      },
    });
    function show(view: View) {
      let first = true;
      for (let turn = 0; turn < 100; turn++) {
        engine.takeIn();
        const settled = engine.release && engine.show(view, window, 'ink') === 'all';
        engine.moved(false, first && engine.release !== undefined);
        if (engine.release) first = false;
        if (settled) break;
        for (let ms = 0; ms < 17; ms++) host.step();
      }
      expect(engine.plan?.needs).toEqual([]);
      const last = events.at(-1);
      if (!last || !('shown' in last)) throw new Error('A picture must tell what it shows.');
      expect(last.view).toEqual(view);
      expect(last.shown.map(({ page }) => page)).toEqual(
        engine.plan?.stays.flatMap((set) => set.pages.map(({ page }) => page)),
      );
      return last.shown;
    }
    const centre: View = { ...release.firstView, chosen: town.id, pin: { follows: 'body' } };
    expect(show(centre)).toHaveLength(0);
    expect(held.size).toBe(0);
    const check = (date: ExactDate, width: number) => {
      const shown = show({ ...centre, date, width });
      let count = 0;
      for (const { page, reached, least } of shown) {
        const loaded = held.get(page);
        if (!loaded) throw new Error('The picture names a page it was never given.');
        const { table, dates } = loaded.stays;
        const data = new DataView(table.buffer, table.byteOffset, table.byteLength);
        expect(reached).toBe(notchAt(dates, date));
        for (const { row } of loaded.forms) {
          const at = row * STAY_BYTES;
          if (
            data.getUint16(at, true) <= reached &&
            reached < data.getUint16(at + 2, true) &&
            data.getUint8(at + 22) >= least
          )
            count++;
        }
      }
      const exists = ground.buildings.filter((one) => isThere(date, one.life ?? ground.life ?? town.life));
      expect(count).toBe(exists.length);
    };
    check(town.life.start.date, 900);
    check(release.present, 900);
    check(town.life.start.date, 0.001);
    check(release.present, 0.001);
    expect(held.size).toBeGreaterThan(0);
    expect(events.filter((event) => 'page' in event)).toHaveLength(held.size);
  });

  test('a waiting page is sent once, then dropped on replacement or loss of its chip', () => {
    const given = [...pages.values()].find(({ unpacked }) => 'stays' in unpacked);
    if (!given || !('stays' in given.unpacked)) throw new Error('This world needs buildings.');
    const events: StayEvent[] = [];
    const held = new HeldPages(name, { ...PLACES, stays: 1 }, (event) => events.push(event));
    const admit = (page: string) =>
      held.letIn(page, { page, bytes: given.bytes, holds: 'stays' }, given.unpacked);
    admit('first');
    admit('first');
    const pool = { write: () => {} };
    held.onto({ stays: pool, faces: pool, solids: pool, looks: { pool: {} } } as unknown as Pools);
    expect(events).toHaveLength(1);
    held.start({ directory: [], pages: ['first'] });
    expect(admit('second')).toBe(0);
    held.start({ directory: [], pages: [] });
    admit('second');
    held.onto(undefined);
    expect(events).toMatchObject([
      { page: 'first' },
      { evicted: 'first' },
      { page: 'second' },
      { evicted: 'second' },
    ]);
  });
});
