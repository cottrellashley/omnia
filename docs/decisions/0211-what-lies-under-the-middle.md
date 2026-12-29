# D-0211: What lies under the middle of a picture leads down

- Date: 28 December 2026
- Status: accepted. The widths are proposals, tried in stills, and no laptop has measured any of it
- Decided by: the agent that joins the way from the satellites to a brick
- Raised by: R58, by which every part of the world leads into a material of its own. [D-0114](0114-which-thing-leads-down.md) had to leave out whatever nobody has chosen

## Decision

**On a ground, whatever lies under the middle of the picture leads down.** Somebody who only turns the wheel goes toward a wall, a roof, a street or a lawn, and on into what that is made of. Nothing has to be chosen for it. Where the chosen thing itself says what it is made of, that still leads down, as [D-0114](0114-which-thing-leads-down.md) has it. A town and a ball say nothing about that, because they are something else at every place.

**It is found with one line of sight.** From a width of 20 m on, the brain follows the line from the eye through the middle of the picture. It looks at the heights of the ground, at the faces of the buildings, at trees, cars, boats and people ([D-0137](0137-what-is-there-by-the-many-close-by.md)), and at the pieces of the cover, out of the pages that are held for the picture anyway. What the line comes to first is what counts. The chip draws the same out of the same pages, and is never asked. As the picture is flat by then, the line is the same at every width. So nothing slips on the way in.

**The sample lies right there,** in the plane of the wall or of the roof, and takes the colour and the light of that. It opens, turns and goes on as every other one does ([D-0112](0112-the-way-into-a-specimen.md)). Its reach may be 0.44 m at most, so that it opens within those 20 m.

**A recipe says what things are made of, by what they look like.** The style of a building names the material of its walls and of its roof, and a layer of the cover names its own. The outside of a ground carries that on: for each look of a wall and of a roof, what most of the buildings with it are made of. So no page of a building grows by it. What is made of something else is known by the colour that its style gives it ([D-0226](0226-what-a-colour-tells.md)).

**Some parts are drawn by the kit alone,** on every building that has them: the pane of a window, the low wall round a flat roof, the houses for lifts and plant on it, the water tanks, and the road, the stone and the steel of a bridge ([D-0209](0209-a-bridge-is-told-by-its-deck.md)). A ground says once what each of these is made of, under `parts`. The kit has the list of their names, and the check refuses any other.

**A hand that moves the ground lets go of the sample.** Something else lies under the middle then, and nothing is left of the side to which a visitor had turned the sample before. Once a sample stands alone, a hand turns that and moves nothing.

## Why

- Nearly nobody chooses a thing before going in. The wheel is all that most people use, and it ended at a painted wall.
- To ask the chip what it has drawn takes a picture or two, and nothing on the way of a picture may wait for that. The pages say the same at once, and the same view always gives the same plan.
- A material for each look costs a few hundred bytes for a whole city. One for each building would be a byte in each of a million, for a difference that nobody sees.

## What it gives up

- **Two buildings that look alike are made of the same.** Where walls with one look are made of two things, the look says what most of them are made of. Only a colour that a style gives can tell them apart.
- **A window is not found yet.** Where its pane lies is known only to the shader. So a line that goes through a window finds the wall round it, and opens that. The name `pane` is there for when it is found.
- Where the line runs right along an edge, a hair to one side decides between two surfaces. The brain and the chip may then say two things.
- The pages that are held keep the shapes of what stands on them for this. That is some 40 KB each, and 14 MB when all 384 are full. The heights that are held take 4 MB more. Both are counted, and not measured in a browser.

## What it changes

[design.md](../design.md): "Into matter, and why the zoom never ends". [D-0114](0114-which-thing-leads-down.md): "A ball does not lead down". `contract/ground.ts` (`parts`), `contract/outside.ts` (`built`), `cook/outside`, `cook/looks.ts`, `kit/looks/parts.ts`, `kit/templates/reaches.ts`, `engine/brain/under.ts`, `engine/brain/meets.ts`, `engine/brain/sight-line.ts`, `engine/brain/scene.ts`, `engine/brain/within.ts` and `engine/run/held.ts`.

## How it is tested

- `tests/brain/under.test.ts`: at 100 places on each of three dates, in three small worlds, the brain finds what a slow search finds that goes along the line step by step and tries every face (`tests/oracles/under-middle.ts`).
- `tests/brain/within.test.ts`: from a wall of brick, a wall of granite, a pavement and a pond the way leads down by the wheel alone. It leads nowhere where nobody says what something is made of. A page that is missing is asked for, and a hand lets go of the sample.
- `tests/cook/made-of.test.ts` and `tests/cook/commands.test.ts`: what the looks and the parts of a ground are made of, and a part that the kit does not have.
- `tests/kit/reaches.test.ts`: no shape reaches further than the page says, or the line would miss it.
- They belong to gates 3 and 4.
