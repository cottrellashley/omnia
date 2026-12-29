# D-0260: A ball leads down everywhere, at any date

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent building change 0016
- Raised by: the owner's words of 29 December 2026: "I should be able to zoom out, scroll back to some pre-techtonic plate shape and zoom in. I can then zoom into ice/sand/stone/sea/ etc..." and "when I zoom in on that ice thousands of years ago, I do not get a nice AWESOME animation like the plant". Until now only a thing with a material and what lies on a piece of ground led down ([D-0114](0114-which-thing-leads-down.md), [D-0211](0211-what-lies-under-the-middle.md)). Nearly all of the Earth, and every other planet and moon, was a dead end

## Decision

**Where no piece of ground says what lies under the middle of a picture, the maps of the ball do.** The highest layer that covers the place at that date, and that says what it is made of, counts. Where no layer does, the ball itself counts, as its phase at that date has it: `material`, and `state` beside it. So the ice of an ice age leads into ice, an old sea into sea water, land that was green into soil, bare land into rock, and the Moon into its rock.

**The same holds where a piece of ground is bare.** A path or a square of which nobody says what it is made of lies on something, and that is asked in the same way. Something that stands in front and says nothing is still no way down. What is behind it does not lie under the middle.

**It is found in the outlines, and never in a picture.** The pages of outlines ([D-0150](0150-outlines-are-cut-by-dates.md)) told only which plate carries a place. They now hold each layer that says what it is made of as well. Where one key goes over into the next, a page holds both. Of a layer that blends the nearer key counts, and one that grows is taken as far as it has grown. A page is asked for from a width of 20 m on, as everything that lies under the middle is. What a piece of ground is made of stands on its own pages, so it has none of these.

**A layer may be there only to say what the ground is made of.** It is written with `shown: never`. It lies under all the others of its map, has no tiles, and is never drawn. A map whose look is a picture from above needs that, because the picture says nothing about what its colours are.

**Today's Earth has such a map,** `content/cosmos/ground-of-today.json`: land is earth, the great deserts are sand, the two great ices and the shelves round them are frozen water, and the large lakes are water. All else is the ball, and that is sea water. The outlines are those of Natural Earth in its coarsest form, so a coast may lie 50 km off.

**The ice ages have three more,** in `content/cosmos/ground-of-the-ice-ages.json`, from 2.6 million to 10,000 years BC. A picture from above tells those ages ([D-0078](0078-the-real-earth-goes-through-the-ice-ages.md)). The maps are the older outlines of the ice on land, of the land that the sea gave up, and of the sea that froze in the coldest winters.

## Why

- A visitor goes in at any place and any date. A way down that is there only in one town looks broken everywhere else.
- The layers of the old Earth said what they are made of from the beginning ([D-0059](0059-a-state-beside-every-material.md)), and the cook counted them as a way down. The engine was the one that did not follow.
- The outlines are exact at every date, small, and in the memory of the page. A tile is a picture for the chip, and nobody asks the chip.
- A ground that is told, or one that a rule lays, still says more: this counts only where neither does.

## What it gives up

- **Today's coasts are rough.** Somebody who zooms in on a beach may come into the sea, or the other way round. A ground of its own, told or laid by rule, mends that place by place.
- **The ice ages are coarser than their picture.** At a thousand places and four dates, 92 of 100 lead into what the picture shows there. Of the ice on land it is four of five, because the outlines have no ice in the mountains of Siberia and Tibet. Half of the land that the sea gave up still leads into the sea, as only the great shelves are drawn. The record of the known ground ([D-0246](0246-known-ground-comes-before-the-climate.md)) knows better for each half degree. Whoever lays typical ground by it mends this, because a ground comes before a map.
- **What a layer is made of is the same all over it.** The old lands are soil or bare rock everywhere, also where there was sand.
- There are more pages of outlines, because more layers stand on them. The 32 maps of our Earth have 82, and the largest takes 52 KiB of the 128 that it may.
- A ball still says nothing in a picture that has depth. It is flat from a width of 0.1 radii on, and no sample opens before that.

## What it changes

[design.md](../design.md): "Into matter, and why the zoom never ends". [D-0114](0114-which-thing-leads-down.md): "A ball does not lead down by itself". [D-0150](0150-outlines-are-cut-by-dates.md): what a page holds. [D-0213](0213-nothing-on-a-ground-is-a-dead-end.md): what leads nowhere yet. `contract/parts.ts` and `contract/outlines.ts`. `cook/block.ts`, `cook/outside` and `cook/cover/matter.ts`. `engine/brain/made-of.ts` is new. `engine/brain/under.ts`, `engine/brain/plate.ts`, `engine/brain/scene.ts`, `engine/plan/known.ts`, `engine/plan/plan.ts`, `engine/run/held.ts` and `engine/run/wire.ts`. `content/cosmos`.

## How it is tested

- `tests/brain/made-of.test.ts`: at 1,500 places and dates on each globe of the tiny worlds, and in the middle of each of their outlines, the brain finds what an oracle finds in the recipes (`tests/oracles/made-of.ts`). It does so also with the highest or the lowest layer never shown. While a page is missing it says nothing, and names that page.
- `tests/brain/under.test.ts` and `tests/brain/within.test.ts`: on bare ground, and far from any ground, the way leads into what the ball is made of. Into tin, of which nobody has made a sample, it leads nowhere.
- `tests/cook/outlines.test.ts`: which layers stand on a page and in which order, that nothing is drawn of one that is never shown, and that a page holds both keys at every date of a change.
- `tests/content/made-of.test.ts`: places on the real Earth that anybody can look up, from the first ice to today, and on three other bodies. The maps of the ice ages are held against the picture at a thousand places on four dates.
- They belong to gates 3 and 4.
