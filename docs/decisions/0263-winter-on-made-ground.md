# D-0263: In winter made ground is white where the globe over it is

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that builds change 0013
- Raised by: the owner, who scrolled back to the ice ages and zoomed in on the white sea there (R64). [D-0262](0262-snow-that-stays-lies-on-made-ground.md) brought the snow that no summer melts to made ground. What comes and goes with the season still lay on the globe alone, so a white Russia turned green on the way in, and a frozen sea of the ice age turned into open water

## Decision

**1. The ground asks the rule by which the globe is white, with the numbers of the globe.** For every place the picture of the globe tells one number: how low the lamp has to stand for snow to lie there, or ice on water ([D-0076](0076-the-ground-follows-the-date.md)). The date tells how high the lamp stood some weeks before, and how much old ice lies on the world. The shader of the globe worked out from these how white each spot is. That rule now stands in `kit/shaders/by-date.wgsl`, and whoever draws the ground from close by calls the same function. So both are white on the same days at the same places, and nothing changes on the way in.

**2. No page gets a new name.** The page that says what is there on a cell of 39 km carries the number for every 2.4 km, beside its texts and not in them (`winter` in `contract/made.ts`). The plan tells the 25 numbers round the middle of the picture, and the chip goes over evenly from one to the next. So snow comes and goes while time runs, and no page is made anew for it.

**3. Snow lies on the ground, on roofs and on treetops.** The cover of the ground lays it over every sort of ground, and the pass that lights a picture lays it on whatever stands there and faces the sky. A house and a tree keep three tenths of their own colour. Without that nobody would find a house in a white land. From high up a wood stays dark, as on the globe, and close by each tree is drawn by itself and the ground under it is white.

**4. Water that freezes gets the ground of pack ice** ([D-0228](0228-natural-ground-is-laid-out-of-prints.md)): floes of three sizes, dark cracks, blue ponds and broken blocks along the edges. It is laid over the same pieces that the water has. Until the shader of that ground is built, the water is plain white ice.

**5. White ground leads into ice.** Whoever goes on zooming comes to what lies under the middle of the picture ([D-0211](0211-what-lies-under-the-middle.md)). On a day with snow that is the cover that the rules of the globe have for ice on land, and on frozen water the one for ice on the sea. Both lead into the block of old ice, which has packed snow on top.

**6. Where no summer melts the snow, the winter adds none.** The ground there is one of ice already, and a rock that stands bare in it stays bare.

## Why

- A rule for the ground alone would be right for most places, and at the line of the snow the globe and the ground would tell two stories. The line is where people look.
- The first form told one share of snow for all of a picture and let the pass of the light whiten the ground. Between 6 and 4 km wide, where the ground comes out over the globe, the snow came by half and lay in slanting streaks. A ground that is white in its own cover goes over into the globe like any other ground.
- A page for every few weeks of a year would have been the other way. Each step in time would then make some twenty pages anew.

## What it gives up

- Described ground, such as New York, has no winter yet. Its globe is white in January, and the city is not. Nobody tells the numbers there, because the page that has them is asked for by made ground alone. It needs the climate and the maps of known ground, and nobody should load those on the way into New York. The cook could write the numbers beside the ground.
- Snow has no depth. It takes the colour and the shine of the ground, and leaves its shape and its heights as they are. A fence and a path vanish under it.
- Leaves fall by the light of a day ([D-0248](0248-trees-and-lawns-follow-the-year.md)), and snow comes where the picture of the globe has it. So in a cold land snow can lie on trees that still have their leaves.
- A lake freezes over with the floes of a sea.
- Ponds of melt water lie on the floes in the middle of winter as well.
- There is no sample of snow by itself. The crystals of a flake would be the way to go on from it.

## What it changes

- `contract/ground-by-date.ts` has the rule in plain words of code, `liesBy` and `staysBy`, for whoever is no shader. `contract/made.ts`: `HereMade` may say `winter`.
- `kit/templates/typical/here.ts` and `pictured.ts` read the numbers. `kit/shaders/by-date.wgsl` has the rule for the globe and the ground alike, `kit/shaders/winter.wgsl` finds the number of a spot, and `kit/looks/winter.wgsl` says how snow and ice look from close by.
- `engine/brain/made-ground.ts` gathers the numbers round the middle, and says which cover lies there in winter. `engine/plan/winter.ts` says whether anything in a picture can be white, so that a summer costs nothing. `engine/shared/winter.ts` brings the winter to the chip.
- `engine/stages/ground/cover.wgsl` and `cover.ts` lay snow and pack ice, and `engine/shared/light.wgsl` lays snow on what stands.
- [D-0253](0253-ground-that-is-made-where-it-is-seen.md) and [D-0262](0262-snow-that-stays-lies-on-made-ground.md), under "What it gives up".

## How it is tested

- `tests/draw/winter.test.ts`: what the chip is given is empty on every day on which nothing can be white, and never on another one. The numbers of the shader are those of the contract.
- `tests/kit/made/here.test.ts`: a page says the numbers of its picture, and which covers are like ice.
- `tests/run/made-under-a-picture.test.ts`: the numbers of a picture lie round its middle, and a white plain leads into ice in January and into its own ground in June.
- `tests/draw/made-ground.chip.test.ts` and `tests/draw/wilds.chip.test.ts` draw it: snow lies on the ground and on treetops, ends where the numbers say so, and adds nothing to ice. Open water gets floes.
