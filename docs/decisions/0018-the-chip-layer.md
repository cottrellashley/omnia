# D-0018: The chip layer, and the browser that draws its pictures

- Date: 28 December 2026
- Status: accepted. [D-0051](0051-when-the-chip-breaks-down.md) says what else a page does when a worker loses its chip, and what a pool refuses
- Decided by: the agent that built change 0004
- Raised by: change 0004, which leaves open how the pages are served, which browser draws the pictures and how it is pinned, and what the layer allows

## Decision

**One published Chrome draws every picture.** It is Chrome for Testing 159.0.8154.112, the headless shell. `tools/browser` fetches it from Google's public store the first time it is needed, keeps it in the person's home folder, and refuses any other version. Playwright drives it.

**Five flags put its WebGPU on a software chip.** Two give the chip: `--enable-unsafe-webgpu` and `--use-webgpu-adapter=swiftshader`. Three more let a canvas show what was drawn: `--enable-features=Vulkan,SkiaGraphite`, `--use-vulkan=swiftshader` and `--use-angle=swiftshader`. Without them the chip is lost at the first picture, because the browser has no way to share a canvas with it.

**Vite serves the pages.** A shader is a plain WGSL file, brought in as text. Nothing joins shader files yet, because no shader is made of two.

**A tenth check, `software chip`.** Every test that draws runs in it, and its file is named like `tests/gpu/ball.chip.test.ts`. Where no software chip starts, the check fails, with one loud line and the reason.

**The layer in `engine/gpu`.**

| Rule | How it is held |
|---|---|
| Only the core of WebGPU is asked for | The timer is the one optional feature taken. Without it the same picture is drawn, and the page is told |
| Nothing is made on the path of a picture | While a picture is drawn, every call that makes something on the chip is refused with a message. An encoder is allowed, because each picture needs a fresh one |
| Pools have a fixed size | A pool of buffers is one buffer cut into slots. A pool of textures is one texture with a layer for each slot. So a pass is given a pool once, and never again for each thing. The engine counts the bytes of each |
| Nobody waits for the timers | At most four pictures wait for their times. A picture beyond that goes untimed. Each of the four has stamps of its own, because a chip may start on the next picture before it has handed out the times of the last one |
| A lost chip is replaced | Everything is built again on the new one. Where a worker draws, the page starts another worker as well ([D-0051](0051-when-the-chip-breaks-down.md)). A chip that is lost again within ten seconds is asked for after a pause, which grows from 0.05 to 2 seconds |

**The loop and the choice of thread are in `engine/run`,** where [D-0007](0007-folders-and-threads.md) puts them. The page and the engine talk through a port. The port is the same in both threads, so the same code runs in either.

**One set of types serves all the code.** Browser code and the rest are checked together, as [D-0014](0014-the-one-command.md) has it.

## Why

- Two machines can carry different builds of a browser under one version of Playwright. A picture can only be compared with the last one if both came from the same build, so the build itself is pinned. The store is open to the agents' machines and to GitHub alike.
- The flags were found by trying them, on this version. Fifteen of the seventeen sets that were tried lost the chip within a tenth of a second.
- Making a buffer or a pipeline can hold a picture up, and reading the code cannot find every such call. A call that is refused is found by the first test that draws.
- A driver that breaks down once often does so again at once. Asking without a pause would drive it hard, and the picture would flicker.

## What it gives up

- The first run of the one command fetches 130 MB.
- A newer Chrome is used only when somebody moves the pin. That is one line in `tools/browser/chrome.ts`, and every photograph must then be made again.
- The flags are for testing, and a later Chrome may drop or rename them.
- A software chip on a Mac or on Windows has not been tried.
- Code for the browser and code for Node are not kept apart by their types. A slip is found when it runs.

## What it changes

`docs/plan.md`: the tools, and a row for `tools/browser` in the table of folders, which `tools/verify` and `tools/prove` may use. `AGENTS.md` and `CONTRIBUTING.md`: how pictures are drawn. `docs/changes/0004-chip-layer.md`: what is in `engine/run`. `docs/glossary.md`: a pool and a slot.

## How it is tested

`tests/gpu`. The picture of one lit ball is the same, to the last bit, from the worker and from the page, in two launches of the browser, without a timer, and after the chip was lost under it. Each slot of a pool shows what was written to it, and nothing of another. Two planted faults turn the check red: a shader that does not build, and a machine where no software chip starts.

One run on the agent's machine, with the page held for one second: the longest gap between pictures was 19 ms from the worker, and 1,016 ms from the page. That was on the software chip. It is no measurement of a laptop, and the rig repeats it there.
