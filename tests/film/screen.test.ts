import { expect, test } from 'vitest';
import { type Drawing, waitForChip } from '../../tools/film/screen.ts';

/* A chip that is done with its work when the test says so, and a screen that always has a turn to give. */

type Turn = (now: number) => void;

function slowChip() {
  const waiting: (() => void)[] = [];
  let given = 0;
  class Queue {
    submit(): undefined {
      given += 1;
    }
    onSubmittedWorkDone(): Promise<undefined> {
      return new Promise((done) => waiting.push(() => done(undefined)));
    }
  }
  const worker: Drawing = {
    requestAnimationFrame: (turn: Turn) => {
      queueMicrotask(() => turn(0));
      return 0;
    },
    cancelAnimationFrame: () => undefined,
    GPUQueue: Queue,
  };
  waitForChip(worker);
  const queue = new Queue() as unknown as GPUQueue;
  /** Draws one picture after the other, as the engine does. */
  const draw = () => {
    queue.submit([]);
    worker.requestAnimationFrame?.(draw);
  };
  return {
    worker,
    draw,
    given: () => given,
    isDone: () => {
      for (const done of waiting.splice(0)) done();
    },
  };
}

/** Lets everything happen that can happen without the chip. */
const aWhile = () => new Promise((go) => setTimeout(go, 5));

test('a slow chip is given a picture only when it is done with the last one', async () => {
  const { draw, given, isDone } = slowChip();
  draw();
  await aWhile();
  expect(given()).toBe(1);
  for (const many of [2, 3, 4]) {
    isDone();
    await aWhile();
    expect(given()).toBe(many);
  }
});

test('a turn that was taken back never comes', async () => {
  const { worker, isDone } = slowChip();
  const drawn: string[] = [];
  const first = worker.requestAnimationFrame?.(() => drawn.push('first')) as number;
  worker.requestAnimationFrame?.(() => drawn.push('second'));
  worker.cancelAnimationFrame?.(first);
  isDone();
  await aWhile();
  expect(drawn).toEqual(['second']);
});

test('a worker that draws nothing is left as it is', () => {
  const worker: Drawing = {};
  waitForChip(worker);
  expect(worker).toEqual({});
});
