# Change 0005: The rig and its ten trials

- Milestone: 0
- Needs: change 4
- Needs the owner: no. The runs on both laptops are for change 6
- Gates it moves: 16, as the instrument that will measure it

## Why

Every claim of speed comes from the rig, on real laptops. No agent has a graphics chip, so the rig must be something the owner can run by opening a link.

## Build

In `apps/rig`.

- A page that drives itself. It reports the browser, the chip and its limits, and whether the timer is offered and how it is rounded.
- It plays a journey, in the format of the contract, and times every pass and the whole picture. It records the interval between pictures as shown, each gap with what the engine was doing, and the delay from an input to a change that is seen.
- It runs every trial twice: with the chip driven from a worker, and from the page.
- It gives no number where it finds cause to doubt one, and says what made a whole run not count.
- It ends by writing one file of numbers, in a stated format, and offers it as a download and as text to copy.
- **Ten trials on plain shapes**: filling pixels; drawing many copies; reading bricks of gas; reading heights; sending tiles to the chip; building a set of shaders from cold; reading back one pixel of identities; unpacking in a worker; drawing while the page's thread is held for one second; a first picture from cold.
- Before a trial is run on a laptop, a decision note states the number for it that means "change the design" ([D-0019](../decisions/0019-the-rig.md)).
- The pages are published at a link from `main` ([D-0020](../decisions/0020-where-the-pages-are-published.md)). A workflow runs the rig there after each publication.
- [measurements/README.md](../measurements/README.md) is brought up to date with the real link and the real steps.

## Tests

- The rig runs to its end on the software chip, inside the one command, and writes a file in the stated format.
- A tool, `npm run numbers`, reads a file of numbers and compares it with the limits, and fails on a planted bad number.
- The format of the file has a version, and a file of an older version is refused with a plain message.

## Done when

- The rig is at a public link and runs to its end in Chrome on the software chip.
- The owner has been told, in the pull request and in [status.md](../status.md), exactly what to do on each laptop.
- The one command is green.

## Do not

- Do not send any number home from the page. The rig writes a file, and the owner hands it over ([open-questions.md](../open-questions.md), question 20).
- Do not write a number into [limits.md](../limits.md). That is change 6, from the films.

## Read first

[plan.md](../plan.md): "Milestone 0". [limits.md](../limits.md). [measurements/README.md](../measurements/README.md).
