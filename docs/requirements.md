# What the owner requires

This page records what the owner of Omnia has asked for. It outranks every other page in the repository. Where the design disagrees with it, the design is wrong.

The requirements were given on 27 and 28 December 2026. Words in quotation marks are the owner's own. Later words refine earlier ones, and where two disagree the later one wins. A new requirement from the owner is added here first, with its date, before anything else changes.

## The goal

| No. | Requirement |
|---|---|
| R1 | Omnia lets a person explore "at ANY scale at ANY point in time, all of HUMAN knowledge", as one seamless model |
| R2 | The engine is to be "very very solid", like the engines behind large games, but built for this one very specific system in a browser. "No shortcuts. This is intended to become a POWERFUL custom engine" |
| R3 | The engine is a framework that takes away the need for the people who make assets to know how their work is used inside it. An artist brings "creativity and domain knowledge (how a river should flow and look and behave)" and does not need to understand the engine's optimisations and inner workings. "It just works" |
| R4 | The purpose is to "forget about the mechanics and focus ENTIRELY ON THE DATA, the ASSETS and the rest", so that the world can be made rich and packed full of information |
| R5 | The result should be "EFFICIENT, SMOOTH, CHEAP" and amazing to look at: a "very visually amazing yet pleasing model of the universe" |

## The core

| No. | Requirement |
|---|---|
| R6 | Time and scale are always smooth, and an open world for the user. The owner wrote this in capitals and called it the core |
| R7 | A person can always zoom in and out, always from the Planck length to the observable universe |
| R8 | A person can always move across time, from the Big Bang to now |
| R9 | The whole should look smooth and give "the complete illusion it's a single Universe", while only the detail that is needed is ever shown |

## Fixed constraints

The owner stated these as fact, and as constraints "we WILL stick to". No design may relax them.

| No. | Constraint |
|---|---|
| R10 | A person only zooms in and out, moves against the two angles on a sphere they are centred round, and moves time. Nothing else moves the view |
| R11 | Only certain things in the universe can be at the centre: the Earth, the Moon, the planets and the Sun, a black hole, a neutron star, and so on |
| R12 | On a surface, everything is always seen at the same angle against the sphere. The owner calls this 2.5D. "we CANNOT change the angle we look at the objects! it MUST be cheap but look detailed" |
| R13 | The universe is built as domains that are cheap to move in, with "visually clever TRANSITIONS between domains": from a surface, to a thing on the surface, to the material of that thing, to molecules, and on |
| R14 | It runs in a browser |

## The picture of the tree

The owner offered this picture as an idea and asked for it to be improved where it was weak. The design's six refinements are that improvement.

| No. | Requirement |
|---|---|
| R15 | What can be centred on grows as time runs, like a tree. At the Big Bang there is little to centre on. Then the first stars, then the cloud of the Solar System, then the planets as they form |
| R16 | Time can be moved at any parent scale. A person need not be at the scale of the Earth when the Earth forms. They can stay at the scale of the Solar System, the galaxy or the universe, and on zooming in they see the Earth as it was at that point |
| R17 | Space is so big that another node matters only when a person gets close enough and clicks on it. The engine may take advantage of that |
| R18 | From orbit, the Earth through its ages is simple to show: "it's just 2d on sphere". The warm early Earth, the plates, animals and dinosaurs, the ice ages, early civilisations, and the borders of all nations as they change |
| R19 | Stopping at a time and zooming in on a place enters that place as it was at that time, at the fixed angle. Time still moves the shadows, which should be cheap |
| R20 | Below a town there is a level for the state of matter and the kind of life. A person can zoom into a plant, a tree or grass, an animal, water, stone, walls or roofs, and each shows its own cellular or material structure |
| R42 | The block is a tree that changes over time, and a node can always be put between two others: "it's quite literally just a tree which changes over time or even if needed a tree which ALSO has time as a node parameter", and "at each node we can always place a new node in between nodes within the tree". Given on 28 December 2026 |

## What the engine must make possible

The owner said plainly that these sit "ON TOP of the underlying engine and the contents". The requirement on the engine is that they can be built, and not that it contains them.

| No. | Requirement |
|---|---|
| R21 | The block universe tells what the state of things is: what the user hovered over, clicked and sees, "so that we can BUILD things which can react" |
| R22 | A Spotlight: a clever tile on the screen that shows whatever has been programmed for what we want the user to see |
| R23 | Views such as evolution: at the scale of the Earth, the migration paths of certain animals laid over the globe, and as time goes forward the tree of life growing |
| R24 | Stories. Because scale, the pace of time and the two angles can all be controlled, anyone can make a path, with music and with content for the tile in words and pictures, so that the user is taken along the path to learn a story: history, evolution, a battle, the physics of the Solar System, anything at all |

## What the engine must not assume

| No. | Requirement |
|---|---|
| R25 | The engine does not assume or know which points are important. Today the formation of the Earth and the Moon is an important event. Tomorrow the formation of Saturn can be added, and later the asteroid that killed the dinosaurs, or the great extinctions |
| R26 | Things can always be added, removed and edited, and that must not require the whole code to be redesigned and refactored |
| R27 | The closer to the human level, the more often things change, so nodes there can appear and then disappear. At the scale of Saturn or the Earth they appear and are then always there. The engine should deal with fast changes efficiently, and take advantage of what is known to stay, if that is worth optimising at all |
| R28 | When time moves much too fast for a thing, it is acceptable to define a "time is moving too fast" look for it, so that the disc of the cloud becomes a blur until the pace drops |

## How the work is to be done

| No. | Requirement |
|---|---|
| R29 | The repository starts empty. No existing code is assumed |
| R30 | The research is kept in full: the decisions, the constraints, the evidence, the counterexamples in numbers, the budgets and the questions still open |
| R31 | "Do not treat proposed performance targets as measured results" |
| R32 | The owner is not an expert in engines, and asks the builders to improve the picture where they know better, and to say so |
| R33 | The whole plan is set up in this repository, so that an agent can be set on it and the build begins |
| R34 | The build goes on from one change to the next: "Do not stop until it is all complete." The agent may merge its own work: "You can merege whatever you need to in main". Given on 28 December 2026 |
| R35 | The build goes wide: "i think you are being too conservative.... we have no token sortage, find issues, find optimizations, measure things". Given on 28 December 2026 |
| R36 | The build is to go faster: "We need to speed things up...", and "Run more agents if needed". Given on 28 December 2026 |

## Where each requirement is answered

| Requirements | Answered in |
|---|---|
| R1, R7, R8 | Design: "Into matter, and why the zoom never ends", "The middle of the zoom". Promise 3 |
| R2, R31 | Plan: the four rules. [limits.md](limits.md) marks every number as proposed until it is measured |
| R3, R4 | Design: "Things, happenings and templates". Plan: "The author's side", and the stranger's test of milestone 6 |
| R5 | Design: "The look". Plan: the moving town of milestone 0, and the owner's gates |
| R6, R9 | Design: "Crossings", "When time runs too fast to show". Promises 4, 7, 9, 12 and 16 |
| R10, R11, R12, R13 | Design: "How a person moves", "The view", "One surface, from orbit to a street" |
| R15, R16, R17 | Design: "The picture, with six refinements", and the rule that a parent holds the outside of its children |
| R42 | Design: "The picture, with six refinements", "Things, happenings and templates". [Change 0019](changes/0019-what-a-recipe-could-not-say.md) lets the parent and the place of a thing change by date |
| R18, R19, R20 | Design: "One surface, from orbit to a street", "Into matter, and why the zoom never ends" |
| R21, R22, R23, R24 | Design: "What the universe tells", "What sits on top", and the two sections that follow it. Promises 11 and 13 |
| R25, R26 | Design: "The engine knows kinds, and never things". Promise 14 |
| R27 | Design: "Lives long and short". Promise 15 |
| R28 | Design: "When time runs too fast to show". Promises 12 and 18 |
| R29, R33 | This repository, and [status.md](status.md) |
| R34, R35, R36 | [AGENTS.md](../AGENTS.md): "How to do a change". [D-0052](decisions/0052-the-build-goes-on.md) says how the build goes on while it waits for a laptop or an answer |
| R30 | [sources.md](sources.md), [review/](review/README.md) and [decisions/](decisions/README.md) |
| R32 | [open-questions.md](open-questions.md) |

The three reviews of 27 December 2026 checked the design against these requirements one by one. Each requirement was rated met or partly met, and none contradicted. The ten blocking fixes that followed are applied.
