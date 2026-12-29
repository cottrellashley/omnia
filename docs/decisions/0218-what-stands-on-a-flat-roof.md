# D-0218: A region says what stands on its flat roofs, and the chip paints their rims

- Date: 29 December 2026
- Status: accepted. The look is the owner's, who chose ink and colour on 28 December 2026. No laptop has measured what it takes
- Decided by: the agent that makes New York look real
- Raised by: the owner's words "today's earth should look like building and stuff realistically". The kit could already draw lifts, machines, tanks and rims, and no recipe of New York asked for any

## Decision

**The habits of a region say what is usual on a flat roof.** No map tells of a lift, a machine or a water tank. So `tools/gather/habits.py` says for each sort of wall how high the rim round the roof is, and how likely four things are: the house of a lift or of stairs, machines, and a water tank on legs. In a North American city most offices have a lift's house, and about half of the brick houses over 19 m have a tank. These shares are guesses of what is usual, and nobody has counted them. Each style of a recipe carries them. In an Andean town a flat roof has none of these.

**Some roofs have less.** Where another part of a house stands on a roof, that has its rim alone. So has the roof of a house that was gone by 1890, before lifts and tanks were usual. One that was gone by 1950 has no machines. Such a style bears what it lacks in its name.

**A rim of up to 70 cm has no shape.** The roof lies as high as the top of its rim, and the chip paints the rim on it. Each pixel works out what the eye meets there: the top of the rim, its inner side, or the roof that lies deeper. The rim throws its shade on the roof in the same way. Each piece of a roof is told along which of its sides the rim stands, and how high it is. A higher rim keeps its shape.

**Small things on roofs come out later than houses.** They come out where something 7.5 m large does. That is from 2 km across, and in full at 1 km. They grow up out of the roof, and go over from its colour into their own. Their faces come before all others of a page, so a wider picture leaves them out in one go.

**The chip gets only the sides of them that the one angle sees.** A house keeps the sides that nobody sees, because its shadow needs them. What stands on a roof is small. What light gets past it where its far sides are missing falls behind it, where nobody sees that either. The cook counts the faces of a page in the same way.

**A house of 45 m and more has two rows of machines at most,** with up to three in a row. Such houses are in every picture of their town, so they carry little.

## Why

- **A city with bare roofs looks like a model of cardboard.** Half of what this view shows of a city is roofs.
- **Shapes for the rims would more than double the faces of New York,** because nearly every house has one. Painted, they add none.
- **What stands on the roofs adds a quarter to the faces:** 10.9 for a building instead of 8.8, counted over every tenth of the 125,644 buildings. With all of their sides it was 13.3. A picture 3 km across already takes longer than any other of this city, and there a lift's house would be two or three pixels wide. So no picture wider than 2 km draws one face more than before.

## What it gives up

- The tank on one roof is a guess. The view says so, as for all that no map tells ([question 36](../open-questions.md)).
- Seen from the street, a painted rim has the outline of a wall that is a little higher. Its top is flat, and it never has a gap.
- A thing on a roof stands on the ground of the roof, inside the rim. Up to 70 cm of its foot are hidden, as they would be from the street.
- Roofs that slope have nothing on them yet, and no chimneys.
- The faces of a page take a quarter more room on the chip: about 38 KiB in the mean where [D-0168](0168-room-by-need.md) counted 31. That is worked out from the counts above. A page still holds 8,192 of them at most.
- A house that stands since 1850 has the roof of today in the picture of 1850 too.

## What it changes

`tools/gather/habits.py` and `buildings.py`, and the styles in `content/new-york/ground.json`. `kit/templates/building/` tells the sides of a rim and the order of the faces, and `kit/looks/rims.wgsl` is new. `engine/stages/ground/buildings.ts` leaves the small things out of wide pictures. [look.md](../look.md) and [change 0020](../changes/0020-the-near-ground-drawn.md) say what a roof has.

## How it is tested

- `tests/kit/walls.chip.test.ts` holds the painted rim against [a slow way](../../tests/oracles/rims.ts) that follows one straight line to the eye and one to the lamp. On the way in nothing jumps at a rim, and the plain form and the close one agree.
- `tests/kit/building/` holds that the rim stands along every edge of the plan and nowhere else, that a low one has no faces, that the faces of a page come in their order, and which of them the chip gets.
- `tools/gather/test_gather.py` holds that each level roof has what the habits say, that it has less under another part and before its time, and that no other has anything.
