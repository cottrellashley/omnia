# D-0068: A check refuses whatever a picture could wait for

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that measures the engine
- Raised by: gate 9, which asks for a rule in the checks, before the loader of change 0010 is built

## Decision

The one command has a check named `waits`. It reads the code under `engine/` and holds it to three rules.

1. **Nothing holds up its own thread.** Refused are `Atomics.wait`, `XMLHttpRequest`, `FileReaderSync`, `importScripts` and the dialogs of the browser.
2. **No picture waits for a shader.** Refused are `createRenderPipeline` and `createComputePipeline`. The forms that end in `Async` are used, and the plain look of a kind is drawn until the shader is there.
3. **Where a picture is worked out, nothing is answered later.** In `engine/plan`, `engine/brain` and `engine/load` there is no `async`, no `await`, no `Promise` and no `.then()`. Such code takes what is there now.

One folder in `engine/load` may take its time: `engine/load/fetcher`. It holds what fetches, checks and unpacks pages, and runs in workers of its own. `engine/gpu` and `engine/run` may also ask for something and take the answer later, because opening a chip and building a shader take time. The first two rules hold there as well.

## Why

Promise 9 says that nothing waits. A wait is easy to write and hard to see: on a fast line and a fast laptop it costs nothing, and on a visitor's it freezes the picture. The code can be read before anything is drawn, so the check finds the wait on the day that it is written.

## What it gives up

- The brain and the loader cannot use a part of the browser that only answers later. The hash of a page is one, so that work belongs to the fetcher.
- Reading code does not find every wait. The check does not see a name that is taken out of `Atomics` by unpacking it, or a long loop. Gate 9 therefore also asks for a run with data and shaders made slow. Change 0010 brings that for data, and change 0012 for shaders.

## What it changes

`docs/plan.md`: "Milestone 1" and "How the work is done". In the code: `tools/verify/waits.ts`.

## How it is tested

- `tests/verify/planted-faults.test.ts` plants a wait of each sort, and the one command names each with its line.
- `tests/verify/scans.test.ts` says what is found and what is not.
- It belongs to gate 9.
