# The pages of the plan

Everything a builder needs is in this folder. [status.md](status.md) says what has been built and measured.

## Read in this order

1. [handoff/](handoff/README.md): how to run Omnia, what works, and what is unfinished.
2. [vision.md](vision.md): the whole of Omnia in one page, scale by scale.
3. [requirements.md](requirements.md): what the owner requires.
4. [design.md](design.md): how the engine works.
5. [plan.md](plan.md): the order of work, the milestones and the folders.
6. [status.md](status.md): where the build stands and what is next.
7. The page of the next change, in [changes/](changes/README.md).

## What outranks what

Where two pages disagree, the higher one in this list wins, and the lower one is corrected in the same change. Decision note [D-0001](decisions/0001-one-source-of-truth.md) gives the reason.

1. The owner's words, recorded in [requirements.md](requirements.md).
2. [design.md](design.md).
3. [plan.md](plan.md), [gates.md](gates.md) and [limits.md](limits.md).
4. [decisions/](decisions/README.md). A note changes the pages above, and the same change rewrites them.
5. [changes/](changes/README.md).
6. [review/](review/README.md), and every source in [sources.md](sources.md). These are advice only.

[vision.md](vision.md) tells what these pages say, and decides nothing. Where it differs from one of them, it is mended.

## Every page

| Page | Holds | Changes when |
|---|---|---|
| [handoff/](handoff/README.md) | All that an agent needs to take over: a front page, and a page for each topic | Something in it is no longer true, or an agent learns what the next one should know |
| [vision.md](vision.md) | The whole of Omnia in one page: every scale, the way from each to the next, and what is decided, assumed and open | Something that it tells is no longer true |
| [requirements.md](requirements.md) | What the owner requires, each with a number | The owner says something new |
| [design.md](design.md) | The design of the engine, and its twenty-three promises | A decision note changes it |
| [look.md](look.md) | How everything in Omnia is drawn: ink and colour on the ground, with pictures | A decision note changes a rule |
| [plan.md](plan.md) | The goals, the milestones, the folders, the risks, the first fourteen changes | A decision note changes it |
| [gates.md](gates.md) | One gate for each promise: its test, where it runs, its pass mark, and when it must first pass | A decision note changes a mark |
| [limits.md](limits.md) | Every limit, how it is measured, and a column for each measure laptop | A laptop measures one, or a decision note changes one |
| [open-questions.md](open-questions.md) | What is needed from the owner, and the answers taken as assumed | The owner answers, or a builder finds a new choice that is the owner's |
| [status.md](status.md) | Where the build stands, what is next, and what waits on the owner | What it says is no longer true |
| [slowest.md](slowest.md) | The slowest places on the way from the universe to a wall, and how they are read | A place gets better or worse |
| [handovers.md](handovers.md) | Each place where one scale or one moment gives way to the next, and whether it holds | A join is seen again, or a new one comes |
| [log/](log/README.md) | One page for each change that came into `main` | Every change |
| [time-and-scale.md](time-and-scale.md) | What there is to see at each scale in each age, how fast it is best watched, and the first 380,000 years in numbers | A recipe of our own block fills a place in it, or a date turns out wrong |
| [contract-gaps.md](contract-gaps.md) | What the contract still lacks, and by when each gap must be closed | A gap is found, or closed |
| [glossary.md](glossary.md) | The words of the project | A new word is needed |
| [changes/](changes/README.md) | One page for each planned change | A part ends, and the next is planned |
| [decisions/](decisions/README.md) | One note for each decision, with its reason | A decision is made |
| [measurements/](measurements/README.md) | The files of numbers from the measure laptops | The rig is run |
| [review/](review/README.md) | Three independent reviews of 27 December 2026, and what was done about them. The design held against two papers on OpenSpace | Never. It is a record |
| [sources.md](sources.md) | Every source, and what was taken from it | A new source is used |
