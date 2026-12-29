# Instructions for an agent working on Omnia

**Omnia is the vision.** One place to explore all human knowledge. A visitor travels through the **Block Universe with Views** and explores ideas in **Pages**, a website in its own window. A View can lead to a subject, and a subject can offer a visit. Either part is useful on its own. Read [what Omnia is for](docs/why-omnia.md) first.

The engine is a core part of how we make this possible. It draws a world from facts, rules and reusable assets at the requested date and scale. The world must give the same answer whether someone arrives directly or by travelling. Keep subjects and explanations in content and the site. Keep the engine able to serve the next author.

**Working on Omnia** means following the owner's current priority. Explain what a visitor can discover or what another author can now add or replace. A beautiful example should show how the next example works. Check [what exists and what is missing](docs/handoff/knowledge.md) before treating an example in the vision as a feature, a task or a promise already met.

**A guided tour is a script using the public controls of the Block Universe.** The website, an agent and a test harness are peers. The script can come from outside the site or be generated as it runs. Keep it usable with Pages absent. Any explanation or audio is optional.

**Choose the smallest contribution that expresses the claim.** Read [how to contribute](docs/handoff/contributions.md). A person can bring a life as a local file. Shared physical changes such as the Moon-forming impact call for review. Do not put executable behaviour into a data module.

## Start here, every session

1. Start with [the purpose](docs/why-omnia.md), then [the handoff](docs/handoff/README.md) and [current work](docs/status.md). The owner's latest direction takes priority over the backlog. For an assigned task, stay with it.
2. Read the page of that change in [docs/changes/](docs/changes/README.md), and the sections of the design it names.
3. Read [docs/open-questions.md](docs/open-questions.md). If the change rests on an answer marked "ask before" that change, ask the owner first.
4. Do the change. Then add its page to `docs/log`, and update `docs/status.md` where it is no longer true, before you stop.
5. Leave behind what the next agent needs. If you know something about a topic that stands nowhere yet, write it into the page of that topic in [docs/handoff/](docs/handoff/README.md) (R65).

On your first session also read [the owner's requirements](docs/requirements.md), [the tour at every scale](docs/vision.md), the lead of [the engine design](docs/design.md) and [the plan](docs/plan.md) as far as “Milestone 1”.

## What outranks what

1. The owner's words, recorded in `docs/requirements.md`. A new word from the owner in your session outranks everything. Add it there first.
2. `docs/design.md`.
3. `docs/plan.md`, `docs/gates.md` and `docs/limits.md`.
4. `docs/decisions/`. A note changes the pages above, and the same change rewrites them.
5. `docs/changes/`.
6. `docs/review/` and the sources. These are advice only.

If two pages disagree, the higher one wins. Fix the lower one in the same change, and say so.

`docs/why-omnia.md` explains the purpose. `docs/vision.md` describes the experience at each scale. Both summarise the owner’s requirements. Where either differs from the requirements, mend it.

## Rules that are never broken

- **The three fixed constraints on travel in the Block Universe.** A person only zooms, turns two angles and moves the date. The ground is always seen at one fixed tilt. Only certain things can be chosen. Do not add a free camera, a second tilt, or any other way to move the world. Stories use the same controls. Figures and simulations inside Pages can have their own controls and clocks.
- **No number is called measured unless a file in `docs/measurements` holds it.** Every limit is a proposal until a laptop has measured it. You have no graphics chip, so you cannot measure speed. Say "proposed", "estimated" or "not measured".
- **The engine knows kinds, and never things.** No id from the block, and no number of our own world, goes into `engine/`, `cook/`, `contract/` or `kit/`. If you are about to write code for the Earth, a river or one happening, stop: it belongs in a recipe.
- **The folder lines hold.** The table in `docs/plan.md`, "The repository", says what each folder may use.
- **Nothing on the path of a picture waits** on the network, on a shader being built, or on an answer from the chip.
- **No code from the earlier engine.** This repository started empty on purpose.
- **Code by others comes from OpenSpace alone.** Each piece says so in its file, and keeps the notice of its licence ([D-0093](docs/decisions/0093-what-is-taken-from-openspace.md)).
- **A gate or a limit is never weakened to make a test pass.** If one is wrong, write a decision note that says what is given up.
- **Do not add a licence file.** The owner has not chosen one.
- **Do not commit to `main`.** Work on a branch, open a pull request, and merge that.

## How to do a change

1. Work on a branch named `change/NNNN-short-name`.
2. Write the tests with the code. Test every decision against its oracle, or against properties that must always hold.
3. If you alter the contract, a limit or a pass mark, write a decision note from `docs/decisions/0000-template.md`, and update the pages it changes in the same change.
4. Run the one command, `npm run verify`. It must be green on a clean copy. [CONTRIBUTING.md](CONTRIBUTING.md) says how to set it up.
5. Open one pull request for the change. Say what it proves, which gates it moves, which photographs it altered and why, and what is left for the owner.
6. In the same pull request, add a page to `docs/log`, and update `docs/status.md` where it is no longer true.
7. Merge the pull request yourself once its checks are green on GitHub, and go on to the next change (R34).

Changes that do not need each other are built side by side, each in a worktree of its own (R35). They are brought into `main` one at a time and in order, each by a pull request of its own on top of the newest `main`. When a change waits on the owner, say what it waits for, and go on with the next one that does not need it.

A change is done when everything under "Done when" on its page holds. If something does not hold, say so plainly in the pull request. Never report a change as done when a test is failing or a part is missing.

## Many changes at once

Several agents build side by side, and `main` moves under all of them. Three rules keep them from holding each other up.

- **What every change adds goes into a file of its own.** That is a page in `docs/log`, and a note in `docs/decisions`. Neither has a table that all write into.
- **Touch a shared page only where your change makes it untrue.** Do not tidy lines that others may be changing.
- **Once a pull request is green, merge it.** A pull request that waits has to be joined with `main` and checked once more for everything that overtakes it.

## What you cannot do, and how to hand over

You have no graphics chip. Three kinds of proof are therefore not yours.

| Proof | Who gives it | How you ask |
|---|---|---|
| Speed and smoothness | The owner, by running the rig on the two measure laptops | Write the exact steps under "Waiting on the owner" in `docs/status.md`, and in the pull request |
| That a picture is right on a real chip | The same run | The same way |
| That the look is beautiful | The owner's eye | Say which stills or films to look at, and where |

While you wait, go on with work that needs no laptop. Do not claim the exit of a milestone or of a part until the numbers are in. Milestones 2 to 4 may start before milestone 1 has ended, each in its own half of the engine (`docs/plan.md`, "Two halves and the join"). Milestones 5 and 6 may not.

The owner is not an engineer. When you ask the owner for something, use plain words, give exact steps, and ask for one thing at a time.

## Proving your work without a graphics chip

- **Decisions.** Plain functions, tested against the slow and obviously right oracles in `tests/oracles/`.
- **Pictures.** The one command draws them on a software chip, in one pinned version of Chrome. The file of a test that draws is named like `tests/gpu/ball.chip.test.ts`, and opens its page through `tools/browser`. Draw small, and compare only within one stack.
- **Photographs.** Each picture that the engine draws has a view on the list in `tests/photographs/list.ts`, and is held against its last picture. [CONTRIBUTING.md](CONTRIBUTING.md), "The photographs", says how to add a view and how to approve a picture that has changed. Look at each picture before you approve it, and say in the pull request why it changed.
- If the software chip will not start on your machine, say so in one loud line. Never let a check pass in silence because it could not run.

## When the design is wrong, or silent

Do not quietly build something else.

- If the choice is about how the engine is built, write a decision note, change the design in the same pull request, and go on.
- If the choice changes what a visitor sees or can do, it is the owner's. Write the note as "proposed", add a row to `docs/open-questions.md` with your recommended answer, and ask the owner.
- If a number in `docs/limits.md` or `docs/gates.md` cannot be met, say so with the evidence. Do not change the number on your own.

## Writing

- Plain English, short sentences, and the words in [docs/glossary.md](docs/glossary.md). The owner reads these pages.
- A page states each fact as it stands. It does not tell the story of how it got there. That belongs in a decision note.
- Messages from `check` and from the cook are written for somebody who has never seen the engine. They say what is wrong, where, and what to do.
- Keep each page true. A change that makes a page out of date fixes the page.

## Where things are

| You want | Read |
|---|---|
| Where to begin, and what is unfinished | `docs/handoff/README.md` |
| The purpose of Omnia | `docs/why-omnia.md` |
| How the universe, Views and Pages fit together | `docs/handoff/knowledge.md` |
| The Block Universe at every scale | `docs/vision.md` |
| What the owner asked for | `docs/requirements.md` |
| How the engine works | `docs/design.md` |
| How everything is drawn: washes, shade, lines and marks | `docs/look.md` |
| What there is to see at each scale in each age | `docs/time-and-scale.md` |
| The order of work, and the folders | `docs/plan.md` |
| What must pass, and when | `docs/gates.md` |
| Every limit, and whether it is measured | `docs/limits.md` |
| What is next | `docs/status.md` and `docs/changes/` |
| Why a thing is the way it is | `docs/decisions/` |
| What the owner still has to decide | `docs/open-questions.md` |
| What the contract still lacks | `docs/contract-gaps.md` |
| The words | `docs/glossary.md` |
| What three independent reviewers found | `docs/review/` |
