# D-0021: The photographs, and when two pictures are the same

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that built change 0007
- Raised by: change 0007, which asks for the test tool's own comparison to be tried first, and leaves open what is compared, what counts as the same, what is kept for each stack, and how a changed picture is approved

## Decision

**The pixels are read from the chip.** The page of a photograph draws its view, settled, and copies the pixels back from the chip. So the browser has not scaled them, laid them on a page or changed their colours.

**Every pixel has to be the same, to the last bit.** One pixel that differs by one step in 8 bits fails the check. This is stricter than the limit for a settled view that is drawn twice, which lets every pixel be one step off, and one in a thousand by any amount. That limit stands, for gate 1 and for real chips. [limits.md](../limits.md) now has a row for each.

**Each stack has last pictures of its own,** in a folder of `tests/photographs/last`, and is held against no other. The folder is named by the chip, the system and the sort of processor. The first is `software-chip-linux-x64`, which the agents' machines and GitHub share. On a stack with no last picture the check fails, says that nothing was compared, and names the command that makes one.

**A new Chrome is held against the pictures of the one before it.** The browser is pinned, and the same for every stack, so the folder does not name its version. The change that moves the pin then says which pictures it altered, like any other change.

**One command approves.** `npm run approve` draws every view on the list, and makes what it drew the last picture. For each picture that it replaces, it leaves the old one, the new one and the difference side by side in `tests/photographs/altered`, which git ignores. The check leaves the same there when it fails.

**An eleventh check, `photographs`.** It has a line of its own, with the number of views and the time that they took. Above ten minutes the line says so loudly. It waits for the check of the software chip, because each keeps the whole machine busy.

**The comparison is our own.** It is a short file, `tests/photographs/compare.ts`, and not the one that comes with Vitest.

## Why

**Vitest 5.1.2 can compare screenshots, and was tried on the lit ball.** Its [guide](https://github.com/vitest-dev/vitest/blob/v5.1.2/docs/guide/browser/visual-regression-testing.md) was read for this version.

| Planted in the lit ball | Vitest as it comes | Vitest at its strictest | Ours |
|---|---|---|---|
| One step in 8 bits over 1.1% of the picture | Passed | Caught | Caught |
| Twenty steps in 8 bits over the whole picture | Passed | Caught | Caught |
| A shift of one pixel | Caught | Caught | Caught |

Its strictest settings would do for the comparison. These things rule it out.

- It compares what the browser shows on a page, and cannot be given the pixels that the engine drew.
- It takes a picture again until two agree. One that was wrong at first, and right 0.12 seconds later, passed.
- Where there is no last picture it makes one and fails once. The next run passes, though nobody has approved anything.
- When it is told to replace a picture, it leaves nothing of the old one.
- The tests would run inside the browser, which Vitest starts in a way of its own. That takes 17 more packages, beside the way that the chip layer already has.

**By its source, the software chip gives the same bits on every 64-bit Intel or AMD processor.** What was read is the [source of the software chip](https://github.com/google/swiftshader/tree/cddb5c91b23ff70a1f607ea31610aa0d7f4b5ad5) that the pinned Chrome is built with.

- It asks one thing of such a processor: whether it has the instructions called SSE4.1. Every one made in the last ten years has them.
- It uses none of the instructions that give an approximate answer, which are the ones that differ between makers. It never joins a product and a sum into one rounding.

What was tried agrees with that, all of it on the agent's machine. The ball came out the same in every launch, on one processor of the four, and with the newer instructions of the processor kept from the C library. At three sizes it was the same as the screen shows it. The first run on GitHub is the proof there.

**A rule with an allowance would have a blind spot.** One pixel in a thousand is 57 pixels of a photograph. A small mark could go in silence. Where the bits repeat, nothing is gained by it.

## What it gives up

- A change that alters the rounding of one pixel has to approve it, and say why.
- One thing comes from outside Chrome. A shader's `asin` is worked out by the C library of the system, and [glibc 2.41](https://github.com/bminor/glibc/blob/glibc-2.41/NEWS) rounds it otherwise than the 2.39 of the agents' machines and of GitHub. The ball uses it, and came out the same when its answers were rounded in the newer way. If a photograph ever differs between two machines for this, `atan2(y, sqrt(1 - y * y))` in the shader gives the same angle without the library.
- If two machines of one stack ever draw a picture differently, the check cannot be green on both. Then what makes them differ is taken out, or the name of the stack is made finer.
- A Mac with Apple silicon makes its machine code in another way, so it is another stack. Neither a Mac nor Windows has pictures yet.
- No machine sees whether the pull request says why a picture changed. The check and the command both ask for it.
- Git keeps every picture that was ever approved. The first takes 21 KB.

## What it changes

`docs/limits.md`: a row under "Pictures". `docs/plan.md`: "Milestone 0". `docs/glossary.md`: the last picture, and a stack. `docs/changes/0007-photographs.md`: what an entry of the list is. `AGENTS.md` and `CONTRIBUTING.md`: how a view is added and how a picture is approved. `.github/workflows/verify.yml`: a failed run on GitHub keeps the altered pictures.

Two sentences of [D-0018](0018-the-chip-layer.md) change. Not every test that draws runs in the check of the software chip, because the photographs have their own. And when the pin moves, only the photographs that come out otherwise are made again.

## How it is tested

`tests/photographs`. On every last picture that is kept, a shift of one pixel in each direction is caught, and so is one step in 8 bits over 1% of it, and in one colour of one pixel. A thousand random changes are told exactly. A photograph is the same as the screen shows, and the same in two launches. Random views reach a page whole. The approving command is run in a copy of the repository, and once where nothing can be drawn.

Three planted faults turn the one command red: a picture shifted by one pixel, one step in 8 bits over 1% of a picture, and a stack that has no last pictures.
