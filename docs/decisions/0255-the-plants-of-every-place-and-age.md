# D-0255: The plants of every place and age

- Date: 29 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018
- Raised by: the owner, who wants to go back to any age, stop anywhere, find the plants of that place there, and zoom into them as into the trees of New York (R64). The kit had two trees, both of towns. A swamp of the coal age would have been full of oaks

## Decision

**How a plant grows and what it looks like are two lists** (`kit/looks/plants.ts`). A growth says where the leaves and the stalks of a crown lie. A look says how wide and how high the crown stands on its stem, which colours it has, and what its parts are called. There are 16 growths and 21 looks. So a ginkgo and a rain forest tree share one growth, and a new tree is often a few lines.

| The leaves lie | In |
|---|---|
| In rough balls, as in the trees of towns | Broad trees, bushes, umbrella trees, ginkgos, trees with straps or with tongues for leaves |
| In pairs along stalks | Firs, palms, tree ferns, ferns, cycads, and the first trees of the kind of today |
| All round a stalk | Scale trees, giant horsetails, araucarias |
| One behind the other, as one blade of grass | Tussocks |
| On a cushion, on ribs, or at the ends of forked stalks | Moss, cacti, and the first plants with a stalk |

**The rule is written twice, as for the trees of towns** ([D-0137](0137-what-is-there-by-the-many-close-by.md)): once for the chip, which paints and draws, and once for the brain, which has to know what lies in the middle of a picture. Where leaves lie along stalks every one of them is drawn, up to 8,192 in a crown. They come out from 170 pixels of a crown's width on, and at 255 pixels all of them are there.

**The year goes over them as over the trees of towns** ([D-0248](0248-trees-and-lawns-follow-the-year.md)). Broad trees, ginkgos and the trees with leaves like tongues shed their leaves, and grass turns to straw. All others stay green.

**Grass is as light as the ground that it stands on.** Its blades are thin and let the light through, and each is lit by the others. So a blade counts as looking mostly up, wherever it leans, and a tuft throws its shadow with its back. From afar its picture shows where blades cover a quarter of a pixel, and not half of one as with leaves, or a tuft would shrink to an egg. No line of ink runs round it.

**A crown may be higher than it is wide.** Each growth has a height of its own, and its picture is stretched by that. So a giant horsetail fills its picture as well as a round tree does.

**The crowns of the trees of towns are painted first, and all others once one of them comes near.** There are 40 pictures of crowns, and the first 12 are those of broad trees and firs. They take 11 MB on the chip with their leaves and their wood, and all 40 take 36 MB. A page says how many it needs. If that is more than there are, the chip paints all of them, one crown after the other, while pictures go on. Then the first ones are given back. Until then that plant is left out, and the picture says that it is not whole.

**What grows lower than 2 m lies on the pages in squares of 32 m**, and not of 128 m, and its places are told in steps of 16 mm. So only the pages near the middle of the picture hold ferns, moss and grass.

**A crowd can be one of 64 sorts.** There were 32. With the plants 51 are taken.

**A typical thing may say in which parts of the globe there are any.** The climate of the Sahara would suit a cactus, and none grows there. The parts are told in degrees, as the globe lies when none of its plates has turned. So the land carries them along ([D-0241](0241-typical-ground-for-a-whole-globe.md) has the rest of the rule). Whoever asks for what stands at a place says where that ground lies when its plate is turned back. Without that, what grows only in some parts is not there.

**The Earth has 33 plants by age and climate** (`content/cosmos/typical.yaml`), from the first stalks 430 million years ago to the trees of today. 27 sources say when each lived and how high it grew. How often one is met beside another is an example.

**A needle, a frond, a blade of grass and moss are parts of their own,** so that each can get a way in of its own. Where a ground says nothing of them by name, they count as leaves. So a fir of a town that was described before still leads into a leaf.

**The programs that wrote our materials are in the repository,** in `tools/matter`: those of the leaf, cloth, skin, hair, leather, rubber and glass fibre ([D-0138](0138-the-way-into-what-grows.md)). [Their page](../../tools/matter/shared/README.md) says how to run them. Whoever makes the way into a needle or into bark begins there.

## Why

**Two lists and no models.** A model of each plant would be a file to load for each. A growth is some 20 numbers, and the chip works the rest out. New York loads nothing for plants that it does not have.

**Parts of a globe, and no list of plates.** Everybody can read a longitude on a map of today. The names of plates belong to one map, and the maps of the last ten thousand years have none.

**It fits together, and that is the proof of it.** 280 million years ago the plates bring India, South Africa, Brazil, Queensland and Antarctica close to each other in the far south. The climate there suits the trees with leaves like tongues, and they stand on all five and nowhere else. Fossils of them in just these lands were among the first signs that the continents have moved.

## What it gives up

- The plants are kinds, and not species. One look stands for all scale trees.
- A cactus has the shape of a saguaro everywhere.
- The first visit to a wood of another age shows its ground for a moment before its trees come. On a chip that is a short wait for 40 small pictures, and no laptop has timed it.
- A needle, a frond, a blade of grass and moss lead into the cells of a broad leaf for now.
- Nothing flowers or bears fruit.

## What it changes

`kit/looks/plants.ts` has the two lists. `kit/shaders/plants.ts` writes them down for the chip, and `sprays.wgsl`, `outlines.wgsl`, `leaves.wgsl` and `crowns.wgsl` read them. `kit/templates/crowd` has the same rule in `sprays.ts`, `leaves.ts` and `outlines.ts`. `engine/stages/ground/crowns.ts` paints the crowns in two goes. `contract/typical.ts` and `kit/typical.ts` have the parts of a globe. `engine/brain/under.ts` says what counts as a leaf. `tools/matter` is a new folder, with a row in "The repository" of [plan.md](../plan.md). "What a picture of the ground holds by the many" in [limits.md](../limits.md) and "What is there by the many" in [design.md](../design.md) say it too.

## How it is tested

- `tests/kit/met.chip.test.ts` asks the chip and the brain for the same leaves, stalks and outlines of every growth.
- `tests/kit/crowd/plants.test.ts` holds that each crown fills its picture and stays inside of it.
- `tests/draw/crowns.chip.test.ts` reads the lists of leaves back from the chip, and holds that the first crowns give their room back.
- `tests/draw/plants.chip.test.ts` draws a town, then a plant of another age, and then the town again, which looks as before. It also looks at the leaves of a palm from 13 cm, where no vein may flicker from pixel to pixel.
- `tests/cook/low-plants.test.ts` holds how low plants lie on the pages.
- `tests/brain/under.test.ts` goes in on a fir, once where the ground says what a needle is made of, and once where it does not.
- `tests/content/typical-ground.test.ts` holds the plants of the Earth against their ages. Every kind of ground gets what it asks for, cacti stand in the Americas alone, and the trees with leaves like tongues on the lands of the south alone.
