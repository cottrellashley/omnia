import { afterEach, expect, test, vi } from 'vitest';
import { openEngine, type StayEvent } from '../../engine/act/engine.ts';
import type { Notice } from '../../engine/act/notices.ts';
import { madeUpPage, settled } from './made-up-page.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('only a stage that asks for stays gets them, and none survive its worker', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  const page = madeUpPage();
  const events: StayEvent[] = [];
  const notices: Notice[] = [];
  const release = '../worlds/one';
  const plain = openEngine(page.place, { release });
  const drawing = openEngine(page.place, { release, onStays: (event) => events.push(event) });
  drawing.listen((notice) => notices.push(notice));
  await settled();
  expect(page.workers[0]?.opening).not.toHaveProperty('followStays');
  expect(page.workers[1]?.opening?.followStays).toBe(true);
  // The made-up worker normally speaks only notices. A stay event goes down the same port.
  const message = { stayEvent: { evicted: 'first' } satisfies StayEvent } as unknown as Notice;
  const loss = { chip: 'lost', why: 'The chip was taken away.' } as const;
  page.workers[1]?.tells(message, loss, message);
  await settled();
  expect(events).toEqual([{ evicted: 'first' }, { reset: true }]);
  expect(notices).toEqual([loss]);
  vi.advanceTimersByTime(200);
  await settled();
  expect(page.workers[2]?.opening?.followStays).toBe(true);
  page.workers[2]?.tells(message);
  await settled();
  drawing.end();
  plain.end();
  expect(events.slice(2)).toEqual([{ evicted: 'first' }, { reset: true }]);
  expect(page.reported).toEqual([]);
});
