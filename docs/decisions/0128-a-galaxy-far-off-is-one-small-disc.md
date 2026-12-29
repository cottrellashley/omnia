# D-0128: A galaxy far off is one small disc

- Date: 29 December 2026
- Status: accepted. The numbers are proposals, and the look is the owner's to judge
- Decided by: the agent that builds Deep space
- Raised by: the owner's word that one is to go from the observable universe down into any star or planet (R37). Between our four neighbours and the web, from 3 to 300 million light-years, nothing had a name. With 18 more galaxies and clusters there, most of them were missing from the picture, and those that were not made each other dark

## Decision

**The great galaxies near to us have recipes.** There are 16 of them, and the two clusters of Virgo and Coma. Each stands where it stands in the sky of the Earth, leans as it was measured to lean, and turns the way it was seen to turn. How its young stars and its dust are spread is an example of its kind. A cluster is a thing of its own, with a reach. Its named galaxies lie in it, amid some thousands that a rule lays out.

**A galaxy that looks too small to show a star goes over into one small leaning disc.** That is drawn as the galaxies of the web are. It has all of the light of its galaxy, the mean colour of that, the same lean, and arms that lie where those of the galaxy lie at that date. A ball of old stars becomes a round one without arms.

- The disc ends 2.5 times as far out as half of the light lies within. While that is more than 0.022 of the width of the picture, at its depth, the galaxy is drawn in full. Below 0.006 it is a small disc, and in between it is some of each. All of the light together stays the same.
- Only what has stars round one middle goes over. A web, a belt of rubble and a cloud without stars never do.

**A picture is as bright as looks well for what fills it, and each galaxy holds back its own light.** It was held back by whatever was bright in it. So one galaxy made all others dark, even one as small as a thumb nail, or one that the eye had just passed. Now:

- What looks large has the say. As it looks smaller, the web behind it takes over, by even steps of how many times brighter that makes the picture. Each has half of the say where the thing takes 0.15 of the width. Where there is no web, the lamps take over in the same way.
- A galaxy is drawn with no more of its light than looks well for its size. So it keeps its arms and its colours amid all the others, however bright they are. One that looks smaller than a hundredth of the width may burn out, as a star does. All that belongs to one thing is held back together: its stars, its gas, its small disc.
- From its side a galaxy is brighter, because each line of sight goes through more of it. The dust hides some of that. So its brightness is counted as the root of how much more there is.
- What lies beside the picture has less and less say. 26 degrees beside it and further, it has none.

**A small disc counts as its galaxy did**, with the same lean. So the light of both agrees to within a third while the one goes over into the other. None of its stars shows, so it asks for no light by them.

**What begins or ends while time runs comes and goes with its share of the light**, as everything else in a picture does.

## Why

**A picture has room for eight things in full.** Of twenty galaxies it drew the eight nearest to the eye, and the others were dark. A small disc is one of the 1,024 bodies that a picture has room for.

**Hardly anything is lost.** At the width where the change begins, a galaxy is some thirty pixels across, and shows no star by itself.

**It costs next to nothing.** One in full lays out some ten swarms and clouds, each with its own cells and its own steps along each line of sight. A small disc is one point.

## What it gives up

- A small disc has two arms, however many its galaxy has, and one winding for all. A bar, a ring or a lane of dust does not show in it.
- The arms of a galaxy with weak ones are not to be seen in its small disc.
- Of M100 and the Sombrero nobody tells which way they turn, so that is a guess. Their recipes say so.
- All of them stand where they stand today against our galaxy, at every date. Only the spreading of space moves them.
- How bright two galaxies look beside each other says little about how much light they give. Each is shown as looks well.

## What it changes

- [design.md](../design.md), "The look". [time-and-scale.md](../time-and-scale.md) and [vision.md](../vision.md), what there is to see between the galaxies.
- `content/cosmos/far-galaxies.yaml` is new, and so are `engine/brain/specks.ts` and `engine/stages/space/discs.ts`.
- A plan says of some of its points that they are a `disc`.
- `engine/brain/exposure.ts`: how bright a picture is, as told above. [D-0121](0121-how-deep-space-is-drawn.md), "How bright a picture is", says the same.
- `engine/stages/space/stars.wgsl` and `members.wgsl`: a small disc is wound the other way for whoever sees it from above. So of the galaxies in the web, half now wind one way and half the other.

## How it is tested

For gates 3 and 11.

- `tests/brain/specks.test.ts`: that a galaxy goes over evenly and keeps all of its light, that the brightness of a picture never jumps with it, that the disc leans as its galaxy does and has its arms where the slow oracle has them, and that a picture shows sixty of them.
- `tests/brain/brightness.test.ts`: that a galaxy amid a web is as bright as one with a picture to itself, that it leaves the others their light once it is one of many, that its small disc gives about as much light, and that one beside the picture changes nothing with a jerk.
- `tests/draw/matters.test.ts`: that the glow of a galaxy, taken over from the picture before, goes by how bright the galaxy itself is drawn.
- `tests/gpu/space.chip.test.ts`: that the arms of a small disc and those of the galaxy in full lie on each other in the picture, from above and from below.
- `tests/content/far-galaxies.test.ts`: where each galaxy stands in the sky of the Earth, how far off it is, how bright it looks, how it leans and which way it turns.
