# Change 0004: The chip layer in its worker

- Milestone: 0
- Needs: change 1
- Needs the owner: no
- Gates it moves: none yet. It is what gates 9 and 19 will be tested on

## Why

The rig needs something to time, and the thread that drives the chip decides every interface above it. A chip device and its buffers cannot be passed between threads, so this choice is made first.

## Build

In `engine/gpu`, which uses nothing else of ours. The loop and the choice of thread go in `engine/run` ([D-0007](../decisions/0007-folders-and-threads.md)).

- Asking for a device, with only the core of WebGPU. No optional feature is required. The timer is used where the browser offers it, and its absence is reported.
- **The device lives in a worker**, and draws to a canvas that the page hands over. The same code can run in the page, chosen by one setting.
- Pools of fixed size for buffers and textures. Nothing is created on the path of a picture.
- A fixed list of passes. Each has a name and a timer. The whole picture is timed as well.
- Losing the device and getting one again, as a fault that can be switched on.
- One lit ball, as the first picture.

Also the smallest harness that draws that picture on a software chip, inside the one command: headless Chrome, started with the flags that put WebGPU on a software chip. Pin the version of the browser.

## Tests

- The picture of the lit ball is the same from the worker and from the page, on one stack.
- Two launches give the same bytes.
- With the device lost and found again, the same picture returns.
- With the page's thread held for one second, the worker goes on drawing. Record the longest gap for both settings.

## Done when

- The one command draws the lit ball on the software chip and is green.
- Where the machine cannot start a software chip at all, the one command says so in one loud line and the workflow on GitHub still runs it. It never passes in silence.

## Do not

- Do not build stages, light or a look.
- Do not claim any speed. A software chip says nothing about a laptop.

## Read first

[design.md](../design.md): "The parts of the engine", under "One engine worker". Decision note [D-0007](../decisions/0007-folders-and-threads.md). [plan.md](../plan.md): "Milestone 0".
