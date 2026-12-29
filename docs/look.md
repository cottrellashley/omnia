# The look: ink and colour

From space a planet looks as a camera sees it. On its ground everything has its real place, its real size and its real colour, and it is drawn: flat washes, one cool wash for all shade, and a dark line where a thing ends. This page says how that is done, so that whoever draws something new draws it in the same way.

![Streets of New York from above at a slant: brick houses, taller blocks, trees and cars, in flat colours with fine dark lines](look/new-york.jpg)

*SoHo in New York, 700 m across. Outlines, streets and most heights are from open maps. Rules made the rest. © OpenStreetMap contributors, Overture Maps Foundation.*

**The owner chose this look** on 28 December 2026, from stills of the same streets drawn in two ways (R54, [D-0140](decisions/0140-ink-and-colour-on-the-ground.md)). The numbers on this page are proposals. They were tried in stills on a software chip. No laptop has timed them, and nobody has seen them in motion on a real chip.

A visitor can choose another [theme](#themes) in Settings. A theme changes the last step of the drawing, and nothing of what stands where.

## Seven rules before all others

1. **Everything is where it is.** A coast, a street and a house have their true place, size and colour wherever these are known. Where they are not, a rule fills them in, and what comes out looks like its kind.
2. **The wash says what a thing is.** Its colour is laid flat, a little fuller than in nature. No paper is left bare, and nothing is hatched.
3. **One lamp lights the picture.** It stands where the real Sun stands at that date and hour. All shade is one cool wash.
4. **A line lies where a thing ends, and where it turns.** It lies nowhere else, and every line is as thick as every other.
5. **What is too small for a line gets none.** Its ink fades first, and its washes tell what it is.
6. **Nothing glows without a source.** A window shines because a lamp stands behind it.
7. **What looks like chance is none.** It follows from a number that belongs to the thing. So a place looks the same on every visit, and on every chip.

## How the numbers count

- **A width** is how many metres lie across the long side of a picture of 16 to 9, because the stills were made so. The width of a view in the engine counts along the shorter side, which is 9/16 of it.
- **A pen** is how thick a line is: one pixel for every 1,700 pixels of the long side, in whole pixels, and at least one.
- **A colour** in the shaders is an amount of light from 0 to 1. The colours in the tables here are what the screen shows.

The rules stand as code in `kit/shaders/drawn.wgsl`, and their numbers in `kit/looks/themes.ts`. Whatever draws on the ground takes its washes, its light, its water and its lines from there.

## The way down

![Twelve stills from the whole Earth down to four bricks of one wall](look/way-down.jpg)

*One place in New York at twelve widths. © OpenStreetMap contributors, Overture Maps Foundation. Contains modified Copernicus Sentinel data. NASA Blue Marble. Full credits stand in [sources.md](sources.md).*

| Width | What is seen |
|---|---|
| More than 1,900 km | A globe as a camera sees it, with its air and the shine on its seas |
| 1,900 to 640 km | The globe lays itself flat and becomes a drawing, in one movement |
| 640 to 40 km, from a satellite | Coasts, rivers, main roads, hills, woods, and towns as a wash. The eye leans back |
| 40 to 5 km, from a plane | Streets and bridges. Towers first, then the houses, as whole blocks that show their roofs and yards ([D-0249](decisions/0249-a-block-shows-the-roofs-of-its-houses.md)) |
| 5 km to 150 m, as an eagle | Whole buildings with their windows, what stands on their roofs, trees and cars |
| 150 to 10 m | One building with its frames, sills, stairs and bricks |
| 10 m to 80 cm | The wall itself, one brick beside the other. From 4.3 m on the drawing goes back into natural light |
| 80 to 5 cm | One brick. The drawing is gone at 18 cm, and a sample of the material comes in over the wall |
| Less than 5 cm | The sample alone, which can be turned ([D-0110](decisions/0110-what-a-thing-is-made-of.md)) |

**The widths of the first change are those of [D-0070](decisions/0070-the-picture-that-every-stage-fills.md).** The number `drawn` goes there from 0 at 0.3 radii to 1 at 0.1 radii. For the Earth that is 1,911 to 637 km along the shorter side. The eye leans back after that, between 637 and 25 km along the shorter side. The stills have the change closer in, and lean in the same movement. They show what each stage looks like, and not at which width it comes.

**What has no ground is not drawn.** A star, a gas giant, and a planet under a thick cloud stay as a camera sees them at every width ([D-0195](decisions/0195-what-has-no-ground-has-no-ink.md)). A map of another world ends at its own pixels, which are 1.3 km wide on our Moon. Below that a rule goes on, with ever smaller craters or cracks, so the ground does not end in a blur.

**What takes over looks like what was there, only sharper.** It has the same average colour, the same edges and the same shade. So nothing jumps when one form gives its place to the next ([D-0170](decisions/0170-who-draws-what-on-the-way-down.md)).

**At the other end the drawing goes back into nature.** A sample of a material is seen in natural light. So `drawn` goes back from 1 to 0 on the last way into the wall, between 4.3 m and 18 cm. Along the shorter side that is 2.4 m to 10 cm. It takes four and a half doublings of the width, because a theme may paint as at night what stands in the Sun ([D-0193](decisions/0193-a-theme-ends-slowly-before-a-wall.md)). An eye so close looks through hardly any air, so the brick keeps its own colour.

## Washes

**A wash is the real colour, laid flat.** It keeps its hue, and is fuller and a little lighter than in nature. A little warm paper, one part in eighteen, shines through each. So all colours in a picture belong together.

| What | Its colour in nature | In full light | In the shade | At night, away from lamps |
|---|---|---|---|---|
| Brick | #8B4A3A | #D57242 | #73412E | #2B1814 |
| Limestone | #C8BFA8 | #FFF2CD | #8B8F97 | #363D4F |
| Grass | #5E7A3C | #91BB42 | #4C6D2E | #1A2D14 |
| Asphalt | #5A5A5C | #969595 | #4F566D | #1B2237 |
| A roof of tar | #4A4845 | #88847C | #474B5A | #181D2D |

- **The paint has a grain.** It makes a wash up to 8% lighter or darker, and mostly within 3%, in blots of about 0.05 of the picture with finer ones of about 0.012 between them. The blots lie on the ground and move with it. As the eye comes closer, smaller ones take over from the larger, so they look the same from a satellite and from a roof ([D-0175](decisions/0175-one-paint-for-every-scale.md)).
- **Glass is a dark blue wash** with two slanted lights across it.
- **From afar woods and towns get back their own colour.** A satellite sees them through the air, and sees leaves, roofs and streets through each other, so both come out grey. `kit/shaders/living.wgsl` says how much they get back, from space and in ink ([D-0075](decisions/0075-the-ground-round-new-york.md)).

**Water is laid in long strokes in the way of the wind.** Broad ones are about 0.6 of the picture long and fine ones 0.08, at every width. They go between #446E82 and #5F8D9C. Along a shore the water is paler, up to #6796A2, for about ten pixels. The strokes move on the beat, in 12 drawings a second as in a film that is drawn by hand: they grow, shrink and give way to others in the place where they lie ([D-0177](decisions/0177-water-moves-on-the-beat.md)). A ship draws a white wake.

## Shade and the hours

![The southern end of Manhattan three times: in the afternoon, in low evening light, and at dusk with lit windows](look/hours.jpg)

*21 September 2026 at 15:28, 10 October at 16:58 and 2 October at 18:16 in New York. © OpenStreetMap contributors, Overture Maps Foundation.*

- **Light comes in three steps,** and each goes over softly into the next: shade, light that falls aslant, and full light. So a wall is either lit or not, and a round thing has two edges of light.
- **All shade is one wash of cool blue,** #A0ADD8, laid over the colour. It is never black and never grey.
- **Snow and ice are the one exception.** Snow throws so much light about that its shade is a paler blue. Its light has no steps and goes softly from one slope to the next, and its lightest place stays a little under the white of the screen. So one sees how the snow lies.
- **Between walls that stand close it is a little darker,** by how much of the sky is seen from there.
- **Night is a deep blue wash,** #3F4C74, laid over every colour. Then the lamps are lit: windows, streets and bridges.
- **Each lamp lays its own light on the ground:** a warm pool under a street lamp, and a beam ahead of a car that drives. The houses and trees beside the street have some of it too, most at the foot of a wall ([D-0178](decisions/0178-each-lamp-lays-its-own-light.md)).
- **From a globe down to a street one rule says how bright lamps look** ([D-0235](decisions/0235-one-rule-for-how-bright-lamps-look.md)). An eye that is used to the dark sees faint lamps well. So on the whole Earth they look ten times as bright as they are, and a town is one nearly white glow. The closer the eye comes, the less of that is left. From 1 km on each lamp is as bright as it is. On the way the glow of a town draws together into its roads and turns to gold, and so it goes over into its streets.
- **Every street has lamps, by rule,** because no source says where they stand: 40 m apart, or 34 m on a large street, and 8 m high. They stand along one side of a street up to 9 m wide, and along both sides of a wider one. Where a picture is too wide to show them, the street is as light as they would make it, and from afar that is one even band. In a year in which there were few lamps on the whole globe they give less light, and before the first ones a street is dark.
- **Hills show best in slanting light.** So for them the lamp never stands higher than half of the way up. Level ground is equally light at every hour of the day, as on a map.

## The year

![The same trees and lawns beside Central Park on four days: bare on lawns of straw, with their first leaves, in a fresh green, and in yellow, orange and red](look/year.jpg)

*Grand Army Plaza in New York on 1 January, 20 April, 6 May and 8 November. © OpenStreetMap contributors, Overture Maps Foundation. Heights of the ground: U.S. Geological Survey. Full credits stand in [sources.md](sources.md).*

- **Trees and lawns are as they are at that place on that date.** The light of a day says how far the year has come, from the latitude and from how far the body leans. So no recipe holds a calendar ([D-0248](decisions/0248-trees-and-lawns-follow-the-year.md)).
- **Each tree has its own days, and its own colour in autumn:** yellow, orange, red or brown. Its leaves fall one after the other. Whatever runs to a point keeps its needles.
- **A bare tree has all its wood,** from its limbs to the shoots that its leaves grew on. From afar it is a haze of twigs round a few limbs. Inside a crown no ink runs, because so many lines beside each other would be a black blot. A stem has its line.
- **A lawn is half straw in winter,** and comes back in a fresh green.
- **Snow lies where the picture of the globe has it on that date,** on the ground, on roofs and on treetops ([D-0263](decisions/0263-winter-on-made-ground.md)). On open ground the wind has made long drifts of it, with soft shade between them, and close by a few grains glitter. A roof and a tree keep three tenths of their own colour. Water that freezes has the floes of pack ice. Ground that a recipe describes, such as New York, has no snow yet.
- **When time runs fast** trees stand as at their best, and nothing flickers with the years.

## Lines

![A few houses at the size of the screen, pixel for pixel, with lines along roofs, corners and trees](look/lines.jpg)

*A part of the still of 260 m, pixel for pixel. © OpenStreetMap contributors, Overture Maps Foundation.*

**A line is found in the picture and prepared by nobody.** What every stage fills in says how deep each pixel lies and which way it faces. The view is parallel, so an edge moves across the screen exactly as its thing does, and the line with it.

| Where a line lies | How strong it is |
|---|---|
| Where a thing ends before another. The line lies beside the nearer of the two, on what is behind it, so it never covers a chimney that is a few pixels wide ([D-0203](decisions/0203-shadows-ink-and-edges.md)) | 0.7 for a small step, up to 1 where 20 m or more lie behind |
| Where one side of a thing meets another | 0.72, on one of the two sides only |
| Round a tree | 0.6 where its crown is 14 pixels wide, down to 0.15 where it is 3 ([D-0189](decisions/0189-woods-by-rule.md)) |
| Round a bridge, a car or a ship | 0.85, and 0.4 for its folds |
| Along a coast, a bank or a pier | 0.9 of the ink, at every width. It lies on the land |
| Round a brick, a pane, or the stones of a street | By the material, which says how far its edge is |

- **Lines are dark by day and by night.** They are #302D3F by day and cover nine tenths of what is under them. The washes of the night are as dark as that, so by then a fifth of the light of the ink is left.
- **A line begins at a step in depth.** It begins at 0.55 m and 1.2 pens, and is whole at 1.6 m and 2.4 pens. Close by the steps are smaller: 5.5 pens in place of 0.55 m, and 16 in place of 1.6 m, where that is less. A step of 65 cm has its whole line at 60 m across, and one of 1.6 cm at 1.5 m.
- **The ink of things grows as they do.** It is whole up to 3 km across, 0.89 at 5.5 km, 0.69 at 9 km, 0.38 at 18 km, and 0.2 from 40 km on. A house that is three pixels wide would be nothing but lines.

**Cost.** 14 reads for each pixel: how deep eight neighbours lie, which way four of them face, and the pixel's own two. No bytes on the line, and none on the chip.

## Where nobody knows

![A square in Cusco with its churches, among low houses with tiled roofs round yards](look/cusco.jpg)

*The middle of Cusco in Peru, 700 m across, by the same rules as New York. Of the 75,178 buildings on the map there, 39 have a known height. © OpenStreetMap contributors, Overture Maps Foundation.*

Most of the world is known by outlines alone. Heights, roofs, colours and windows then come from the way of building of that place and that time, and from one number for chance that belongs to the building ([D-0171](decisions/0171-what-todays-earth-is-made-from.md)). Where a map has no more than a word for a colour, such as blue, the wall gets a paint, a brick or a glass that people call by that word. No map tells what stands on a flat roof, so in New York that is a guess too: a low wall round it, and here and there the house of a lift, machines, or a water tank on legs ([D-0218](decisions/0218-what-stands-on-a-flat-roof.md)). A town looks right as a town. A single house in it is a guess.

## Natural ground

![Ice, dunes and bare rock, each at four widths: from afar as cracks, long dunes and ravines, close by as slabs of blue ice, ripples of sand, and blocks with lichen](look/natural-ground.jpg)

![Drifting ice, tundra, mud, a bog, the floor of a wood and wild grass, each at four widths, from ponds, creeks and green crowns down to leaves, blades and the steps of a bird](look/living-ground.jpg)

*Nine of the natural grounds, drawn by the engine. The places are made up.*

![The middle of the Atlantic at eight widths: strokes of the wind, then long waves with white crests, foam in cells, and a net of light in the water](look/open-sea.jpg)

*The Atlantic at 35 degrees north and 40 degrees west, from 9 km down to 2 m, drawn by the engine. Where a wave breaks is made up, by rule.*

**Ground that nobody has built on has a look of its own at every width, from 5 km across down to a hand** (R64). All of it follows from the place, by rule. So each look can lie in any land, on any world and at any date ([D-0228](decisions/0228-natural-ground-is-laid-out-of-prints.md)).

| Ground | 5 km to 600 m | 600 to 60 m | 60 to 3 m | 3 m to 40 cm |
|---|---|---|---|---|
| Ice | Blue cracks side by side, lakes of melt water, and brooks that fall into the cracks | Ridges that the wind has cut into the snow. The wall of a crack, with a layer for each year | Bands of blue and of white ice, slabs, and round holes that dust has melted | Grains of snow, of which a few glitter. Air in the ice, as white dots |
| Pack ice | Floes close beside each other, torn apart along a few long lines | Ridges of blocks where two floes have run into each other. Ponds of melt water | Round cakes of new ice on still water. Drifts of snow | Broken pieces, blue and white. Grains of snow |
| Ice floes | Floes of every size, in bands, over dark water | A rim of broken ice round a floe, and its green foot below the water | Small ice that the waves have ground, in patches | The same, down to a fist |
| Dunes | Long dunes with a lit back and a steep side in the shade | Smaller dunes on the backs of the great ones. Sand that slides down in tongues | Waves of a few steps, and ripples as wide as a hand | Single grains: most amber, some clear, a few black |
| Bare rock | Ravines, and beds of rock in bands of colour, with a ledge at the edge of each | Blocks, each with its own tone, and rubble under the ledges | Slabs with open splits, layers in the walls, and round crusts of lichen | Crystals: rose, white, grey and black |
| Stones | Pale beds where water ran long ago. Dark ground that nothing has moved | Great blocks in crowds, where a cliff came down | Stones over smaller stones, some in thin beds, some with a vein of quartz | Pebbles, then grit |
| Blown sand | Long pale tongues along the wind, and dry beds that run on from the stones beside it | Low waves of sand, and blocks that stick out of them | Waves of a few steps, and ripples as wide as a hand, with stones between them | Grains, and the steps of something small that has passed |
| Dry earth | Rills that branch, and dark skins of what lives on the earth | Paler places where the last rain ran. Round places that ants keep clear, with paths to them | A crust in cakes as wide as a step, each with smaller cakes in it | Crumbs, clods, dry stalks and pebbles |
| Low bushes | Green and grey, thickest along the dry beds | Single bushes in two sizes, some of them dead | Domes of leaves in clumps, over a cracked crust | Twigs that fork, and small leaves in three layers |
| Mud | Creeks that wind, and wet mud beside them | Great cakes of dry mud with cracks between them | Smaller cakes within those, with rims that curl up. Ripples with water between them, where it is wet | The skin of a cake, with cracks and small holes. On wet mud the steps of birds, and coils that worms have thrown up |
| Tundra | Ponds, and moss, lichen and red leaves in patches | A net of ditches that the frost has opened | Cushions of moss, three sizes on each other | Small red leaves, flowers, and stars of moss |
| Moss | The same without ditches and without any plant that is higher | Patches of green, gold and rust | Cushions | Stars of moss, and lichen like coral |
| Bog | Pools in long rows, with ridges between them | Red moss on the ridges, gold and green lower down | Tufts of sedge along the banks, and wool | Leaves of lilies, and duckweed |
| Floor of a wood | The crowns of the trees, in lighter and darker stands | The crowns fade away over moss, glades, and trunks that a storm has thrown down | Ferns, branches, and cushions of moss | Fallen leaves with their ribs. Under conifers needles, two and two, and cones |
| Wild grass | Waves of green and gold | Tussocks | Tufts, with bare earth between them | Blades, old and new, and flowers |
| Open sea | The strokes of the wind go over into long waves. White crests in the gusts, and smooth lanes between those | Waves on the backs of waves. Foam before a crest and in streaks along the wind | Foam in cells with round holes. Ripples, and thin green water under a crest | Threads and drops of foam, a net of light in the water, and bubbles |

**A wood is green from afar, and brown on its floor.** Trees that are too small to be drawn one by one leave the ground to its look, so that look shows their crowns first. They fade over seven halvings of the view, and no step of a zoom shows it. Low bushes do the same for the tall ones that stand between them.

![A desert in South Africa and a shrubland in Australia, each at four widths: patches of sand between stones, then the same stones in both, and bushes that open into leaves](look/dry-land.jpg)

*The Karoo at 22 degrees east and 31.5 degrees south, and central Australia at 133.5 degrees east and 24.5 degrees south, drawn by the engine. Where a stone or a bush lies is made up, by rule.*

**Dry land is one land in patches.** Stones, sand, earth and bushes lie beside each other. They share their hills, their dry beds and their tones, and the same stones lie at the same places in all of them. So where one ends and the next begins no line shows.

![One place at eight widths: rivers round a green island, woods, single trees, ferns under them, and fallen leaves](look/new-york-in-1500.jpg)

*Where Union Square lies in New York today, in the year 1500, from 6 km down to 40 cm. The shore is known. Where a tree stands and a leaf lies is made up, by rule. © OpenStreetMap contributors. Heights and the floor of the harbour: NOAA.*

Some of these have a sister for an older age. A bog has no lilies and no wool before there were flowers. The first woods stand on ferns and old fronds, and those of the dinosaurs on needles.

- **A size goes over into its mean as it gets too small for the pixels.** The next one is there by then. So the ground never turns lighter or darker while somebody zooms.
- **A line lies where the ground breaks off:** along a ledge, a crest, the rim of a crack and the edge of a block. It is part of the look, and rule 5 holds for it too.
- **From high up the wind draws its strokes over all water.** The open sea tells how much of them is left. Coming closer they give way to its own waves, and only beside a shore they stay.
- **What it shows is flat.** A ledge has its light, its shade and its line, but throws no shadow on what lies beside it. Where a survey tells the hills, they stay true, and the look lies over them.

## A part has three looks

![A wall at 10 m, 1.5 m and 45 cm across: windows with stone sills, then rows of bricks, then four bricks with rough edges](look/brick.jpg)

*One wall at three widths. The outline of the house is on the map. Its windows and bricks are made by rule.*

The Earth is built out of a small number of parts, again and again. So each part can be made to hold up very close (R58).

1. **From above:** its size, its colour, its windows as a pattern, and whatever tells it from others.
2. **Close by:** its real shapes, down to about a millimetre.
3. **Its material:** what it is made of, as a wall that goes on for ever, and the sample that lies in it.

**All three read the same numbers.** How many floors, how wide a bay, where a shop stands and which brick lies where come from one rule. So a window that was a dark spot grows into its frame, and nothing moves.

**A ground has the same three.** From about 8 m across on it shows what it is made of: the blades of a lawn, the stones in the tar of a street, crumbs of earth, sand, leaves, the grain of a board. A flat roof shows its gravel. All of that only shares out the light of the wash, so a ground gets neither lighter nor darker while somebody comes closer ([D-0258](decisions/0258-what-a-ground-is-made-of.md)).

A part that leads into no material is not taken into the library. A plain way for each kind of material covers the parts that have none of their own yet.

## Names

Names are written in an alphabet of our own. A letter is one to six strokes. What goes down is thick and what goes across is thin, as a broad nib draws it. This was drawn in the trial of milestone 0, and has not been drawn over the new ground.

- A name keeps its size on the screen: 30 pixels for a town, 17 for a village, a church or a river, and 13 for a street or a square, on a screen 1,600 pixels high.
- Its letters stand wide apart, by a third of their height.
- Behind a name the drawing is cleared, by a broad stroke of the ground's own colour along each stroke of a letter.
- Names of water lean over, and lie in the water. Names of streets run along them.
- A name is written letter by letter while its thing is built, stands over what is built already, and is taken away in the same way.
- On a globe a name lies on the ball itself, and turns with it.

Only capital letters, digits and a few names have been drawn. Which names show, how they avoid each other and other scripts are work of their own ([design](design.md), "Names").

## When time runs

- **A thing is built, and taken down in the same way.** Walls rise from the ground, and whatever lies higher is pressed down to where they have come. Both take 1.4 years, and never less than about a third of a second of watching. So nothing jumps, and the years look the same in both directions.
- **The lamp stands at its hour,** at every pace at which days go by too fast to be followed. That is an afternoon, so the ground keeps its form and its shadows ([D-0190](decisions/0190-one-hour-and-one-day-at-speed.md)). What comes and goes too fast to be drawn throws no shadow either.
- **An earlier century is drawn in the same way.** Its facts differ, and its ways of building.

## In space

**Space is seen as through a good camera, and nothing in it is inked** (R37). A body has its air and the shine on its seas. Its orbit, its mark and the glare of a star are light ([D-0033](decisions/0033-what-is-thin-in-space.md)), and so are stars, gas and dust ([change 0017](changes/0017-deep-space.md)). A glowing gas is as bright as looks well from outside, and an eye within it sees a faint fog with the stars in it. No line lies on a globe before it becomes a drawing.

**A globe has its form from light alone.** Its night is all but black, with a soft edge where there is air, and whoever comes near gets used to the dark and sees its hills. Water shines where it sees the Sun: a wide and faint patch of silver, broken up by the wind and by the streams. The clouds are the weather of a real day, laid over the body in a way that follows from the date. They come from [D-0073](decisions/0073-clouds-of-a-real-sky.md). While days fly by, it is one afternoon over the place under the eye ([D-0190](decisions/0190-one-hour-and-one-day-at-speed.md)).

**Old land has the colours of its climate** ([D-0251](decisions/0251-old-land-has-the-colours-of-its-climate.md)). How much it rained at a place, and how warm the year was, say whether sand, grass or forest shows there and where snow lies. The ground close by is chosen by the same numbers.

![Six globes: bare lands a thousand million years ago, then a green belt between red deserts, Pangaea, and the lands parting until a green Antarctica and a green Siberia](look/old-land.jpg)

*The Earth 1,000, 310, 250, 200, 90 and 20 million years ago. The coasts are from C. R. Scotese and N. M. Wright, and the climates from A. Pohl and others. Full credits stand in [sources.md](sources.md).*

**Smoke makes a whole body brown, and its noon dark** ([D-0257](decisions/0257-smoke-in-the-air.md)). Coasts and clouds still show through it faintly. It has been needed once, for the two years after the great blow of 66 million years ago.

What speed looks like there is still open ([question 23](open-questions.md)). It was tried in ink on the cloud of the Sun, in milestone 0. These are the rules that came out of it.

![A cloud of gas falls in at speed. A disc at rest on paper. Planets gather at speed. The sheet grows dark again round the planets](look/space.jpg)

- **Speed is drawn by length.** A stroke of gas is the path that one parcel has taken over the last stretch of time. When time runs, the strokes grow longer by themselves. When it slows down they draw together again.
- **The longer the strokes, the fewer there are.** So a picture at speed has about as much in it as one at rest. No stroke goes much further than half way round, or a disc would look like a gramophone record.
- **At rest a cloud hangs in threads,** and its strokes travel along them on the beat.
- **Gas never crosses a body.** It stops 5 pixels before it.
- **The rays of a Sun are light and no thing.** They lie on the picture, and do not turn with the view.
- **Seen from inside a system, stars are so far off that coming closer does not move them.** They turn with the view.

No data holds a cloud. Where each parcel of gas is follows from its number and the time.

**Cost.** One pass. A cloud is 9,600 ribbons of 42 corners, 460 of them broad. Nothing is loaded for it but one small picture of blots, of 256 by 256 pixels.

### A happening that has passed

![Something strikes the young Earth. Nine strokes spring out round it and are gone, and a small Moon stays](look/passed.jpg)

A happening that was over before an eye could see it gets a mark: nine strokes spring out round its place, and are gone. They begin 12 pixels off the thing and reach 54 to 72 pixels further, on a screen 1,600 pixels high. They are 5.6 pixels thick at the near end and 2.6 at the far one. The mark starts half a second before its date and ends half a second after it, at the pace in force. So it follows from the date and the pace alone, and is the same in both directions.

**Cost.** 9 strokes, and no data.

## The four marks

How sure a thing is can be seen from how it is drawn. The four marks differ in form, so they can be told apart by day, at night and without colour. They were drawn in the look of milestone 0, and stay as they are until they have been drawn in this one.

![A typical cottage in broken strokes, a crystal between four corners, a molecule of water with steps behind it, and a curve in pencil](look/marks-by-day.jpg)

![The same four at night](look/marks-by-night.jpg)

| What it is | How it is drawn |
|---|---|
| **A typical thing.** It is laid out by rule, because nobody knows what stood there | Its lines are broken, and its washes half as strong. Pieces are 34 to 68 pixels long, with gaps of about 3. A gap keeps its place on the thing. As a piece doubles in length, a new gap opens in its middle |
| **An example.** It stands for others of its kind | It is drawn firmly, and four open corners hold it, as they would hold a specimen on a sheet. They keep their size and are drawn once, for all that is shown |
| **A slowed motion.** It goes faster in truth | Steps lie across the path behind it, one for each even step of its true time. The oldest are the shortest and faintest. Speed draws strokes out along a path, and slowness cuts the path into steps |
| **An idea that nobody has tested** | Only a pencil draws it. It goes over each stroke twice, and the two do not quite agree. It has no wash and no shade |

The word for the mark can stand beside it, in the letters of the names: *Typical*, *An example*, *Slowed*, *Not tested*. Typical ground has a mark of its own, because it is no example: an example is a true one of its kind, and a typical house may never have stood.

**A real building with a guessed roof wears no mark.** Whoever points at it is told what is known of it and what is guessed (assumed: [question 36](open-questions.md)).

## Themes

![The southern end of Manhattan six times: with cool shade, in bright colours with violet shade, as a soft model with blurred edges, as a camera sees it, in violet and gold, and by night with lit windows](look/themes.jpg)

*One place in each theme. Above: Ink and colour, Sunbeam and Diorama. Below: Survey, Nocturne, and Ink and colour at night. The engine's own stages drew them, at the slant that the ground is to be seen at. © OpenStreetMap contributors, Overture Maps Foundation. Heights of the ground: U.S. Geological Survey. Full credits stand in [sources.md](sources.md).*

A theme draws the Earth on the way down to the ground, and all that stands on it (R52). It comes in as ink and colour does, between 1,911 and 637 km across. **Space is the same in every theme,** as a camera sees it. All that this page says about places, shapes, shadows and lines holds in each of them. What differs is a row of numbers ([D-0174](decisions/0174-a-theme-is-a-row-of-numbers.md)).

| Theme | How it looks |
|---|---|
| **Ink and colour.** It opens first | As the rest of this page says |
| **Survey** | Real colours in real light, without a line. It never becomes a drawing |
| **Sunbeam** | A bright and warm day. Plants are fresh green, shade is violet, and the sea is turquoise |
| **Diorama** | A small model under a soft lamp. Greys are warm, lines are pale and faint, and the upper and lower edges are out of focus |
| **Nocturne** | Every hour looks like night. Windows and streets are lit, and lines are gold |

- **A palette moves the hue of a colour, and leaves how light it is.** So whatever can be told apart in one theme can be told apart in all.
- **One theme goes over into another within half a second,** and nothing else changes meanwhile ([D-0233](decisions/0233-one-theme-goes-over-into-another.md)).
- **A new theme is a new row of numbers.** [The guide](../CONTRIBUTING.md#choose-a-theme) says how to add one, and what must hold for it.

## What it costs

None of this is a time. The reads are counted, and the bytes come from real places, packed for the trial.

| What | How much |
|---|---|
| The last step, with washes, light and lines | 14 reads for each pixel for the lines, and 4 for the grain. On water 4 more for its strokes, and beside a shore 5 to 8 to find it. The trial "Filling pixels" of the rig stands for 11 |
| What a visitor loads for lower Manhattan 2,150 m across | 0.36 MB |
| The same place 700 m across | 0.08 MB |
| The middle of Cusco 700 m across | 0.04 MB |
| The parts, their materials and the shaders, once for all places | About 0.5 MB |

## What has not been drawn yet

- **The four marks, names, people and the changes of time** in this look.
- **Other walls close by** than brick: stone, glass in a frame of steel, concrete, wood, plaster and metal. Grounds are drawn.
- **Other parts close by** than a brick front with its shops and iron stairs, and a level roof: tiled roofs and glass towers. Trees, cars and people are drawn ([D-0137](decisions/0137-what-is-there-by-the-many-close-by.md)).
- High mountains. Rain, fog and wind.
- **Other natural ground:** a beach, surf on a shore, scree and lava.
- A thing of uneven shape that a person turns freely, such as a sample.
- Any script but Latin capitals.

## How the rules are tested

- `tests/kit/walls.chip.test.ts` holds a wall close by against a slow way, and proves that nothing jumps on the way to it.
- `tests/kit/grounds.chip.test.ts` holds that a ground is as bright from close by as from afar, and that what it is made of comes in little by little.
- `tests/kit/rows.chip.test.ts` holds the roofs on a block seen from afar against a walk in small steps, and against a picture with sixteen times as many pixels.
- `tests/kit/wilds.chip.test.ts` holds each natural ground to its colour while somebody zooms, and `tests/kit/prints.chip.test.ts` holds its patterns against a slow way.
- `tests/kit/drawn.chip.test.ts` asks the functions of `kit/shaders/drawn.wgsl` on the software chip. A wash keeps its hue, shade is never black and never grey, night is darker than day, and a line comes with the step in depth and never goes with a greater one.
- **Whether lines hold still** is for gate 20 ([gates](gates.md)). The view is parallel, so the picture of one moment can be laid exactly over the picture of the next. What is left over is what the lines have moved.
- **Whether it is beautiful** no test can say. That is for the owner's eye ([gates](gates.md), "The owner's gates").

## Above a town

Read [the same place across scales](handoff/landscape.md). A wash of roofs and green spaces appears over land while a town is too far away to build. Its size follows the dated settlement. Fields follow the regional farmed share. Water, snow and surveyed places retain their own edges. The fine marks settle into separate roofs, trees and streets as the ground comes near. A crossing can still show a change in tone or a second edge where two sources disagree.
