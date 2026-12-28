import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { CannotCook } from '../cannot.ts';
import type { Answer, Task } from './hand.ts';
import { type Done, doStep, type Gave, type Given, type StepName } from './steps.ts';

/** Does the steps that the cook asks for, in whatever order suits it. */
export interface Crew {
  work<Name extends StepName>(name: Name, given: Given<Name>): Promise<Done<Gave<Name>>>;
  /** Sends everybody home. Nothing can be asked for after that. */
  dismiss(): Promise<void>;
}

/** Somebody who does one step at a time. */
type Hand = (task: Task) => Promise<Done<unknown>>;

/** A crew with a hand on each processor. With one processor, the thread of the cook does all of it by itself. */
export function gatherCrew(size = availableParallelism()): Crew {
  const workers: Worker[] = [];
  function call(): Hand {
    if (size < 2) return ({ name, given }) => doStep(name, given);
    const worker = new Worker(new URL('./hand.ts', import.meta.url));
    workers.push(worker);
    return (task) => {
      return new Promise((resolve, reject) => {
        worker.once('error', reject);
        worker.once('message', (answer: Answer) => {
          worker.off('error', reject);
          if ('done' in answer) resolve(answer.done);
          else reject('cannot' in answer ? new CannotCook(answer.cannot) : answer.wrong);
        });
        worker.postMessage(task);
      });
    };
  }

  const [waiting, idle]: [(() => void)[], Hand[]] = [[], []];
  let called = 0;
  /** A hand that has nothing to do. A new one is called only while fewer than all of them are at work. */
  async function nextHand(): Promise<Hand> {
    const hand = idle.pop();
    if (hand) return hand;
    if (called < size) {
      called += 1;
      return call();
    }
    await new Promise<void>((resolve) => waiting.push(resolve));
    return nextHand();
  }

  return {
    async work<Name extends StepName>(name: Name, given: Given<Name>) {
      const hand = await nextHand();
      try {
        return (await hand({ name, given })) as Done<Gave<Name>>;
      } finally {
        idle.push(hand);
        waiting.shift()?.();
      }
    },
    async dismiss() {
      await Promise.all(workers.splice(0).map((worker) => worker.terminate()));
    },
  };
}
