# D-0261: What ice, the sea, rock and brick lead through

- Date: 29 December 2026
- Status: accepted. Whether each step is as good as the leaf is judged by eye, and the owner may change any of it
- Decided by: the agent building change 0016
- Raised by: the owner's words of 29 December 2026: "The animation for zooming into leaves is SO AWESOME. What we need is to focus on building this accross many combinations as possible", and "new ones for different asstes i.e. ice/sand/stone/sea". Every place on a ball leads down since [D-0260](0260-a-ball-leads-down-everywhere.md). But ice had three steps, the sea led into a pond, bare rock into the granite of a house, and a brick was grey crumbs below a millimetre

## Decision

**Four materials have ways of their own.** Each step shows one thing that has a name, and the next one lies in it, small and whole, before it opens.

| Material | Its steps |
|---|---|
| Frozen water | Old ice, the air of its time, one bubble, the ash of a volcano, the water that never freezes, how ice grows, the edge of one step, molecule by molecule. It goes on into the molecule of the pond |
| Sea water | A block of the sea, a copepod, one drop, a diatom, its wall of glass, a flower of holes in it, a virus, the salt among the molecules. It goes on into the molecule of the pond |
| Rock | A block, a hollow full of crystals, a garnet, a zircon, the track of an atom that burst, its scar, uranium in its cage, the atom of uranium, and its nucleus. It goes on into the proton that all matter shares |
| Brick | A block, a grain of sand, a bubble in the glass of the fire, needles in it, the crystal that makes a brick red, its rim, its atoms, one oxygen. It goes on into the nucleus that all matter shares |

**The sea has a material of its own,** `sea-water`, with the one state `liquid`. What it is made of, what lives in it and what colour it has differ from a pond. Lakes, ponds and what falls as rain stay `water`. A frozen sea is `water` in the state `frozen`, as all ice is.

**The rock of a planet is a gneiss.** The oldest land of the Earth is made of that, and the crystals in it are the oldest things on the Earth that anybody has held. So its way leads to the clock in them that tells how old they are. The Moon and Mars lead through the same way for now, though neither has gneiss.

**Old land that was green is soil,** and what was bare is rock. The maps of the old Earth called all of it rock.

**A block of water comes out of the sea whole.** What is clear used to wait until the sea behind it was gone, so between 1 m and 40 cm a visitor saw animals in a dark hole. Now the sea lies calm from 1.9 m on, a square of it lights up, and as the sea sinks, one sees into the block. It is as clear as it will be from then on. The fine look that a surface takes on keeps its own colours now, where white foam on a dark sea used to turn red.

**The open sea stays light as one comes close.** Seen from above, deep water is nearly black. That is how a satellite sees it, and a camera a few metres over it does not: each small wave shows it some of the sky. So the sea gets that light once a pixel is as small as a wave, on a ball and on a ground alike, and the block that rises from it is as light as the water round it. A solid takes on the colour of the surface as well. What one sees into only gets as light as it, because the things in it have colours of their own.

**The ground keeps its light where the Sun stands low.** A drawn ground is as light at every hour of the day, and one that a camera sees is not. So where the Sun stood nine degrees up, ice went grey between 2 m and 20 cm, and white again in the light of the sample. An eye gets used to a low lamp instead. So as the picture goes over to what a camera sees, it lets in more light, until the ground is as light as under a lamp 44 degrees up. Under seven degrees it lets in no more than at seven, and the night stays dark. In front of a block that rises, this change begins where the block begins to show. It used to be half done by then, and the light jumped a little.

**What is rare is brought together.** In one block of the sea swim krill and a jelly, though a visitor would seldom find both. How large each thing is follows its sources. How many there are and where they lie is arranged by eye, and each step says so in its recipe.

**The numbers that tell a pipeline which looks it knows are as many as the list needs.** The kit has 78 looks for matter now, and two numbers have room for 64.

## Why

- The leaf is what the owner calls awesome, so it is the measure. It shows one thing at a time, crisp, cut open or clear, with a colour of its own, and one sees where the way goes on.
- A visitor lands on the sea, on ice or on bare land far more often than in a town. All of the Earth before there were people is one of the three.
- A pipeline is built with the looks of one sample alone ([D-0119](0119-a-sample-is-drawn-with-no-more-than-it-has.md)). So more looks in the kit cost the others nothing but the reading of the code.

## What it gives up

- **Rock is the same everywhere.** Basalt, the dust of the Moon and the sand of Mars want ways of their own.
- **Molten rock, gas and plasma lead nowhere yet.**
- **The step from the track to its scar is a wide one,** 148 times. Nature has little between them.
- All code of the looks is read whenever a pipeline is built. It has grown from 244 to 428 KB of text. A sample could be given only the files that it needs.
- The looks for ice, for sea water and for the glass of the diatom follow the light through many small things. They are the dearest of the kit, and no laptop has timed them.

## What it changes

`content/matter`: `ice.yaml`, `ice-deep.yaml`, `sea-water.yaml`, `sea-deep.yaml`, `rock.yaml`, `rock-deep.yaml`, `brick.yaml`, `brick-within.yaml` and `materials.yaml`. `kit/looks/matter`: `ice.wgsl`, `crystal-face.wgsl`, `sea.wgsl`, `shell.wgsl`, `gneiss.wgsl`, `zircon.wgsl`, `kiln.wgsl` and `matter.ts`. The light of the ground on the way in is in `engine/brain/matter.ts`, and the eye of the shaders holds how much of it is let in. In `content/cosmos` the Earth's ball, its old seas and its old lands say what they are made of anew. [Change 0016](../changes/0016-into-matter.md): the tables of the ways.

## How it is tested

- `tests/cook/content-of-matter.test.ts`: every page of the four ways fits into its room, and no width down to the end of the ruler is left without a picture or a labelled diagram.
- `tests/content/made-of.test.ts`: the sea is sea water today and in the far past, old green land is soil, and old bare land is rock.
- `tests/kit/looks/matter.test.ts`: each look has a bit of its own among all numbers, and no two files give one name to two things.
- `tests/brain/matter.test.ts`: under a lamp from 7 to 44 degrees level ground gets the same light, it never falls as the lamp rises, and it changes by small steps alone. `tests/draw/matter.chip.test.ts` holds a drawn ground under a lamp of 25 degrees against the same under 50.
- Each whole way was drawn at 47 widths, from 3 metres to a fifth of a millionth of a millimetre, and looked at beside the leaf.
- They belong to gates 1 and 3.
