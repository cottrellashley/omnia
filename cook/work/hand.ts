import { parentPort } from 'node:worker_threads';
import { type Done, doStep, type Given, type StepName } from './steps.ts';

/* One hand of a crew: a thread that does the steps that it is handed, one after another. */

/** A step as it is handed over. */
export interface Task {
  readonly name: StepName;
  readonly given: Given<StepName>;
}

/** What comes back for a step: what it gave, or what went wrong. */
export type Answer = { readonly done: Done<unknown> } | { readonly wrong: unknown };

parentPort?.on('message', async ({ name, given }: Task) => {
  const answer = await doStep(name, given).then(
    (done): Answer => ({ done }),
    (wrong): Answer => ({ wrong }),
  );
  // The files change hands, and are not copied.
  const buffers = 'done' in answer ? answer.done.files.map(({ file }) => file.buffer) : [];
  parentPort?.postMessage(answer, buffers);
});
