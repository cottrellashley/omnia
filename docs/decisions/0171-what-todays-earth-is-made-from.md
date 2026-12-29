# D-0171: What today's Earth is made from, everywhere and in every century

- Date: 28 December 2026
- Status: accepted as the way to go. No source is chosen for good, because which licences are welcome is the owner's to say (N4). How doubt is shown is a proposal (question 36)
- Decided by: the agent that draws today's Earth
- Raised by: R44, "easy for us to then need to essentially BUILD an entire MAP of the earth on top of", R46 and R47

## Decision

**No place is built by hand.** What stands somewhere is a short list of facts from open maps, and one set of rules makes the rest of it, by where and when it stands. The trial made New York and Cusco in Peru with the same rules. Between the two it changed one list of numbers and names.

### The facts, and what stands in where one is missing

| What | Where it is known | Where it is not |
|---|---|---|
| Where a building stands, and its outline | Overture Maps, which joins OpenStreetMap with outlines that machines found in pictures from above. It has 2.5 billion buildings | Where the map of ground types says that a place is built up, a town is laid out by rule and marked as typical |
| How high it is | For about 8 buildings in 100 | The number of floors times the height of a floor. Then a second source, where its licence allows. Then a rule: by the area of the outline, by what stands round it, and by the way of building |
| Its roof and its colours | For fewer than 1 in 100 | The way of building, and one number for chance that belongs to the building |
| Roads, water, parks and rails | Overture Maps | Only what the satellite sees |
| How wide a road is | Seldom | Its class, and the way of building |
| How the ground lies | Where a survey measured the bare ground, that survey. In the United States it is the 3D Elevation Program of the U.S. Geological Survey, every 10 m | Copernicus GLO-30, every 30 m, for the whole Earth. It saw the tops of houses and of woods, and not the ground under them |
| What covers the ground | ESA WorldCover, every 10 m | The same |
| What colour the ground has | Copernicus Sentinel-2, every 10 m, over a summer without clouds | The colour that such ground has in such a climate |
| Trees | Meta's map of how high the leaves reach, every metre | Trees by rule, as many as the cover says |

**A fact beats a rule, always.** Each fact that is added later makes a place truer, and nothing else has to be changed.

### A building that is told in parts

A map gives one height for a building, and most often that is the height of its highest part. Of some it tells the parts as well, each with an outline and a height of its own, and with the height at which it begins. Drawn as they come, the Empire State Building vanishes in a slab 381 m high and as wide as its plot, and the top of a tower hangs in the air. So `tools/gather/parts.py` fits the two to each other.

- **Parts that cover most of an outline stand for it.** Six tenths of it are enough.
- **Otherwise the outline gives way** wherever a part says that the building is lower there. What a part says that the outline says too is left out.
- **Over 100 m, the parts are the towers.** Where they reach nearly as high as the building does, all the rest of the plot is what they stand on. It is as high as its lowest part says, or five floors.
- **What hangs is set on something.** A part goes down to what lies under it, or to the ground. An ornament, a thin plate, and a bridge between two towers stay where they are.

### A way of building

What differs from one part of the world to another is told by a way of building. It is a list of numbers and names, and no code. [D-0029](0029-the-laws-are-authored-once.md) says how one is chosen for a place. The trial showed what each has to hold:

- how high a floor is and how wide a bay, for homes, for shops, for offices and for halls,
- which roofs there are, for which sizes and shapes of outline, and how steep they are,
- the colours of walls, roofs, frames and doors, each with its share,
- which windows, cornices, stairs, balconies and shop fronts there are, and from when to when,
- what stands on a roof, in a yard and along a street, and which trees and cars.

Two are written for the trial: one for a city of North America, and one for a town in the Andes.

**The colour of the ground holds it all together.** What is made close by has the same average colour as what the satellite saw ([D-0170](0170-who-draws-what-on-the-way-down.md)). So a wrong list of colours shows at once.

### Earlier centuries

**The look is the same, and so are the rules.** Only the facts change.

- A building keeps the way of building of the year in which it began. So an old church stands unchanged in a new town (R46, D-0029).
- Old maps give outlines and streets, each from one date to another. Between two maps, and before the first, a rule lays out what must have been there: as many houses as the town had people, along the streets that are known. Those are marked as typical ([D-0009](0009-the-middle-of-the-zoom.md)).
- No satellite saw the ground of 1200. Its colour comes from its cover at the date and from its climate, by the colours that such ground has today.
- Where a coast ran, or a wood stood, is a fact with dates like any other.

How the facts of a region and a date become what stands there is told in [D-0182](0182-what-stood-here-before.md).

### How doubt is shown

**A real building with a guessed roof wears no mark. Whoever points at it is told what is known and what is guessed.** Only what a rule placed as a whole has the mark of a typical thing. This changes what a visitor sees, so it is the owner's to decide (question 36).

If every guess had the mark, nearly the whole Earth would be drawn in broken lines, and the mark would say nothing any more.

### What each source asks for

[sources.md](../sources.md), "Data that the trial of today's Earth used", lists each licence as its own page has it, and the line of credit that it wants. **Nothing is settled by that.** Three facts matter for the choice:

- Buildings and roads come under a licence that asks for the same again: whoever publishes a data base that was made from them has to offer that under the same licence. A picture only needs the credit.
- One source of heights, GlobalBuildingAtlas, forbids commercial use. It was not used.
- All the others ask for a credit, or for nothing. None of those that were used forbids to charge money or to show advertising.

No outside data goes into this repository until the owner has answered. *[D-0210](0210-a-map-that-is-free-to-take.md) has since changed that for New York.*

## Why

- **Cusco was the hard case.** Of the 75,178 buildings there, 39 have a known height. The town looks right as a town: low houses round yards, tiled roofs, and a square with its churches. A single house in it is a guess.
- **Facts are small.** All buildings of the Earth take 11 to 17 GB when they are packed for it, and a picture needs a tiny part of them. The visitor's machine makes the walls out of them ([D-0105](0105-buildings-on-pages.md)).
- **It is easy to go on from here,** which the owner asked for. A new city needs no work, if its way of building is written. A better source replaces a worse one, and the rules stay.

## What it gives up

- A place looks like its kind, and not like itself, wherever nobody has mapped more than outlines.
- Famous buildings come out as plain ones where the map has no parts of them. Each of those needs a model of its own. In a square of 41 km round lower Manhattan the map holds 21,784 such parts for 1.85 million buildings. Round Cusco it holds 6 for 75,178.
- **Under a dense city without a survey the ground comes out too high.** In the trial the rule that was to take the roofs away left the Financial District of New York up to 80 m too high. On the survey it stands right. In Cusco, a town of low houses, nothing of it shows in the picture.
- Whoever writes a way of building decides how a part of the world looks. That needs somebody who knows it.
- The sources have dates of their own. A house that was built last month is missing.

## What it changes

[sources.md](../sources.md): "Data that the trial of today's Earth used". [open-questions.md](../open-questions.md): N4 and question 36. [design.md](../design.md): "One surface, from orbit to a street". [requirements.md](../requirements.md): where R44 is answered.

## How it is tested

- One recipe with another way of building gives another town, and no line of code differs.
- The average colour of a square kilometre that is made by rule is held against the satellite's.
- A place that was not used for the trial is cooked without a change of the rules, and is looked at.
- `tools/gather/test_gather.py` builds a tower, a slab, a bridge and a roof on posts out of parts, and asks what stands where. On the map of New York the rules change 370 buildings. Midtown, Wall Street and Queens were looked at in pictures.
