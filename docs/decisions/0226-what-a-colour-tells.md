# D-0226: What is made of something else is known by its colour

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent that builds change 0020
- Raised by: the Statue of Liberty. Her walls have the look that most plain walls of New York have, and those are of concrete. So whoever went on into her came to concrete, and not to copper

## Decision

**A style that gives a colour leads into its own material.** The outside of a ground says for each look what most of the buildings with it are made of ([D-0211](0211-what-lies-under-the-middle.md)). Beside that it now lists what is made of something else: the look, the colour that the style gives, the material and its state. The brain asks that list first, and then the look. The colour is compared as the page holds it, in 16 bits.

**A style without a colour tells nothing of this,** and neither does a colour that a single building gives itself. The list would be as long as the town then. So a landmark has its colours in its styles:

```yaml
- { name: copper, walls: plain, material: copper, colour: "#86b09b", roof: { shape: cut, look: plain, material: copper, colour: "#86b09b" } }
```

**A style may say how many buildings have it.** `many` is for a recipe that tells of fewer buildings than there are. Only the light recipe of a pack does so, and the cook writes it there ([D-0157](0157-a-whole-city-comes-in-a-pack.md)). That recipe holds the highest building of a town and no other. Without the numbers, that one building decided what a look is made of: the needle of One World Trade Center made every plain wall of the city lead to steel.

**Where nobody says it of most, the look says nothing.** Before, the few that said it spoke for all.

## Why

- No page grows, and no page changes. A material for each building would be a byte in each of a million ([D-0211](0211-what-lies-under-the-middle.md)). The list for New York has 55 lines, and comes with the outside of the ground.
- The colour is on the page already, and it is what the eye goes by as well.

## What it gives up

- **Another building with the same look and the same colour counts as one of these.** A house of plain concrete in the very green of the Statue would lead to copper. A colour has 65,536 steps, so that is rare.
- Two styles with one look and one colour can only lead to one material. The style that is told first decides.
- A wall that a map gives a colour of its own leads to what most like it are made of, as before.

## What it changes

`contract/outside.ts` has `byColour`, and `contract/buildings.ts` has `many`. `cook/outside` writes the list, and `cook/pack` the numbers. `engine/plan/shapes.ts` and `engine/stages/ground/shapes.ts` hand on the colour as the page holds it, and `engine/brain/under.ts` asks for it. The recipes of the Statue and of the landmarks have their colours in their styles, and two small pieces of Brooklyn Borough Hall have a slightly darker wall, so that iron and marble differ. The keys of packs stay as they are.

[D-0211](0211-what-lies-under-the-middle.md), [D-0157](0157-a-whole-city-comes-in-a-pack.md), [D-0225](0225-a-landmark-is-built-of-solids.md), [design.md](../design.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) say so.

## How it is tested

- `tests/cook/made-of.test.ts`: what the list holds and what it leaves out, the numbers of a style, and a look of which nobody says it.
- `tests/cook/packs.test.ts`: the light recipe of a pack says the same of every look and every colour as the whole recipe.
- `tests/brain/under.test.ts`: in the second tiny world the roof of a tower is known by its colour alone, and the brain finds what the slow search finds.
- `tests/content/landmarks.test.ts`: each wall and each roof that was built by hand in New York leads into its own material.
- They belong to gates 3 and 4.
