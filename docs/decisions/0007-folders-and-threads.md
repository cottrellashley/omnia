# D-0007: Corrected folder lines, and one engine worker that owns the canvas

- Date: 28 December 2026
- Status: accepted. The choice of thread is confirmed or reversed by the rig's trial in milestone 0. [D-0014](0014-the-one-command.md) adds two rows to the table of folders. [D-0045](0045-what-the-one-command-lets-through.md) lets `engine/act` start the worker of `engine/run` by its address. By [D-0053](0053-one-door.md) `engine/run` may use `contract` and `limits` too
- Decided by: the designer
- Raised by: review, blocking fix 5 (all three reviewers)

## Decision

**Folders, and what each may use.**

| Folder | Holds | May use |
|---|---|---|
| `contract/` | The shared words and their checks | Nothing |
| `kit/shaders`, `kit/looks`, `kit/templates` | Parts of shaders, the standard looks, the templates | `contract` |
| `cook/` | From recipes and sources to pages | `contract`, `kit` |
| `engine/act` | The commands, the questions and the notices. The only door for a page | `contract` |
| `engine/plan` | The plan of a picture: the format between the brain and the chip side | `contract` |
| `engine/brain` | From a view to a plan | `contract`, `engine/plan` |
| `engine/gpu` | A thin layer on WebGPU | Nothing of ours |
| `engine/load` | Fetch, check, unpack, the fixed room, whole swaps | `contract`, `engine/gpu`, `engine/plan` |
| `engine/stages` | Deep space, System, Surface, Specimen | `contract`, `kit`, `engine/gpu`, `engine/plan` |
| `engine/shared` | Light, clear things in order, the look, tone | `contract`, `kit`, `engine/gpu`, `engine/plan` |
| `engine/draw` | Carries a plan out: a plan goes in, a picture comes out | `engine/gpu`, `engine/stages`, `engine/shared`, `engine/plan` |
| `engine/run` | The loop, the clock and the wiring, inside the worker | Every folder under `engine/` |
| `content/` | The block: recipes, sources, frames. Data and no code | `contract` |
| `top/` | What is told on top of the block, as data | `contract` |
| `apps/omnia` | The site, and what is built on top | `engine/act`, `contract`, `top` |
| `apps/bench`, `apps/rig` | One asset alone, and the measuring page | `engine`, `contract` |
| `tools/prove` | Draws both sides of a crossing, and runs the laws that need a picture | `cook`, `engine`, `kit`, `contract` |
| `tests/` | The oracles, the list of photographed views, the faults | Everything |
| `docs/` | This plan, the decisions, the numbers from laptops | Nothing |

**Six lines are held by a test from the first change.**

1. Content never uses the engine, and never refers to what is told on top of it.
2. A stage never uses another stage.
3. The brain never touches the chip.
4. The site, and everything built on top, reaches the engine only through `act`.
5. The cook never uses the engine. Only `tools/prove` joins them.
6. Only `engine/run` joins the parts of the engine.

**One engine worker.** The brain, the loader's swaps and the chip side live in one worker. It draws to a canvas that the page hands over. Fetching and unpacking run in other workers. The page holds `act`, the names on the picture and everything built on top. The same code can run in the page, for a browser that cannot draw from a worker.

Promise 11 then names two faults apart. When a listener is slow, no picture is late. When the page's thread is held, pictures go on, and input waits until the thread is free.

## Why

Change 1 turns the folder lines into a test, and as written they forbade what the design requires. The cook had to draw both sides of a crossing and could use only the contract. The loader had to fill rooms on the chip and could not reach it. The stages needed the shared parts of shaders and could not use the kit. No folder could join the brain, the loader and the stages, and a command sent through `act` reached nothing.

The thread decides every interface under it. A chip device and its buffers cannot be passed between threads, so moving later means reworking the loader, the pools and the passes. One reviewer held the page's thread for one second in headless Chrome 159, on a software chip. The longest gap between pictures was 1,013 ms when the chip was driven from the page, and 18 ms from a worker.

## What it gives up

Firefox lists drawing WebGPU from a worker as partial. Until that is complete, Firefox reports its numbers and does not block a milestone.

## What it changes

`docs/plan.md`: "The repository". `docs/design.md`: "The parts of the engine", promise 11. Change 1 (the test of the lines) and change 4 (the chip layer in its worker).

## How it is tested

The test of the folder lines fails on a planted import across each line. In milestone 0 the rig runs every trial twice, in the page and in a worker, in all four browsers, with a fault that holds the page's thread for one second. Gate 11.
