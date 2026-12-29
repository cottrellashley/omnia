# How the world and knowledge fit together

[What Omnia is for](../why-omnia.md) gives the destination. This page helps a contributor tell what can be made today, what still needs a common capability and what should stay content. [R71 to R78](../requirements.md#how-the-parts-serve-the-goal) record the owner's direction. [D-0274](../decisions/0274-one-universe-and-pages.md) explains the boundary.

## The two ways in

These visits describe the intended experience.

**From the world.** Travel to a place and date. Turn on a View. Follow a route, pick a stop and open its evidence in Pages. Follow an idea away from the map. The world stays where you left it.

**From a question.** Search Pages for seasons, a logical proof, a legal tradition or the life of a person. A proof may need no world action at all. A place with evidence can offer a visit. A lesson can offer a Story that takes the controls when asked. Grabbing the world gives control back to the visitor.

The physical tree answers **what can I enter here and now?** Links among subjects answer **what else does this connect to?** Keep both. Many articles can discuss the same event. One article can bring together many places, times and interpretations. A coordinate alone never identifies an idea, a jurisdiction or a person.

## What works today

[History](history.md) connects events and articles in both directions. [Borders](borders.md) lets a visitor choose a territory on Earth or search for its name in Pages and visit it. A visit is one explicit action by the visitor. Guided playback remains open.

| Part | Working evidence | Boundary still to cross |
|---|---|---|
| Space and time | [Things](../../contract/things.ts) have identities, parents and lives. A [world view](../../contract/view.ts) and its [link](../../contract/link.ts) describe a visit. The engine can evaluate a date directly | A new node can affect what a neighbour sees and how it is lit. [Inserting an intermediate node](../decisions/0028-a-thing-between-two-others.md) still has [open cases](../contract-gaps.md) |
| Cities | [Small records](../../contract/buildings.ts) can share assets. [Tests](../../tests/act/preload.test.ts) exercise a plan from the air and detailed faces on demand. [Dated buildings](../decisions/0272-buildings-by-date.md) rise and fall reversibly | Cooked pages also carry derived lighting and appearance. Ordinary building rows lack individual ids and sources. The first timing convention is illustrative. Today's survey alone cannot tell a building's history |
| Evidence | [An exclusion test](../../tests/past/past.test.ts) keeps invented houses off a known footprint during 1720–1850 | Excluding guesses does not supply a replacement. [Typical ground](../../engine/brain/made-ground.ts) can be suppressed for a whole body when described ground appears. Arbitrary local replacement still needs proof |
| Going deeper | [The descent](../../engine/brain/within.ts) can use an authored material or [the surface under the centre](../../engine/brain/under.ts). [The matter handoff](into-matter.md) describes the samples | A fallback can infer material from appearance. The reader lacks a public specimen identity. A named building is insufficient to distinguish a particular pane from its frame |
| Pages | [The reader](pages.md) follows a named pick or step, pins, restores its own history and runs independent exercises. [Library](../../apps/omnia/pages/library.ts) can open a subject with no coordinates. A pinned article can be shared with a view | Search includes 1,551 mapped territories once the Borders catalogue has loaded. A general index across collections remains open |
| Views | [History](history.md) connects seven events to the book. [Dated geography](geography.md) adds simultaneous groups, a jurisdiction change, a fictional encounter and personal files. [Borders](borders.md) shows reconstructed territories from 3400 BC to 2024 | History selects one collection at a time. The atlas gives one account of a frontier. [Public contributions](contributions.md) and comparing competing accounts remain open |
| Control | The public [engine API](../../engine/act/engine.ts) accepts [actions](../../engine/act/actions.ts) and reports [notices](../../engine/act/notices.ts). A script can set a date, turn, zoom, pick or fly. [Journeys](../../contract/journeys.ts) describe timed paths | Pages does not yet initiate a tour. There is no public command to follow a whole timed path or switch arbitrary knowledge layers. Individual scripted commands are already possible. [The rig](../../apps/rig/journeys/ride.ts) and [the survey trial](../../apps/omnia/journey.ts) have other jobs |

## Where a change belongs

- **A new observation or better account of a place** belongs with evidence. Record its source, time, extent, what it says and how sure it is. Keep the five distinctions in R57. Political boundaries need dated evidence. Document disagreement and gaps. An uncertain route can show attested stops without drawing an invented journey between them.
- **A better model of a familiar thing** belongs with a reusable asset, a rule or an authored happening. The engine resolves visible geometry, depth, shadows, levels of detail and loading at the current state. It should never need the names of the two objects in an overlap. A genuinely new kind may require a general capability with tests.
- **A new question to ask of the world** belongs in a View. Name the evidence, the applicable places, dates and scales, the marks to show and where each leads. Keep a boundary's legal meaning distinct from its shape. Different kinds of authority may overlap. A View can end at a date even when an article about it remains readable.
- **An explanation** belongs in Pages. A lesson can link to evidence, alternative interpretations, diagrams, stories and other subjects. A diagram's private time and the date of the universe are separate. The first four lessons are examples. They leave the long-term authoring format open.
- **A guided tour** is scripted use of the public controls. The caller may be the website, an agent or a harness. It can supply a script from anywhere or decide one move at a time. No part has to live in Pages. Follow the current notice when a move depends on arriving somewhere. Give a visitor's input priority over any late command. Keep a pinned article independent of the path.

## How a caller drives the world

On an existing engine instance, `engine.listen(hear)` subscribes to the notices and returns the function that stops that subscription. `engine.act(action)` gives the engine a command. A command that depends on a particular picture can use `engine.act(action, shown)` so that it loses to an intervening user action. The caller can use these operations without importing the reader, knowing its layout or shipping any article.

For instance, send a date, await the corresponding picture, fly towards the subject and check the reported view. A date change can end an active flight in [the current implementation](../../engine/run/visit.ts). A script should not assume that sending both in quick succession means it has arrived. The caller can stop listening when finished. A browser still hosts the engine and canvas today. Omitting the Pages interface does not require a server process or a network API.

## What would prove the design

These examples are proposed checks for future work. The existing gates remain in force.

1. **One tour, two callers.** Have a harness drive a seasons script with no Pages module. Have a website initiate the same script. For the same release, initial view and inputs, compare the world state at June and December, including date, target, angles and scale. Start in the middle. Interrupt a flight and verify that no late command pulls the camera back. Attach a different explanation, then remove it entirely. The world path stays the same. The existing seasons diagram remains an independent experiment.
2. **A life, a law and an idea.** The [first example](history.md) connects Franklin and the concept of alliances. Start at a documented stop in Franklin's life. Read a source. Visit another attested stop from the same article. Separately, compare accounts of English common law and Germanic legal traditions. Open a View of legal history and check one jurisdiction before, during and after a sourced interval. Never infer the law from present-day country borders. Follow a related argument into philosophy and logic. Search directly for the same idea with no world location. Check that removing the overlay leaves the article usable.
3. **One plot changes, the rest of the city survives.** Start with a reconstruction. Add evidence concerning just one footprint for an interval. Test before, at and after both ends by direct entry and rewind. Check for doubled buildings, gaps, stale shadows and lost neighbours at both aerial and street scales. Include a case where only the footprint is known. A surveyed outline cannot silently certify the inferred height or date.
4. **Replace a scene, then go deeper.** Change the Moon-forming event without breaking entry, exit, time or links to the lesson. Add a level between two existing scales. Check the light and visibility from neighbouring paths. Pick the glass and the frame of one window, or the leaf and the soil beneath it. Verify that each leads to its own sample and explanation. Try a different city with the same assets.

## Choosing work without drifting

The owner's current assignment takes precedence. For an unassigned next step, compare work by what a visitor could discover, which assumption it would test and what the next author could reuse. Name a counterexample. For instance, a lesson attached to the Earth alone cannot establish that a visitor can search for logic.

A useful next demonstration would be the **same short seasons tour from two callers** paired with **one idea with no coordinates**. That tests the independence of control from the website and the independence of ideas from geography. Work on reaching every scale, the satellite crossing, fast loading and extensible evidence continues to matter. The [implementation backlog](README.md#what-is-unfinished-in-order-of-importance) tracks that work separately.

[Pages controls and authoring](pages.md) · [Engine design](../design.md#what-sits-on-top) · [What stands at each scale](../vision.md)
