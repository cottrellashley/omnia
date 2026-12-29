# Omnia

Omnia lets a person explore all of human knowledge at any scale and at any point in time. They zoom from the Planck length to the observable universe, and move the date from the Big Bang to now, in a browser.

This repository is its engine: a purpose-built engine for space, scale and time, drawn with WebGPU. It draws a block universe. Everything is prepared beforehand, nothing is simulated while a person watches, and the person only moves the view. The people who fill it with rivers, buildings, planets and data never have to learn how it works.

**New here? Read [docs/handoff/README.md](docs/handoff/README.md) first.** It says how to run Omnia, how its parts fit together, what works and what is unfinished. Then [docs/vision.md](docs/vision.md) tells the whole of Omnia in one page: every scale in order, from the observable universe down to what a brick is made of, and what is decided, assumed and still open.

## Where it stands

**The engine runs, and is not finished.** [Open it in Chrome](https://omnia-zeta-six.vercel.app/omnia/), and go from the whole universe down to a brick of New York, on any date. The repository also holds the complete plan: what the owner requires, the design, the order of work, the tests that end each step, and the one command that every change must pass. No speed in it has been measured, and every limit is a proposal.

The design was reviewed on 27 December 2026 by three independent reviewers. All three said: start after ten blocking fixes. Those fixes are applied, and [docs/review/](docs/review/README.md) holds the reviews.

[docs/status.md](docs/status.md) says what is built, what there is to see, and what is next.

## To start the build with an agent

Open this repository with a coding agent and say:

> Read AGENTS.md and begin.

The agent reads [AGENTS.md](AGENTS.md), finds the next change in [docs/status.md](docs/status.md), does it on a branch, and opens a pull request. Each change is small and ends on tests that a machine can run.

## What the agent will need from you

An agent has no graphics chip, so a few things only the owner can do. [docs/open-questions.md](docs/open-questions.md) lists them all. The first ones are these.

1. **Name the Windows laptop** that is to be the measure, beside an M1 MacBook Air. It needs an Intel or AMD processor and no separate graphics chip.
2. **Run the measuring page on both laptops.** Open [the page](https://omnia-zeta-six.vercel.app/rig/) on each, press Start, wait about eleven minutes, and hand back the file it makes. [docs/measurements/](docs/measurements/README.md) gives the steps.
3. **Judge the look in motion.** You have chosen the look of the ground from stills, and [docs/look.md](docs/look.md) shows it. Left are [the cloud of the Sun](https://omnia-zeta-six.vercel.app/look/?show=cloud), and the way down to a brick once the engine draws it.
4. **Choose the licences** before any outside data is added.

Thirty more choices have an answer that the design has taken as assumed, so that work can begin. Read them in [docs/open-questions.md](docs/open-questions.md), and change any of them with a word.

## The pages

| Page | Holds |
|---|---|
| [docs/handoff/](docs/handoff/README.md) | All that an agent needs to take over. To be read first |
| [docs/vision.md](docs/vision.md) | The whole of Omnia, scale by scale |
| [docs/requirements.md](docs/requirements.md) | What the owner requires. It outranks everything else |
| [docs/design.md](docs/design.md) | How the engine works |
| [docs/look.md](docs/look.md) | How everything is drawn: ink and colour on the ground, with pictures |
| [docs/plan.md](docs/plan.md) | The order of work, the milestones, and the folders |
| [docs/gates.md](docs/gates.md) | The twenty-three promises, the test for each, and when each must first pass |
| [docs/limits.md](docs/limits.md) | Every limit, and whether it has been measured |
| [docs/changes/](docs/changes/README.md) | The first fourteen changes, one page each |
| [docs/status.md](docs/status.md) | Where the build stands, and what waits on the owner |
| [docs/decisions/](docs/decisions/README.md) | Why each thing is the way it is |
| [docs/open-questions.md](docs/open-questions.md) | What the owner still has to decide |
| [docs/glossary.md](docs/glossary.md) | The words |
| [docs/review/](docs/review/README.md) | Three independent reviews of the design |
| [docs/sources.md](docs/sources.md) | Every source, and what was taken from it |

## Licence

No licence has been chosen yet. Until one is added, all rights are reserved by the owner.
