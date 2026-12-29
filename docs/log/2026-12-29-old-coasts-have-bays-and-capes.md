# Old coasts have bays and capes

29 December 2026.

**What changed.** The lands of the old Earth looked cut out of paper. Their maps tell a coast by a corner every hundred kilometres or two, with a straight line between. Now the drawing adds bays and capes between the corners, at every size down to a pixel. They lie on what carries the land, so a coast keeps its shape as it drifts.

A look of the kit says how ragged its coasts are: `frayed` in `kit/looks/looks.ts`, for bare land, mild land and shallow sea. The ground of today comes from pictures and is not touched. Nor is any ice.

![The Earth of 2.4 billion years ago, from afar and close by](../pictures/old-coasts.jpg)

**How it works.** The map of a land tells for each spot how far it lies outside the outline. `past_the_outline` in `engine/stages/surface/balls.wgsl` holds that against `capes_at` in `kit/looks/grains.wgsl`. The capes only ever reach out of an outline, by up to 130 km for bare land and 60 km for land with plants. They never cut into it, because two pieces of land often share an edge, and a bay along that would open a sea in the middle of a continent.

**What was proved.** `tests/kit/grains.chip.test.ts` asks the chip for the capes at three sizes of a pixel: there are bays and capes at each, and none goes past its bounds.

**What is still missing.** The shape of these bays is made up, as the coasts of those ages are not known. Whoever draws ground by rule close to an old coast still goes by the outline itself, so its shore may lie up to 130 km inside this one. No laptop has timed it. Only the pixels within reach of a coast pay for it.
