# The rules of the ink

Omnia is drawn by one hand. By day it is ink on paper, with pale washes of colour. At night and in space it is bright ink on a dark sheet. This page says how that hand draws, so that whoever draws something new draws it in the same way.

![A small town on a river, late in the afternoon, in ink and pale washes, with long hatched shadows](look/town.jpg)

**All of it is a proposal.** The owner has not judged it yet, and no laptop has timed it. Every rule was drawn on a software chip before it was written down here. Two more stills show [a globe](look/globe.jpg) and [a sky](look/sky.jpg). The town and the cloud of the Sun can be seen moving at https://omnia-zeta-six.vercel.app/look/. That page is thrown away once the engine draws the look. These rules stay, and [D-0026](decisions/0026-the-rules-of-the-ink.md) gives the reasons for them.

## Seven rules before all others

1. **The ink says what a thing is.** The wash says what colour it has and where the light falls. A drawing can still be read when its washes are taken away.
2. **Every stroke belongs to a thing or to the ground.** It stays on it while the eye comes closer, while the view turns and while time runs. Only the grain of the paper belongs to the screen.
3. **One lamp lights the whole picture.** Where shade lies, which outlines are heavy, and on which side the paper stays free all follow from where the lamp stands.
4. **The paper is left free.** A wash is pale, and stops short of its outline. By day white paper is the brightest thing in a picture.
5. **What is small is drawn with fewer strokes, and never with smaller ones.** Each stroke waits until it is long enough to be read.
6. **Nothing glows without a source.** A window shines because a lamp stands behind it.
7. **What looks like chance is none.** Where a stroke wavers and where a wash is stronger follow from a number of the thing. So a thing looks the same on every visit, and on every chip.

## How the numbers count

- How thick a stroke is, and every other length in pixels on this page, is told for a screen 1,600 pixels high. On another screen it is the same share of the height.
- The limits for strokes count in a picture 720 pixels high ([D-0046](decisions/0046-marks-and-when-gates-fall-due.md)). One of those pixels is 2.2 of the pixels here.
- A length in metres is the width of the view, unless something else is named.
- What a rule costs is counted, and not timed: strokes, corners, bytes and reads. A read is one look of the chip into a picture that was drawn before.

## A stroke

A stroke is one gentle curve. It has a start, a bend and an end, and these are places on its thing. Only how thick it is is told in pixels. So a stroke stays where it is on its thing, and never grows fat as the eye comes closer.

### What a stroke shows

| It shows | It comes from | Pixels thick |
|---|---|---|
| An outline | An edge between a side that is seen and one that is hidden | 2.4 to 4.2 |
| A crease | An edge between two sides that are both seen. A fold flatter than about 16 degrees gets no stroke | 1.8 to 3 |
| A seam | The edge where two houses stand against each other. Each of them draws it | 1.9 |
| A foot | The edge where a wall meets the ground. The pen hints at it and leaves it broken | A little less than a crease |
| A shore | A coast, or the bank of a river | About 2.5, and 1.5 round a small island |
| A road | Its two sides. A side is open where another road comes in | 1.5 and 1.9 |
| A crown of leaves | The outline of the whole crown, and never of one leaf | 2.5, and 2 within a wood |
| A detail | Windows, doors, beams, tiles, paving stones | 1 to 2.7 |
| Shade | Rows on whatever the light does not reach | 1.35 to 1.6 |
| The lie of the land | Short strokes down a slope | 1.6 and 1.9 |
| A field | Its furrows | 1.25 |

An edge has one stroke, which the two sides that meet in it share. The free edge of a roof over a gable has one even where the slope behind it turns its back, because there it is the outline of the gable. What is small gets a finer pen: an edge of 1 m is drawn 0.63 times as thick as one of 8 m. A side that the eye sees at less than 8 degrees gets no rows, because they would fall over each other.

**On the ground every stroke is known beforehand, the outlines as well.** The tilt never changes, so neither does the outline of a thing. No stroke is ever looked for in a finished picture. The outline of a ball follows from its middle and its radius.

**Cost.** 92 bytes for each stroke. The chip draws a stroke as one copy of a ribbon with 14 corners, and with 8 as long as it is new.

### How the pen moves

- The pen comes down within 5 pixels, and is lifted over the last 16. At its two ends a stroke has a third of its thickness.
- It wavers by at most half a pixel, always at the same places along the stroke.
- It runs up to 2 pixels past a corner, or stops up to 0.7 short of it.
- An outline or a crease is up to half as thick again on the side away from the lamp, and up to three tenths thinner toward it. So the drawing has a light side of its own.
- A short stroke is a thin one. It is never thicker than half a pixel and an eighth of its length together, so a small thing far away never turns into a blot.
- Strokes that make one long curve are joined. The pen is neither pressed nor lifted where they meet.

**Cost.** No data but the number of the stroke. All of it is worked out for the corners of the ribbon, and nothing for each pixel.

### When a stroke comes

**A stroke begins where it would be six pixels long.** For a part of a thing that is 1 m long, that is in a view about 267 m wide. A gable of 6 m begins at 1,600 m, and a roof tile of 0.2 m at 53 m. The stroke is whole once the view is a little more than half as wide as that.

- Strokes that begin at one width do not come as one wave. Each waits for up to half of that stretch, by its own number.
- Rows come in by halves. Every second row is there one doubling before the rest, every second one of those another doubling before, and so on. So the rows of a roof lie about as close on the screen at every width.
- Small things, such as a bush or a person, rise from the ground once they are large enough to be read, and their shadows with them.
- How much is drawn follows from the width of the view, and never from how somebody came there.

**Cost.** One number for a picture: how far in it is. Strokes are kept in groups of at most 128 that lie side by side, stand at the same time and begin at about the same width. A picture hands over the groups that it shows and no others. In a full picture of the town that is 1.1 to 2.5 times as many strokes as show.

### How a finer stroke comes out of a coarser one

![The same part of a town at four widths. Long shapes break into gables, small rings turn into trees, and a road that was one stroke gets its second side](look/growing.jpg)

*The same place at widths of 2,000, 1,615, 1,244 and 871 m, pixel for pixel.*

A finer stroke begins exactly where the coarser one lies. The coarser one goes at that moment, and nothing is seen of the change. Then the finer one draws away to its own place.

- **All strokes that take the place of one come at the same moment.** If they came one after the other, the outline would have holes.
- A row of houses is one long shape. At a width of about 1,700 m it breaks into gables and ridges.
- A crown is four arcs. Each breaks into three scallops that bulge out of it, and each of those into smaller ones.
- Two strokes that run side by side are one from afar, such as the two sides of a road, or the ridge of a roof and the eave behind it that the eye just sees. Where they are about four pixels apart, the second draws away from the first, all of it together.
- A stroke that comes out of no other grows from its own root, such as a row of shade from its upper end.
- Where a tile comes late, its strokes take about half a second to grow once it is there.

**Cost.** 20 of the 92 bytes: how far the start, the bend and the end lie from the coarser stroke. In the town a third of all strokes come out of a coarser one, and one in nine gives its place to finer ones.

### What hides a stroke

A stroke is hidden where a surface stands before it. That is read from how near the surfaces are, in a picture that is coarser than the screen. So a stroke may lie up to about 2 pixels behind a surface and is still drawn. A stroke along an edge is hidden only where every surface round it is nearer, because one of them may be the steep side of its own thing. It fades toward such a place, or it would fall into dots wherever it runs beside the edge of what hides it. A stroke in the middle of a side ends sharply where something stands before it.

**What stands in front keeps a rim of 4.5 pixels free of whatever lies behind it.** So near and far can be told apart at once, without any haze. The rim needs a step in depth of more than 1.4 m and 30 pixels, and more beside a side that is seen at a flat angle. So a slope never makes one on itself.

**Cost.** Five reads for each pixel of ink.

## The four bands on the ground

A place on the ground is drawn in four ways on the way in ([D-0008](decisions/0008-the-look.md)). A band has no width that holds for all places. **It begins where its parts are about six pixels long**, by the same rule as a stroke. The third column gives the widths for a town 300 m across.

| Band | What is drawn | Begins at | Seen in motion |
|---|---|---|---|
| A mark and its name | One small mark, and the name beside it | By rank | Marks and names stand on the globe. No town has grown out of one yet |
| A built-up shape | One outline and one wash for all that is built, and the roads that lead to it | About 80 km | No |
| Blocks | Each row of houses as one long shape, the church, the crowns of trees, the river with both banks | About 16 km, for blocks of 60 m | From 2 km inward |
| Houses | Each house with its gable and ridge, then its windows, then its tiles and stones | About 1,700 m, for gables of 6 m | Yes |

![The town at widths of 2,000, 1,244, 360 and 100 m](look/scales.jpg)

*Widths of 2,000, 1,244, 360 and 100 m.*

**Within a band and between two bands the rule is the same: strokes only come, and none is exchanged for another drawing.** On the way out they go the same way back.

**Cost.** The strokes of the coarser bands are held beside the finer ones. They are few.

## Washes

A wash is thin colour on white paper. It takes light away, and never adds any.

- It stops short of the stroke by a ragged gap of 1 to 3.5 pixels, and gathers there: for about 6 pixels it is up to a fifth stronger. A very small side has no gap, and neither has cut stone.
- It is strong where the brush was set down and pale where it ran out, from 1.24 to 0.62 of its strength across one side.
- Blots make it a little stronger here and weaker there. They lie on the ground and on the walls in two sizes, one twice the other, which are blended as the eye comes closer. So a blot never slides, and is about as large on the screen at every width.
- All washes are pulled 3.2 pixels away from the lamp. So white paper shines along the bright edges.
- The paper has a grain of about 1% either way, which lies on the screen and keeps still.

| Washes, at full strength on white paper | Colours |
|---|---|
| Roofs | Tile #F7C8AA, slate #C4D7E8, thatch #FBE3A8, lead #D1E0E6, copper #C2DDD9 |
| Walls | White #FEFCF6, cream #FEF2D1, ochre #FBE0A8, rose #FADFD1, brick #F0C9B3, stone #F6F0E3 |
| Land | Grass #F6F8E8, meadow #F0F4DB, corn #FADB8F, earth #EDD4B3, sand #FAF0D9 |
| Leaves | #D6E4BF, #ECEEB5, #BFD9C2, and gold #FAE099 |
| Water | A river #CCE2EE. On the globe #A3CDE7 along the coast, and #D4E9F4 far out |

**Cost.** 56 bytes for each corner of a surface, and 2 reads of one small picture of blots for each pixel. Colour and light are worked at the inner size of the picture and enlarged. A wash is soft, so little is lost by that.

## Shade

Shade is two things, one over the other: a thin cool wash, and rows of strokes. The wash alone would be flat, and the rows alone would be harsh.

- **On a thing** the rows are strokes like all others. They are prepared for every side, run down it a little aslant, and are drawn only where no light falls. So as the light moves, shade comes and goes and never slides. Where hardly any light comes, as under the arch of a bridge, a second layer crosses the first.
- **On the ground** no data holds them. One rule lays rows over the whole sheet, 7 to 14 pixels apart, and they show where a shadow falls. As the eye comes closer, new rows grow between the old ones.
- **Land** is shaded by its slope. The strokes down a hill are hardly there where it leans toward the lamp, and bold where it leans away. They grow short and thin as the land levels out, so a hill has no outline.
- The cool wash is #CCD4E9 on things and #DFE4F4 on the ground, laid over the colour.

**Cost.** The wash of shade takes 4 reads for each pixel, of a picture that the lamp sees, 2,048 pixels on a side. A row on a thing takes one read more than another stroke. A row on the ground takes 10 corners, no data, and one read for each pixel of ink.

## The sheet, the pens and the hours

![The town in the afternoon, at dusk, by moonlight and at dawn](look/hours.jpg)

The sheet goes through the day with the light, and is never grey.

| Hour | The sheet | The light |
|---|---|---|
| Noon | White, #FFFEFB | High, with short shadows |
| Half past five in the afternoon | #FFFAF0 | Low, with long shadows |
| Seven in the evening | Gold, #FFEDD9 | Very low |
| Sunset | Rose, #F6D7D4 | The shadows fade |
| Half an hour later | Lilac, #C9BBD4 | From the whole sky, without shadows |
| Nine in the evening | Blue, #60678C | From the whole sky. Windows are lit |
| Night | #1F2A4D in moonlight, and #0A0E19 where the moon does not reach | The moon, with sharp shadows |
| Sunrise | #FFEEE2 | Low, from the other side |

**The same pens write by day and by night.** Each stroke turns from dark ink to bright ink at a moment of its own while the sheet grows dark, so the drawing is never without strokes. By day ink covers 94% of what is under it, and at night 78%.

| Pen | By day | At night | It draws |
|---|---|---|---|
| Black | #121116 | #DEE0F0 | Whatever has an outline, and the land |
| Blue | #265780 | #75A8E6 | Water and its names, slate, lead, cold gas |
| Rust | #8F4021 | #CC855C | Tiles, timber, names of streets, warm gas |
| Green | #40542B | #759985 | Leaves, gardens, green fields |
| Ochre | #A87833 | #B89E6B | Thatch, corn |
| Grey | #5C5459 | #8C91AD | Paving stones, stubble |
| Shade | #1C213B | #4D6199 | Rows of shade |
| Pencil | #5E6173 | #9EA8C9 | An idea that nobody has tested |
| Lamp | Not seen | #FFD17A | Cities on the dark side of a globe |

**Cost.** Two reads for each pixel of the screen, for the washes and the grain. The hours and the pens cost nothing: they are a few numbers for each picture.

## Land, water and what grows

- **A river** has the boldest strokes of the land along its banks. Blue strokes follow the bank through the water, four deep, thinner and more often broken further out.
- **What flows is drawn by dashes that travel.** Each runs along its own fixed path on the beat, and covers about half of it. Its path belongs to the water, so nothing slides when the view moves.
- **A wood is one mass from afar,** mostly wash. Only the crowns along its edge are drawn whole. Those inside have arcs drawn as a hill is, and more than half of them wait until the eye is closer.
- **A road is white paper between two strokes.** Nothing grows on it, and furrows stop before it. It leads up to the houses in every age. A stroke of a street goes where houses come to stand along it.
- **Fields** are a pale wash and their furrows. The strokes down a slope never enter a field.
- **Paving stones, tiles and stones in a wall** are drawn only here and there, as a pen hints at them.

![The market from close by, with stalls, people, a fountain and a few paving stones, pixel for pixel](look/close.jpg)

**Cost.** Nothing beyond the strokes themselves.

## Names

Names are written by the same pen, in an alphabet of our own. A letter is one to six strokes. What goes down is thick and what goes across is thin, as a broad nib draws it.

- A name keeps its size on the screen: 30 pixels for a town, 17 for a village, a church or a river, and 13 for a street or a square.
- Its letters stand wide apart, by a third of their height.
- Behind a name the drawing is cleared, by a broad stroke of the sheet's own colour along each stroke of a letter.
- Names of water are blue, lean over, and lie in the water. Names of streets are rust, and run along them.
- A name is written letter by letter while its thing is built, stands over what is built already, and is taken away in the same way.
- On a globe a name lies on the ball itself, and turns with it.

Only capital letters, digits and a few names have been drawn. Which names show, how they avoid each other and other scripts are work of their own ([design](design.md), "Names").

**Cost.** Two strokes for each stroke of a letter. A name of ten letters takes about 60.

## When time runs

![One town in the years 1205, 1270, 1484 and 1805: four huts, a church without a tower, a market with a cloth hall, and the same market after the hall is gone](look/years.jpg)

- **A thing is built, and taken down in the same way.** Walls rise from the ground, and whatever lies higher is pressed down to where they have come. Both take 1.4 years, and never less than about a third of a second of watching. So nothing jumps, and the years look the same in both directions.
- **Up to six years a second the lamp stands at its hour.** From 26 years a second on no hour can be shown, so the light comes from the whole sky and nothing throws a shadow. In between, one goes over into the other.

**Cost.** Nothing. The years of a thing are read for each corner in any case.

## Into a thing

![The wall of a church, before it opens, while it opens, and open](look/wall.jpg)

Where the eye goes from a thing to what it is made of, the thing opens. A wall opens from its middle, block by block along its joints. Each block grows from its own middle to its edges, and shows how it was cut: its layers, its shells, its colour. The mortar is not cut, and stays as thin strips of the wall. Every pixel shows the one or the other, and never a blend of both.

**Cost.** The strokes and surfaces of the opened part. They are left out while it is closed.

## In space

![A cloud of gas falls in at speed. A disc at rest on paper. Planets gather at speed. The sheet grows dark again round the planets](look/space.jpg)

Space has no surfaces, so all of it is ink. No data holds a cloud. Where each parcel of gas is follows from its number and the time.

- **Speed is drawn by length.** A stroke of gas is the path that one parcel has taken over the last stretch of time. When time runs, the strokes grow longer by themselves. When it slows down they draw together again.
- **The longer the strokes, the fewer there are.** So a picture at speed has about as much ink as one at rest. No stroke goes much further than half way round, or a disc would look like a gramophone record.
- **The brush comes first and the pen goes over it.** 460 of the 9,600 strokes are broad and nearly dry, and leave streaks of the sheet free.
- **At rest a cloud hangs in threads,** and its strokes travel along them on the beat.
- **A young Sun turns the dark sheet to paper.** The paper spreads from it outward, in washes with firm edges, in the colours of a dawn. When the gas is gone, the sheet grows dark again.
- **A body** is a wash, an outline and rows that go round it. The wash lies a little away from the lamp, so that a sickle of the sheet stays free. On paper the outline is thick on the dark side, and on the dark sheet on the bright side.
- **Gas never crosses a body.** It stops 5 pixels before it.
- **The rays of a Sun are light and no thing.** They lie on the sheet, and do not turn with the view.
- **Seen from inside a system, stars are so far off that coming closer does not move them.** They turn with the view. Bright ones have four short points.
- **A galaxy** is drawn by the same strokes along its arms: blue where stars are young, gold in the middle where they are old, dark where dust lies.
- **On a globe the coast is the thickest stroke.** Blue strokes follow it out to sea, as on old maps. Rows of shade go round the ball toward the night, and dawn lies along it as washes. Ranges have a crest and strokes down their slopes. Everything grows thin where the ball turns away.

**Cost.** One pass. A cloud is 9,600 ribbons of 42 corners, 460 of them broad. A sky is 14,900 of them. Nothing is loaded for either but one small picture of blots, of 256 by 256 pixels. A globe is 33,806 strokes and a map of 4.5 MiB.

## A happening that has passed

![Something strikes the young Earth. Nine strokes spring out round it and are gone, and a small Moon stays](look/passed.jpg)

A happening that was over before an eye could see it gets a mark: nine strokes spring out round its place, and are gone. They begin 12 pixels off the thing and reach 54 to 72 pixels further. They are 5.6 pixels thick at the near end and 2.6 at the far one. The mark starts half a second before its date and ends half a second after it, at the pace in force. So it follows from the date and the pace alone, and is the same in both directions.

**Cost.** 9 strokes, and no data.

## The four marks

How sure a thing is can be seen from how it is drawn. The four marks differ in form, so they can be told apart by day, at night and without colour.

![A typical cottage in broken strokes, a crystal between four corners, a molecule of water with steps behind it, and a curve in pencil](look/marks-by-day.jpg)

![The same four at night](look/marks-by-night.jpg)

| What it is | How it is drawn | Cost |
|---|---|---|
| **A typical thing.** It is laid out by rule, because nobody knows what stood there | Its strokes are broken, and its washes half as strong. Pieces are 34 to 68 pixels long, with gaps of about 3. A gap keeps its place on the thing. As a piece doubles in length, a new gap opens in its middle. Of the strokes too short for a gap, one in five is left out | One bit for each stroke |
| **An example.** It stands for others of its kind | It is drawn firmly, and four open corners hold it, as they would hold a specimen on a sheet. They keep their size and are drawn once, for all that is shown | 8 strokes |
| **A slowed motion.** It goes faster in truth | Steps lie across the path behind it, one for each even step of its true time. The oldest are the shortest and faintest. Speed draws strokes out along a path, and slowness cuts the path into steps | 9 strokes for each thing that moves |
| **An idea that nobody has tested** | Only a pencil draws it. It goes over each stroke twice, and the two do not quite agree. It has no wash and no shade | Twice the strokes, each at most 1.9 pixels thick, and no surfaces |

The word for the mark can stand beside it, in the letters of the names: *Typical*, *An example*, *Slowed*, *Not tested*. Typical ground has a mark of its own, because it is no example: an example is a true one of its kind, and a typical house may never have stood.

## What it costs

All of this is counted on a software chip, for a screen of 2560 x 1600 and an inner picture of 1214 x 759. **None of it is a time.** The page that measures speed plays both films on a laptop, and gives the time of each pass ([measurements](measurements/README.md)).

| Pass of a town | What it does | Reads for each pixel |
|---|---|---|
| What the lamp sees | Every surface once more, from the lamp, into a picture 2,048 pixels on a side | None |
| Surfaces | Washes, the way each surface faces, which thing it is, and how near | 2 |
| Light | The colours of the sheet, once for the whole inner picture | 3, and 4 of what the lamp sees |
| Ink and paper | The sheet at the size of the screen, then the rows of shade on the ground, then the strokes | 2 for the sheet, 1 for a row, 5 for a stroke, and 6 for a stroke of shade |

The picture that the surfaces fill holds 16 bytes for each pixel: 4 for the wash, 4 for the way it faces, 4 for the thing, and 4 for how near it is. WebGPU counts the first three as 20 of the 32 bytes that it guarantees.

| Width of the view | Strokes handed over | Corners of them | Rows of shade on the ground | Triangles, over both passes | Reads of the last pass, for each pixel |
|---|---|---|---|---|---|
| 2,000 m | 27,695 | 222,904 | 4,104 | 632,282 | 3.3 |
| 957 m | 30,333 | 266,952 | 3,772 | 263,816 | 3.3 |
| 360 m | 18,879 | 188,226 | 8,085 | 100,536 | 3.2 |
| 185 m, the still | 29,451 | 286,140 | 8,602 | 71,956 | 3.8 |
| 100 m | 41,598 | 400,254 | 9,828 | 61,396 | 4.6 |
| 50 m | 24,016 | 236,438 | 9,828 | 41,743 | 3.9 |
| 8.5 m | 11,181 | 137,970 | 4,836 | 27,354 | 3.0 |

- **On the chip** the town holds 108.9 MiB. 44.7 of them are its 508,915 strokes, for all its history and 4 km of country round it.
- **On the line** its strokes take about 12 bytes each, packed one by one. That is up to 146 KiB for one tile, and a steady zoom has room for about 24 KB with all layers together. So the strokes of a dense town must be shared between houses of one model, or worked out in the worker from the model as its tile is unpacked. Part 1b of the plan owes that.
- **The hardest views for the ink** are 100 m, where strokes and rows lie on almost half of all pixels, and just inside 2,000 m, where a new level begins and 65,573 strokes are handed over. No picture of the film takes more.
- **The hardest view for the surfaces** is 2,000 m. Seven in ten of its triangles belong to crowns of leaves, which are only about eight pixels wide there. The engine draws what is so small from a coarser copy.

**Ink and names are drawn at the size of the screen.** The town can also be drawn small as a whole and then enlarged, which takes one pass more. The drawing still holds, but fine strokes grow faint and small names blur. It is what is left if a laptop cannot pay for the ink ([question 8](open-questions.md)).

![The same part of the town twice: with ink at the size of the screen, and drawn small and enlarged](look/sizes.jpg)

*On the left ink at the size of the screen, on the right all of it enlarged, pixel for pixel.*

## What has not been drawn yet

- The change from a mark to a built-up shape, and from that to blocks. Both follow the same rule on paper only.
- A town as dense as a city of today, and with towers.
- A coast, a desert, high mountains and snow at the fixed tilt. Seasons and weather.
- People who move. They stand still here, and only water moves on the beat.
- A thing of uneven shape that a person turns freely, such as a sample. Its outline changes with every turn, so it cannot be prepared.
- Any script but Latin capitals.

## How the rules are tested

Whether strokes hold still is not left to the eye. They are followed. The pen itself writes down where it draws the start, the middle and the end of 1,000 strokes of the town, in the code that draws them. Each place is worked out a second time from the town.

- **A stroke strays** by as much as it lies off its place, beside its own path, and by as much as it has slid along it since it was first seen. **It jumps** by as much as that changes from one picture to the next. A stroke that is still growing, or whose thing is still being built, has a cause and is left out.
- Through the whole film, 95% stray by at most 0.2 pixels, and none by more than 0.23. The limit is 0.5. The largest jump is 0.01, and the limit is 1. These are pixels of a picture 720 pixels high, and what is left is the waver of the hand.
- Strokes that are fixed to the screen on purpose are caught at once. After half a second of zoom one in twenty of them lies about 40 pixels off, or more.
- Tests also hold that the outline of a crown never has a hole, that the gaps of a typical stroke keep their places, and that both films run to their end.

What no test can say is whether it is beautiful. That is for the owner's eye ([gates](gates.md), "The owner's gates").
