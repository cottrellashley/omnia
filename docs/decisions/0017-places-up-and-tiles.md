# D-0017: How places are measured, which way is up, and how a globe is cut

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. One part is assumed until the owner confirms it: question 26 in [open-questions.md](../open-questions.md). [D-0041](0041-the-middle-of-the-picture.md) gives the two widths between which up turns. [D-0044](0044-where-two-rules-of-a-view-meet.md) says whose up it is while something stands in for the chosen thing, which way round it goes, and that what lies at the middle of a ball leans and turns with it. [D-0049](0049-what-lies-on-a-plate-goes-with-it.md) lets a plate carry whatever lies on the ground. [D-0141](0141-days-zeros-and-leans.md) lets a recipe give the day from noon to noon, and a lean count from an orbit
- Decided by: the agent that built change 0003
- Raised by: change 0003. The design gives each centre a frame. It leaves open where the axes of a frame point, what the two angles are counted along, and how a sphere becomes square tiles

## Decision

**Every thing in space has three axes that keep still against the stars.** They are those of its parent, tipped over by the lean that its recipe gives. The third one is up. A direction is a longitude and a latitude. Longitude 0 lies toward the first axis, longitude 90 toward the second, and latitude 90 toward the third.

**The ground is counted along the same axes, turned about up.** A recipe gives the time of one turn, and an instant at which the two lie together. Everything turns eastward. A body that turns the other way has its up on the other side. A thing has one ball at most, and its ground is the outside of that ball.

**A thing lies in its parent at a point, on a circle, or on the ground.** What lies on the ground has no axes of its own. It is placed by a longitude and a latitude, and so is all that is in it: a town on a planet, and a house in the town. Where a plate carries something, its recipe says where it lies when that plate has turned by 0.

**A pair of angles is the side from which the middle is seen.** Both pairs of a view are counted along the axes of the chosen thing, or of the body that it lies on. The top of the picture lies the way that latitude grows. Between the stars and the ground only the longitude changes, by as much as the ground has turned. A click leaves the eye where it is, so the pairs are counted again along the axes of the next thing. Where the pin rides a plate, the eye goes with the place. Where the fixed tilt tips the eye over, the ground pair goes on naming the place in the middle.

**Up turns on the way in.** This is a sixth rule beside the five of [D-0002](0002-the-view.md). Every centre has its own up, and a click must move nothing. So while the chosen thing is only a mark in the picture of what lies round it, up is that of what lies round it. On the way in, up turns to that of the chosen thing. It does so between two stated widths, by the width alone, and it is done before the ground comes in front. Change 0009 builds this, and states the two widths.

**A globe is cut by a cube round it.** Level 0 has six tiles, and each is a quarter of the way round. Every level cuts a tile in four. Equal steps along a face are equal angles. A tile is 256 pixels across.

**A picture is drawn at the coarsest level whose pixels are no larger than its own,** at the size at which colour and light are worked. A map ends at the level whose pixels are no larger than the detail that its recipe states.

## Why

- The ground turns about up alone. So the join between the stars and the ground is one sum on one number, and cannot make the picture jump.
- Tiles cut along longitudes and latitudes crowd together at the poles. On a cube no place is special, and the second tiny world has a town on a pole to prove it. With equal angles the largest tile of a level has 1.4 times the area of the smallest. With equal steps on the flat side of the cube it would have 5.2 times.
- The design gave the count of tiles in a picture as about 30, and up to about 100. The oracle counted them in 68,000 random pictures of 1280 x 720 pixels. Close in, a picture holds 27 on average where its pixels are the size of the tile's, and 87 just before they are twice that size. Where most of a globe is in view it can hold 136, because tiles near the edge are seen aslant.

## What it gives up

- A thing keeps one parent, one place and one lean for the whole of its life. An orbit is a circle that is gone round at one speed. So a moon cannot yet draw away from its planet, and nothing can be captured. A note can lift each of these before version 1 is frozen. A plate turned about one pole at first, and [D-0183](0183-a-plate-has-a-new-pole-at-each-date.md) has lifted that.
- What is in a town cannot be placed in metres from the middle of the town.
- Equal angles cost a tangent for each point. The flat side of a cube would cost none.
- A pin cannot follow a piece of matter yet, and the check says so.
- `docs/limits.md` shares the line over about 30 tiles for each level of a steady zoom. That is what is still in view of a level when the next one comes. As a level first comes, a whole picture of it takes three times as many. So on a steady zoom in, a picture is sharp in its middle before it is sharp at its edges.

## What it changes

`contract/places.ts`, `contract/view.ts` and `contract/tiles.ts`. `docs/design.md`: "Three frames", and "Levels" in "One surface, from orbit to a street". `docs/changes/0009-the-brain.md`: the frames. `docs/open-questions.md`: question 26. `docs/glossary.md`.

## How it is tested

The oracles in `tests/oracles` hold the answers. The brain of change 0009 is tested against them, which is what gates 1, 2 and 6 rest on.

- The pin agrees with a world whose places can be worked out by hand: points, circles, leans, the ground, plates, and a pin that rides one.
- The stars and the ground agree at the zero of a turn, and lie 90 degrees apart a quarter of a turn later. On random dates, an eye that changes from one frame to the other goes on seeing the same.
- The oracle of the tiles agrees with globes that are looked at point by point, and tiles meet with no gap.
