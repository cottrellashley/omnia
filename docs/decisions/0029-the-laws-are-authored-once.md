# D-0029: The laws are authored once, and the world follows from them

- Date: 28 December 2026
- Status: accepted. What the design lacks for it is named below, with a proposal for each
- Decided by: the owner (R46 and R47). The agent that joins the engine held the design against it
- Raised by: a train that goes by behind a tree. "It should never need to be authored as a scenario"

## Decision

**What follows from a law is never written down.** A recipe holds facts: where a thing is, how large it is, from when to when it is there, and what it is made of. Nobody writes that a tree hides a part of a train, or that a tower throws its shadow over a street. If a case comes out wrong, the law is mended, and never the case.

**Every law gives its answer directly, from the facts and the date.** So any date opens at once. The same place at the same date looks the same, whether somebody came there from a later date, from an earlier one or by a link. No law may read the picture before, the way somebody came, or a chance that is not drawn from the id of the thing.

**What has to be worked out step by step runs in the cook.** A collision and the growth of a town from one year to the next are of that sort. What comes out are facts with dates, and those go into pages like all others. So nothing is simulated while a person watches, and the world still follows from its laws.

### How the design stands in each of the owner's five parts

| Part | Where it is | Does it hold? |
|---|---|---|
| **World database**: "extremely compact geographical facts and dated changes" | The records of things, happenings, parts, materials and descent, cut into pages by place, size and date | In its form, yes. How few bytes a place needs is not settled |
| **Asset library**: "reusable visual components appropriate to geography, climate, culture and era" | Looks, models, styles and templates, in the kit and in recipes | **In part.** Pieces are shared by whoever names them. No piece can say where it suits, and nothing chooses by that |
| **Temporal laws**: "what exists and how it changes at any requested date" | Lives, phases, keys of a map, plates, turns, orbits, and the flow of time | For whatever has dates, yes. **What changes by rule between two known dates**, such as a wood that grows back, has no form yet |
| **Physical laws**: "valid positions, movement, growth and interactions" | Orbits and turns. What stands on the ground, and goes with its plate. The six effects. The check, which refuses a town off its ground | **In part.** No rule says yet where typical things may stand, so that no tree grows on a road and no house in a river |
| **Rendering laws**: "visibility, occlusion, shadows and visual detail" | One depth for all that is drawn, shadows from the same shapes, and as much detail as the pixels can show ([D-0081](0081-what-stands-in-front-and-behind.md), [D-0090](0090-space-is-seen-in-perspective.md)) | Yes. They go by place, size and cover alone, and never ask what a thing is |

### How the library is to choose

This is a proposal. The change that builds it writes a note of its own.

1. **A piece says where it suits:** in which climates, in which ways of building, for which uses, with which materials, and from when to when.
2. **The ground says what goes for a place:** its climate, its way of building and its use, as layers with dates, like its cover.
3. **One rule chooses.** It takes the pieces that suit, and draws one of them by the id of the thing. It serves a house, a tree, a boat and a coat alike, and knows none of them.
4. **It goes by the date at which the thing began,** and not by the date of the view. So an old house keeps its face while the town round it is built anew.
5. **What a record says beats what the rule chooses.** What the rule chose is marked as typical, as typical ground is.

An artist writes the first of these in the recipe of the piece, and nothing else. The builders write the rule once.

**It is a change of its own in part 1c,** after the near ground (change 0015) and what stands on it (change 0018). The rule belongs to the kit, because the cook and the engine both need it. The same change says where typical things may stand, because both rules read the same layers of the ground.

## Why

The owner's words: "we author the laws once, and the universe emerges from their application. That applies equally to visibility, movement, construction, vegetation, civilisation and the passage of time." And: "The artist creates a beautiful tree once. The engine handles every possible situation in which that tree might appear."

A law that needs the step before it cannot open a date directly. To come from today to the year 1450 it would have to go through 575 years. And it would show another 1450 to whoever came from the other side.

## What it gives up

- A law that depends on its own past, such as erosion or a fire that spreads, cannot run while somebody watches. The cook has to run it, and its results take room.
- What the rule chooses is likely, and not known. The mark of typical things says so.
- A piece that says too little about where it suits turns up in the wrong place. The bench has to show an artist where it would stand.

## What it changes

[requirements.md](../requirements.md): R46 and R47. [design.md](../design.md): "The engine knows kinds, and never things". [contract-gaps.md](../contract-gaps.md): three new lines for part 1c. [plan.md](../plan.md): one line in part 1c.

## How it is tested

- A view gives one plan, whatever was shown before it, and a date is the same by every way to it (gates 1 and 2).
- No id and no number of our own world is in the code (gate 14). So no law can know a single case.
- For the library: the same world is cooked with its pieces in another order, and gives the same houses. A town of another climate and age, which no recipe was written for, gets pieces that suit.
