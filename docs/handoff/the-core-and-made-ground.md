# The core of the engine, and ground that is made by rule

State of 29 December 2026, 11:00 UTC. For whoever goes on with this work and has nothing but the repository. It covers the brain (`engine/brain`), the plan (`engine/plan`), the proof of a zoom (`tools/prove`), orbits and marks (`engine/stages/system`), and the newest piece: ground for every place on Earth at every date, which the visitor's own machine makes.

## What works, in `main`

- One tree of things with time in every node, from the universe to an atom. The brain turns a view into a plan, and remembers nothing. [design.md](../design.md) says how, and the notes in [decisions](../decisions/README.md) say why.
- Planets on their orbits, with marks, lines and the glare of a star. Moons and small worlds come and go softly.
- Whatever comes late over the line rises out of the ground or comes in softly ([D-0036](../decisions/0036-a-late-tile-comes-out-softly.md), [D-0039](../decisions/0039-what-comes-late-rises-from-the-ground.md)).
- `npm run prove -- tests/worlds/one` draws every crossing from the mark of a body to its globe, and says what jumps ([D-0034](../decisions/0034-how-a-crossing-is-proved.md)).
- The rules for the ground of a whole globe are a record in the recipes, `content/cosmos/typical.yaml` ([D-0241](../decisions/0241-typical-ground-for-a-whole-globe.md)). `kit/typical.ts` says which kinds of ground lie at a place on a date.

## What is unfinished, and where it lies

All of it goes through one branch, `claude/project-thread-vqwm65`, one pull request after the other.

1. **Made ground is in `main` since 08:47 UTC.** The engine lays the ground that `typical.yaml` describes wherever no recipe tells of any, from 12 km wide down to a few metres. It works in the kit (`kit/templates/typical/`), the brain (`engine/brain/made-ground.ts`, `made-here.ts`), the loader (`engine/load/fetcher/making.ts`), the room (`engine/run/held.ts`) and the cook (`cook/outside/typical.ts`). Its names and its two sorts of pages are in `contract/made.ts`. [D-0253](../decisions/0253-ground-that-is-made-where-it-is-seen.md) says how it works and what it gives up. With it came a mend for every hill: its cover is there in all of the picture ([D-0254](../decisions/0254-the-cover-lies-where-the-shown-ground-is.md)). Right after it came a mend for every picture less than some 10 m wide: at half of all places nothing covered the ground there. [Fields](fields-by-rule.md), [towns](typical-towns.md) and [the ways into matter](into-matter.md) have joined it, and each has its own page.
2. **The jumps on the way down to a wall.** `npm run prove -- content/cosmos <id of a town>` draws every width from 1,400 km down to 50 m and compares each picture with the next. Over the New York of early that morning it found that what fills a place moved by up to 1.34 pixel where the ground rises, between 12.8 km and 3.2 km wide, and gate 4 allows 0.25. [The log](../log/2026-12-29-the-way-down-is-proved.md) has the worst widths. The cause of those is found: a picture shows at most 192 pages of what stands there (`staysAsked` in `engine/brain/standing.ts`), and the size from which a house comes out went down by up to a third from one picture to the next. With the pack of New York that came later on that day it goes down evenly, by 7% at most in the middle of the picture. Nobody has drawn the proof again with that pack. It takes an hour or more.
3. **Change 13** ([its page](../changes/0013-system-and-first-crossings.md)) still lacks bodies that go clear when the eye would fly into them, the third step of what gives way on a slow laptop, a journey for the rig through both crossings, and the owner's test in three steps.

## The next steps, in this order

1. Look at made ground on the public page, on a laptop. Here it was gone through by its plans alone: 2,250 views at 150 random places in 14 ages, from 450 million years ago to today, and 900 views round 24 real cities in seven ages, all between 12 km and 0.7 m wide. No plan failed, and no ground was bare. Drawn and looked at were some twelve ways down, among them the great ice of 20,000 BC, the Sahara, the open sea, the Paris of today, the fields of Iowa and the Nile of 1500 BC, most of them to a few atoms.
2. See how long a visitor waits. Round a large city such as Paris the pages of one view take up to 6 seconds of work here, on one core of a machine that was busy, when the picture is 7 km wide, and 2 seconds more for each half of that width. Several workers share it on a laptop. Nobody has measured it there.
3. Extend the proof from "a town" to "a place and a date", so that every kind of made ground is proved like New York.
4. Made ground beside a described one in one picture. Today a picture that shows any of a described ground has no made one, so New York ends at its rim. `madeGroundsOn` in `engine/brain/made-ground.ts` is the place where that is decided.
5. A soft change between two levels of heights, for described and for made ground alike. Finer heights come in at once today, and on steep ground they move whatever lies there. `engine/brain/land.ts` chooses the level, and `engine/stages/ground/land.wgsl` reads the heights. Covers and trees come in softly already.
6. Pictures between 200 km and 12 km wide. There a place without a map of its own shows only the blurred picture of the globe.
7. Rivers. The globe draws them as lines, and made ground does not know of them, so a river goes away on the way in. What is there (`here.ts`) would have to tell where they run.
8. The colours of the globe and of made ground. On savanna and steppe the globe is brown and the ground green, and in the Sahara the globe is a stronger orange than the ground. They have to agree on the way from 8 km to 4 km wide, where the one goes over into the other.
9. Winter for ground that a recipe describes, such as New York. Made ground has it ([D-0263](../decisions/0263-winter-on-made-ground.md)): the page of what is there tells how low the sun has to stand for snow to lie, `snow()` in `engine/brain/made-ground.ts` gathers those numbers round the middle of the picture, and `snow` of the land in the plan brings them to the shaders. Nobody asks for that page over a described ground, and nobody should: it needs the climate and the maps of known ground, and those would then be loaded on the way into New York. So let the cook read the numbers out of the picture of the globe and write them beside the ground, and let `landSeen` in `engine/brain/land.ts` hand them on. The passes for the cover and for the light need no change. Then draw New York on 1 February, and look at its cars and its trees.
10. High mountains. Their tops are white now, but they have the low and broad hills of an ice sheet, and the ground beside them those of its climate. The picture of the globe says for every second pixel how the land leans (`ground` in `contract/pictures.ts`), so what is there could tell how steep a place is, and a kind of ground could make its hills as high as that.
11. The outlines of clearings, lakes and pools change a little from one level of tiles to the next, between 4 and 1 km wide. The two go over into each other softly, so nothing jumps. `sumOf` in `kit/templates/typical/rough.ts` is the reason: what is too fine for a net is left out, and all the rest is told more strongly for it. A finer level would have to add bends to the edge of the coarser one, each shorter than a pixel of that, as the fields do (`kit/templates/typical/land/bends.ts`).

## How to run and check it

- `npm ci`, then `npm run verify`. A share of it is `npm run verify brain`, and so on. The drawing tests need a Linux machine with four cores and take minutes.
- `npm run cook -- content/cosmos` cooks the real world. It takes about five minutes and three cores.
- `npm run look -- cooked/cosmos <a file with places>` draws any place on any day at any width, with the sun at a good height. With each picture it says what ground the engine made there, whether nothing covers it, and the link that opens the same view in the page. With `--words` it draws nothing, so a hundred views take a minute. `tools/prove/look.ts` says how the file with places is written. It needs no graphics chip.
- `npm run film -- --cooked cooked/cosmos --link '<the words of a link>' --from 20000 --to 40 --each 1 --software` draws a way through the page as a visitor has it.
- Tests of made ground: `tests/kit/made` (hills, patches, coasts and covers against slow and plain answers), `tests/run/made-ground.test.ts` (from the view to the pages), `tests/run/made-under-a-picture.test.ts` (shores and ice as the globe has them), `tests/contract/made.test.ts` (the names).

## What was decided, and what was tried in vain

- **A made page is named by all that it is made from,** and by nothing else. So the same place at the same date has the same page by every way that leads there, and a page can be kept for as long as its name is asked for. What a map shows on a cell of 39 km is put into words first, and those words are in the name.
- **Places are counted along the axes of the plate that carries the land.** So hills travel with their continent.
- **A described ground always comes first.** Where no kind of ground suits a place, no page is made, and the globe shows through.
- **All covers are told anew at every level of tiles.** One level for all widths would be coarse from close by, or far too much to draw from afar.
- **Contour lines run on a net of 64 squares a tile.** Every corner of the net is worked out by itself, so a net twice as fine takes four times as long.
- **The lowest and the highest place of a whole ground say nothing useful about one picture of it.** The cover of hills went coarse by them, and close by there was none at all, because more tiles could lie between those two heights than a picture may ask for. D-0254 has the way that works for the pictures of the cover, and `heightsShown` in `engine/brain/land.ts` tells between which heights the land in a picture lies.
- **A test of pictures has to be seen to fail on the old code.** Otherwise it may be green for some other reason, and nobody notices.
- **The software chip is slow, and a laptop's chip rounds otherwise.** Say "measured" only of what a laptop has measured.
