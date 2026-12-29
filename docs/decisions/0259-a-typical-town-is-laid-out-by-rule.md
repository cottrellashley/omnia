# D-0259: A typical town is laid out by rule, at any place and date

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that builds change 0019
- Raised by: the owner, who wants to stop at any place on any date and zoom in as in New York (R64), out of few pieces with many combinations (R61). [D-0247](0247-towns-by-place-and-reach.md) says where 8,357 towns lay and how far each reached. Nothing said what stood in them

## Decision

**1. A globe may have one record of its typical towns.** A recipe that begins with `typical towns` gives styles of building, sorts of houses, and plans of streets (`contract/towns.ts`). It lies on the page of the rules, beside the typical ground. It names the kind of ground that lies under a town, and may name others for the towns of some climates. So no grass grows in Timbuktu.

**2. A house and a plan say where they suit.** Each names the years, the regions, the climates and the sizes of town that it belongs to. It says nothing of the other. A plan gives the width of its plots, and a plot takes a house that fits.

**3. One plain function gives the town.** From a place, a region, a climate, a list of years with a reach, and a number by chance come the streets, the plots and the houses on any date (`kit/templates/typical/town`). A village is a town with a small reach.

**4. A town grows as real ones do.** It is made of quarters. Each has a plan of the time in which the town came there, so an old middle winds and the newer edge is straight. A plot is built on once the town reaches it. From then on one house follows another, each for as long as its sort lasts.

**5. A plan may say how its streets lie to the compass.** Cities in China and Japan and on the Indus lay by it, and so do most grids of North America. The great cities of central America lay some 12 degrees to the east of it. Each town strays from that by up to 4 degrees. Every other town lies any way, by chance.

**6. The visitor's own machine makes the pages.** The name of a page carries all that is known of the towns that reach it, for 25 years at a time ([D-0253](0253-ground-that-is-made-where-it-is-seen.md)). Under tiles of 305 m each house stands by itself.

**7. From further up solids stand for the houses, in three steps.** Under tiles of 610 m a solid stands for some houses in a row, on about 700 m² of plots. Under tiles of 1.2 km it stands for four times as many, and under tiles of 2.4 km for four times as many again. It is about as deep as it is long. All of them together have as much roof as the houses, and each has the colours of one of them. So Rome shows its first blocks where the picture is 10 km wide, and a solid is never longer than some 25 pixels when it makes way. Each step stays until the next one is out, also where the next one is late ([D-0156](0156-a-cluster-stands-for-its-houses.md)). A picture looks for houses in at most 96 tiles of a level, which is half of all the pages that it may have. Where a window is so wide that it would take more, nobody asks for that step, and the one before it stays.

**8. All of it is typical.** Its evidence says so, and so do its lines in the picture. The recipe comes from general knowledge of the history of building. No source was looked up for a single line of it.

**9. The Earth has 177 sorts of houses in 85 styles, and 59 plans.** They cover the 22 regions of the United Nations from 9500 BC to today.

**10. A house has the wall of its own age and place.** The kit drew the walls of New York, and those have shops, iron stairs and boxes that cool the air. So it has three more sorts (`kit/looks/walls.ts`). One is a frame of dark timber with plaster between its beams. One is a plain wall with a window in every bay and a door of wood. The third stands over shops, and has neither iron nor boxes. Iron stairs are left to the brick houses of North America, and boards to houses of wood.

**11. What people build in a village does not stand in the middle of a town.** A house of straw, leaves or felt says that it belongs to villages, or to the edge of a town, from the year on in which that part of the world builds other houses in its towns. A plan for a village says so as well. Without that, Johannesburg was laid out as a ring round the cattle, and Cairo had huts of straw in its middle in 1960.

**12. The plan of a quarter is taken 1,000 days after the town came there.** A town of the table begins on the first day of a year. A plan of that year begins in the middle of it, because that is the day that a year alone stands for. So a town of the year 1000 can have a plan that began in 1000.

**13. A page that is full leaves out the houses that stand there the shortest.** A page holds 512 things, and the middle of a dense town has up to 1,300 houses on one tile in 25 years. Many of them follow each other on one plot. So those come first that stand there for the longest of these years, and then it goes by chance. A house that shares a wall with its neighbour shows that wall, without windows, unless the neighbour hides it, is on the same page, and stands for as long.

**14. A sloping roof goes round the yard of a house.** The kit drew one large tent over the whole house and cut a hole into it for the yard, so a house in Beijing had a ridge that hung over its yard. Now each wing has a ridge of its own, with one slope down to the street and one down to the yard. The pitch of the roof goes by the narrowest wing. A solid says so (`goesRound`), and that takes no more bytes. A building that a recipe gives by itself never says it and stays as it was, and so does the pack of New York.

**15. The ground of a town is trodden earth, short grass, sand, paving or fine gravel.** The covers `grass` and `gravel` belong to wild land. They show high tufts and blocks of rock, and both lay in the yards and streets of every town before.

**16. A street that nobody paved is trodden earth.** One rule lays it on the streets of every town in every age, and is met a thousand times less often than any other. So it is there wherever no other rule suits, and hardly a paved town is without its paving. The yards of dense towns from Egypt to Japan are bare ground as well until 1950. A street without a rule shows the ground of the town, and from afar that has to be short grass, so the streets of Delhi in 1660 were lawns.

## Why

- Nobody knows the houses of most towns that ever stood. A picture without any would say that nothing was there.
- A list of towns with their houses would be endless. Rules that suit a time and a place give thousands of towns from one page of 16 KB.
- A house that suits by its climate and its region also suits a town that no recipe was written for.

## What it gives up

- No single house, street or square is true. Rome has no forum and Paris no river island by these rules.
- A town is about round. Its shape follows neither a river nor a wall.
- Where the net of streets leans, houses take up to a quarter of a street's width from each side.
- The houses of one plot are alike in width, because the plot keeps its lines for as long as the town is there.
- The roof goes round only where the yard has as many corners as the house. Elsewhere it is one roof with a hole, as before.
- Streets and yards change in steps of 25 years, because the name of a page holds for so long. Each house still comes and goes on a day of its own.
- In a few dense towns some plots are empty that have a house by the rules. In 134 towns of the year 2000, looked at in their middle, 94 of 100 houses of a day are there. In the towns of 1300 it is nearly all of them.
- The numbers are examples. Nobody measured how wide the plots of a style were.

## What it changes

[Design](../design.md), "The middle of the zoom". [Requirements](../requirements.md), R64. [Contract gaps](../contract-gaps.md). The [glossary](../glossary.md). `contract/towns.ts`, `contract/suits.ts`, `contract/made.ts`, `kit/templates/typical`, `cook/outside/typical.ts`, `engine/brain/made-ground.ts`, `engine/brain/rising.ts`, `kit/looks/walls.ts`, `kit/looks/walls.wgsl` and `content/cosmos/typical-towns.yaml`.

## How it is tested

`tests/kit/walls.chip.test.ts` asks the chip what a front has between two windows. One sort of wall alone has iron stairs, and a house of another age has one door and no shop. `tests/content/typical-towns.test.ts` lays out seven towns, from Uruk in 2500 BC to Beijing in 1750. No two houses stand in one another, every street stays at least half free, all houses lie within the reach of the town, and no two towns are alike. The blocks of Beijing lie by the compass, and those of Tenochtitlan 12 degrees from it. The tiles share them out, each once. A plot has one house at a time. At each of the three steps a town has as much roof as its houses, within 15 in 100. `tests/brain/stand-ins.test.ts` holds that a step waits for the next one, and that no width leaves a gap between two of them, on a desk, on a phone and in a very wide window. In eight towns of all ages no wall is missing that somebody could see. `tests/kit/building` holds that a roof round a yard covers each wing once, that no ridge hangs over a yard, and that a building of a recipe has no such roof. The page of a full tile in Singapore keeps the houses that stand there the longest, and at least 85 in 100 of those of a day. Each of the 22 regions has houses and plans in every age, and something on its streets that is no grass. All 8,357 towns of the table are gone through as well: fewer than one in a thousand has the streets of something else, and since 1950 nobody builds with straw in the middle of one. It belongs to gate 3.
