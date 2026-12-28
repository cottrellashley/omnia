import { expect, test, vi } from 'vitest';
import type { Outline } from '../../contract/shapes.ts';
import { type Crew, gatherCrew } from '../../cook/work/crew.ts';
import { doStep } from '../../cook/work/steps.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, fileOf, smallWorld } from './cooked.ts';

const threads = vi.hoisted(() => ({ called: 0 }));

vi.mock('node:worker_threads', async (original) => {
  const real = await original<typeof import('node:worker_threads')>();
  class Worker extends real.Worker {
    constructor(...given: ConstructorParameters<typeof real.Worker>) {
      super(...given);
      threads.called += 1;
    }
  }
  return { ...real, Worker };
});

const CAP: Outline = [
  [0, 70],
  [90, 70],
  [180, 70],
  [-90, 70],
];

/** Every page of a cooked world with its bytes, and the record. */
function allOf({ shelf, record }: Cooked): string {
  const files = [...shelf.names()]
    .sort()
    .map((name) => [name, Buffer.from(fileOf(shelf, name)).toString('base64')]);
  return JSON.stringify([files, record]);
}

/** A crew that lets some steps wait while it does others, so that none ends when the cook would expect it. */
function slowCrew(seed: bigint): Crew {
  const random = randomWholes(seed);
  return {
    async work(name, given) {
      await new Promise((resolve) => setTimeout(resolve, random(0, 20)));
      const done = await doStep(name, given);
      await new Promise((resolve) => setTimeout(resolve, random(0, 20)));
      return done;
    },
    dismiss: async () => {},
  };
}

test('the order in which the steps are done changes nothing', async () => {
  const world = coarser(tinyWorld('one'), 8);
  const [first, ...others] = await Promise.all([
    cooked(world),
    cooked(world, slowCrew(1n)),
    cooked(world, slowCrew(2n)),
  ]);
  for (const other of others) expect(allOf(other) === allOf(first)).toBe(true);
});

test('a crew on three threads gives what one gives that works alone', async () => {
  const crew = gatherCrew(3);
  try {
    const world = smallWorld();
    expect(allOf(await cooked(world, crew)) === allOf(await cooked(world))).toBe(true);
  } finally {
    await crew.dismiss();
  }
});

test('a step that goes wrong is told, and the thread that did it goes on', async () => {
  const crew = gatherCrew(2);
  try {
    const wrong = { from: [], to: undefined, pixels: 256 } as unknown as Parameters<
      typeof crew.work<'count keys'>
    >[1];
    await expect(crew.work('count keys', wrong)).rejects.toThrow();
    expect((await crew.work('count keys', { from: [CAP], to: [CAP], pixels: 256 })).gave).toBe(1);
  } finally {
    await crew.dismiss();
  }
});

test.each([
  [1, 0],
  [3, 3],
])('a crew of %i calls %i threads, however much there is to do', async (size, called) => {
  threads.called = 0;
  const crew = gatherCrew(size);
  try {
    const steps = Array.from({ length: 9 }, (_, at) => ({ from: [CAP], to: [CAP], pixels: 64 + at }));
    await Promise.all(steps.map((step) => crew.work('count keys', step)));
    expect(threads.called).toBe(called);
  } finally {
    await crew.dismiss();
  }
});
