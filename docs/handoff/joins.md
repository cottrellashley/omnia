# How the scales and the moments join

Written on 29 December 2026, for an agent that has nothing but this repository.

## The task

Omnia is one zoom at any date. At some widths and on some dates one way of drawing gives way to the next. **One agent always looks at those places, in motion and in theme** (R63), and does four things:

1. It films the way through a join and looks at the pictures.
2. It keeps one line for each join in [handovers.md](../handovers.md): it holds, or what is wrong and who has it.
3. It finds the cause of a fault. It mends a small one itself, and hands a large one over with a picture and the cause.
4. It looks again after each mend, and after each change that touches what is drawn there.

The join at the satellite view matters most, because there the two halves of the engine meet. New York is in the middle there, and the picture is 637 km wide.

## How to look

`npm run film` draws the way between two widths on the real page, and names each picture that stands out from its neighbours. [handovers.md](../handovers.md#how-it-is-read) has its options.

| To look at | Run |
|---|---|
| The satellite join | `npm run film -- --from 2.2e7 --to 1e4` |
| The rise of the city | `npm run film -- --from 12700 --to 1000` |
| The same by night, in another theme | Add `--date "2026-06-21 04:00" --link "style=nocturne"` |
| Time that runs over the whole Earth | `npm run film -- --from 2.2e7 --runs 20 --date=-655000000` |
| The public page in place of your copy | Add `--at` and the address of the page |
| A way into matter, without cooking a world | `npm run way -- brick --faces=0,-1,0 --from 0.3 --each 6` |
| A few widths of any place on the Earth, for made ground | `npm run look`, with a list of places ([the top of its file](../../tools/prove/look.ts) says how). A film takes over 10 s a picture there |

- On a machine without a graphics chip add `--software` and `--each 2`. Each picture takes some seconds there, and close to New York up to a minute. `--size 480x360` makes that shorter, because there it is the pixels that take the time. Films that run side by side slow each other down.
- **Look at the sheets, and not at the numbers alone.** The number says where to look. A picture that is black, empty or wrong from end to end has no step in it.
- A step is large only beside its neighbours. Ten steps of 9 one after the other look smooth. One step of 12 among steps of 2 is seen as a jump.
- While time runs, look for flashes too: gate 18 in [gates.md](../gates.md) allows no spot more than three flashes a second.
- The address of the page always holds the link of the view that stands. A date in it is a day, counted from 1 January 2000, and the nanoseconds since that day began. So look for a fault by hand on the page, and copy its link.

## Where each join is set

The widths are data. Change them in [limits.md](../limits.md), run `npm run tables`, and film the place again.

| Join | Its name in the limits | The code |
|---|---|---|
| The middle of the picture goes over from one thing to the next | `wayIn` | `slidTo` in `engine/brain/widths.ts` |
| The stars give way to the ground of a body | `groundJoin` | `engine/brain/widths.ts` |
| Natural light to a theme, and straight above to the fixed tilt | `flattens` for the first. The tilt begins where that ends | `engine/plan/eye.ts`, `engine/brain/lean.ts` |
| The town rises out of the picture from above | `groundRises` | `engine/brain/rising.ts`, `engine/stages/ground` |
| Its floor takes the place of the picture from above | `coverShows` | `kit/shaders/cover.wgsl` |
| Houses come out of their blocks | | `engine/brain/lives.ts`, [D-0191](../decisions/0191-houses-come-out-from-the-middle.md) |
| A theme goes back to natural light at a wall | | `engine/plan/eye.ts`, [D-0193](../decisions/0193-a-theme-ends-slowly-before-a-wall.md) |
| One sample of matter to the next | `sample` | `engine/brain/matter.ts` |
| Time gets another pace | `changeOfPace` | `engine/brain/racing.ts`, [D-0232](../decisions/0232-another-pace-comes-in-by-and-by.md) |
| Time close by runs slower | | `close` in a flow of time, [D-0231](../decisions/0231-the-closer-the-slower.md) |
| One theme for another | `changeOfTheme` | `engine/shared/theme.ts`, [D-0233](../decisions/0233-one-theme-goes-over-into-another.md) |

## What usually is the cause

Nearly every fault so far was one of these.

| What is seen | The cause | The mend |
|---|---|---|
| Everything of one sort comes in one picture | Each of them asks only how wide the picture is, and all get the same answer | Let them come out from the middle of the picture, or each a little apart ([D-0191](../decisions/0191-houses-come-out-from-the-middle.md)) |
| The picture swings aside | Its middle goes over to the next thing by doublings | Let it go by the width itself ([D-0223](../decisions/0223-the-middle-glides-over.md)) |
| Black from some width on | Something asks for the ball under the eye, and what is chosen has none | Ask the thing that carries it |
| Two looks of one thing differ in light or colour | Each side of the join has a rule of its own | One rule in `kit/shaders` that both sides call |
| Something great happens in one picture while time runs | Time runs millions of years a second there | Give the flow of that thing in `content/` a slower pace around the event |
| The light flips when time starts, stops or changes its pace | At rest the hour lights the picture, and at speed an afternoon does | Let the light swing over, by the short way round |
| Something close by vanishes in one picture on the way into matter | The eye goes in through its front. What is nearer than the picture is wide is not drawn | A little `clear`, such as 0.1, lets one thing thin out. `in the way: is cut` opens a hollow one, and `makes way` lets many small ones shrink |
| One picture is white or black, and those on both sides of it are alike | Two things that belong together end at two widths, and what comes between was never looked at | Let the one that ends later decide, and draw some 40 pictures to a halving there |
| Clouds or stars lie elsewhere from one picture to the next | Their places are drawn by lot anew when their count changes | Give each a number of its own that never changes |

## What is open, the most visible first

1. **Pale water in New York before 1900, 8 to 4 km wide.** [D-0278](../decisions/0278-earth-change.md) removed false ice from generated ground. Try 21 June 1800 at longitude −74.0168, latitude 40.712 with a 6 km and a 3 km width. The 3 km Hudson is clear. Near 6 km a faint wash remains where two dated pictures blend and the ground uses one. Repeat with the optional town pack before changing any shader. The earlier observation below concerns that separate path.

   The floor of the town counts for about a third at 6 km, over a picture from above that shows the land of today. So a place that is water in 1700 and land today is a third water. It is neither, and today's shore is drawn round it in ink. *A way to mend it, not tried:* let one give way to the other at the half, and not by shares, wherever one of them is water and the other is not. That is `fill` in `engine/stages/ground/land.wgsl`, `shore_round` and `wet_at` in `kit/shaders/cover.wgsl`, and the pieces that are water in `engine/stages/ground/cover.wgsl`. Leave `cook/ground` alone, or the pack of New York no longer fits.
2. **The pace of time in New York, once its pack is up.** The recipe of the pack gives the town a flow of its own since 1624. The first version of that pack ended it with 3 years a second in 2020 and an hour in 2027, so in September 2026 about 45 days went by in a second: day and night flash, and no car can be seen. Its last two steps have to be those of the Earth in `content/cosmos/solar-system.yaml`, with `close`. The agent of the pack was told. Look at it on the public page when the pack is up: choose New York, press play today, and again in 1700. It cannot stand in `content/new-york/town.yaml`, because the town begins in 2025 there.
3. **The last cap of ice goes in one picture,** 655 million years ago. The maps of the ice need one more date there.
4. **The light of the young universe goes out within one doubling,** between 3.2 and 1.6 cm, 400,000 years after the Big Bang. It goes evenly, but a bright picture is a dark one a moment later. The glow makes way for its first sample as that opens: `FLOATS_FREE`, `FLOATS_WIDE` and `FLOATS_FIRST` in `engine/brain/matter.ts`, between the widths `opensAtReaches` and `hidesAtReaches` in [limits.md](../limits.md). *A way to mend it, not tried:* let the whole glow grow dimmer from ten times the reach of the sample on, over three or four doublings, as an eye gets used to the dark. `tests/draw/glow.chip.test.ts` says what has to go on holding: nothing is dark against the light. To see it: `npm run film -- --from 0.1 --to 0.008 --date=-13786600000 --link "chosen=block:cosmos/universe"`.
5. **Clearings change their outline on the way in,** on ground that is made by rule, between 4 and 1 km wide. A patch is 14 to 80 m wide in the mean. It is one strong noise of that width, with weaker and wider ones under it (`patchesOf` in `kit/templates/typical/rough.ts`). From afar only the wider ones can be told, and they make a few large clearings. Each finer level of the tiles tells the next noise, so the large ones break up into many. Worked out for patches of 60 m: a third of their ground changes place at each of the three levels whose squares are 76, 38 and 19 m wide, and less than a tenth from 5 m on. *What would help little:* to let a noise come in over three levels in place of one brings a third down to a quarter. *A way to mend it, not tried:* draw the patches fainter at the levels that cannot tell their strongest noise, because small clearings are no more than a tint from far off. Fields have no such fault, because each finer level of them only adds to what is there ([fields-by-rule.md](fields-by-rule.md)). To see it, draw 48.6 north, 3.6 west at 1,750 and 1,500 m with `npm run look`.
6. **A wood goes dark within two thirds of a doubling as its trees come out,** at some 1 km wide. The wash of a level ground is never as dark as the shade between crowns. *A way to mend it, not tried:* let the trees come out from further away, few at first. Today a tree is drawn from about three pixels on ([near-ground.md](near-ground.md)), and the chip has to have room for more of them.

## What nobody has looked at yet

- The satellite join while time runs, at other dates than June 2026 and in other themes than ink and colour.
- The way from 20 km over New York down into a brick in one film, since all pull requests of 29 December. [handovers.md](../handovers.md) was read in pieces. The way from the universe to there was filmed whole once more at 13:50 UTC that day, two pictures to a doubling, and joins evenly.
- Time over the whole Earth from 10,000 to 2500 BC, and from 1700 to 2000.
- The ice ages since pull request 213, which gives the real Earth ice for each of them. Look whether they come and go too quickly, and whether an ice sheet begins as a round spot.
- Ground that rules make (R64) at other dates than today, by night, and where it meets the real New York. In stills it holds together from 25 km down to 1 m in Brittany, the Sahara, the Amazon and Siberia. [What its maker knows to be missing](the-core-and-made-ground.md).
- Any of it on a slower laptop than the owner's.

## What was tried and left

- **To judge a join by its largest step alone.** It misses what is evenly wrong, and it calls a quick and even way a fault. So each picture is held against its neighbours.
- **To judge how smooth it is in a browser that stands in the background.** A browser slows down a page that nobody sees. The pictures are right, and the time between them says nothing.
- **To hold the lamps of a town to one brightness at every width.** From above a lamp is a point that glares, and in a street it lights a wall. One rule by width makes the one go over into the other.
