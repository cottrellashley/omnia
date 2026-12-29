# D-0274. One universe with Views, and Pages

- Date: 29 December 2026
- Status: accepted for the purpose and division of work. The examples in the handoff are proposals.
- Decided by: the owner
- Raised by: [R71 to R76](../requirements.md#how-the-parts-serve-the-goal), answering question 19

## Decision

Omnia is the undertaking to make all human knowledge explorable. Its engine is a core part of the implementation. A visitor has two places to work. The Block Universe carries Views that make relationships visible at the relevant place, scale and date. Pages is a website in a window. The Mind is the world of connected ideas reached through Pages. A visitor can enter it from the universe or begin there.

A physical thing can lead to many subjects. A subject can lead to many dated places or have none. A View, a link between an event and a subject, and a Story are authored content. The site owns their meaning. The engine draws the requested layers and exposes state and controls common to all subjects. The visitor chooses whether to follow, stay with an article or give a Story control. Ordinary reading keeps the [independence of Pages](0273-the-pages-window.md).

## Why

A journey can be seen on a map. A philosophical question raised by a letter written on that journey has no natural place in the tree of physical things. Assigning a single parent to it would lose connections. The engine's rules for the camera and the clock apply to travel. A diagram inside a lesson is free to have its own controls.

## What it gives up

A world link alone cannot describe the reader, a selection of Views and a Story in progress. Sharing those together will need a site address that preserves the world link. A single id for both a thing and an article, as in the first four lessons, will no longer be enough.

## What it changes

[The purpose](../why-omnia.md), onboarding, [the design](../design.md#what-sits-on-top), [the plan](../plan.md), [the glossary](../glossary.md), [the vision](../vision.md), [question 19](../open-questions.md) and [the handoff](../handoff/knowledge.md). The runtime, contract, budgets, photographs and gates stay as they are.

## How it is tested

The [worked examples](../handoff/knowledge.md#what-would-prove-the-design) describe the evidence to collect as each part is built. [Gates 10, 11, 13 and 14](../gates.md) still apply. This decision does not claim that any of the proposed interactions has passed.
