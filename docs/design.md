# Omnia engine: the design

[Omnia is the vision](why-omnia.md). This document describes the engine that supports it. It includes both working mechanisms and design targets. Check [what works today](handoff/knowledge.md#what-works-today) and [status](status.md) before assuming an interface exists. Speed limits remain proposals until the measure laptops have run.

Omnia needs a map engine for space, scale and time, and not a general 3D engine. A person only zooms, turns two angles and moves the date, and only certain things can be at the centre. Under those two facts the whole block can be drawn by four stages that share one loader, one clock and one look. At most two things are drawn in detail at once, and a person can still zoom from the Planck length to the whole universe at any date and at any pace.

The engine knows kinds of things and keeps individual subjects in content. It tells the site what is in view and accepts actions. The site connects the universe to knowledge Views, the reader and Stories. A visitor can explore an abstract idea without opening a particular world view.

Its main reference is [OpenSpace](https://github.com/OpenSpace/OpenSpace), which takes a person from the ground of a planet to the edge of the known universe on a desktop (R42). Omnia takes over its strongest parts and is still an engine of its own, because a browser cannot run OpenSpace, and because it has neither the ages since the Bang nor anything below the ground. Decision note [D-0094](decisions/0094-openspace-is-the-main-reference.md) holds the ways against each other, and names the file of OpenSpace for each part.

Its true size is four stages, about fifteen drawing paths, ten sorts of crossing in scale and five in time. The tables in this page list them.

This page is the authority for how the engine is built. [requirements.md](requirements.md) outranks it. [plan.md](plan.md), [gates.md](gates.md) and [limits.md](limits.md) follow it, and [decisions/](decisions/README.md) records each change to it. The words it uses are in [glossary.md](glossary.md).

## The picture, with six refinements

The owner's picture holds. It is a tree of things to centre on, and it grows as time runs. A person can zoom at any date, and move the date at any scale. Six points make it exact enough to build.

| The picture | Refinement | Why |
|---|---|---|
| At the Bang, only the Bang can be at the centre | The root is our part of the universe. It is there at every date, and it grows. The Bang happened everywhere and has no middle | There is then something true to centre on at every date, and its recipe gives its size by date ([D-0143](decisions/0143-how-a-thing-grows.md)) |
| The first star becomes the black hole at the middle of the galaxy | Centre on the young galaxy. A first star that dies into a black hole can be shown as an example, and is marked as one (assumed: question 18) | How that black hole began is not known, and the block claims nothing that no source holds |
| Zooming in on a place enters a node | There are two ways in. Zooming deepens what is at the centre, on the same surface. A click chooses another thing, and zooming in then heads for it | The Earth from orbit down to a street is then one surface with no join. A join there is where the picture of the trial broke |
| A tree of nodes | A tree of particular things, with the same few insides hung under all of them: rock, water, air, a cell, a molecule, an atom. The tree says what can be chosen. A separate record says what became of the matter, because things collide, merge and split | This is what makes "always down to the Planck length" possible to build, and possible to check |
| The date can be moved at any scale | The chosen thing stays chosen. Where it does not exist at the date, the view shows what it came from, or what lies round it, with the chosen thing marked as not there yet, or as gone. The width and the date do not move | Going back to before the Earth formed then has an answer, and coming forward again finds the Earth |
| Space is so empty that a node matters only from close by | The zoom crosses an equal number of powers of ten each second. On a guided journey it may glide faster through empty powers of ten, and slow where there is something to see. A speed that a person has set is never changed | About six powers of ten lie between the Solar System and the Earth, nearly all of them empty |

The tree has eight levels. The table shows from when each can be at the centre.

| Level | Can be at the centre from | What it is, through time |
|---|---|---|
| Our part of the universe | The Bang | Our part of it, growing |
| A galaxy | The first stars | Gas gathers, then stars |
| The Solar System | The cloud of the Sun | A cloud, then a disc, then planets |
| The Earth | The planets form | Molten, then seas, then life |
| A town | The last few thousand years | Towns appear, change and vanish |
| A living thing (tissue, then cells) | The first life | Microbes, plants, animals |
| A material (grains, then crystals) | The first stars | Dust and ice, then rock, water and air |
| Matter (to the Planck length) | The Bang | Plasma, then atoms, then molecules |

The tree grows downward as time runs, and matter is always underneath.

Reading along a row shows from when a thing can be at the centre. At any date, the rows that have begun show how far a person can zoom, and matter is always the last of them.

Under a town the tree forks by what a thing is: alive, or a material. Each has its own insides, and both rest on the same molecules and atoms.

Far out, a thing appears once and stays. Near the human scale lives are short, because towns and what stands in them come and go.

## How a person moves

Four controls work the same everywhere, and nothing else moves the view.

**A release may limit the way in** ([D-0284](decisions/0284-when-the-way-in-opens.md)). Before the start of the thing named by `whole until`, the camera follows the whole. A visitor can turn, move time and [zoom within that view](decisions/0296-zoom-within-the-whole.md). The engine supplies the available widths on each date in `Shown.wholeRuler`. Once the way in opens, an automatic zoom follows the route home as far as it is open. [A wide view keeps its share of the growing whole](decisions/0292-the-sky-through-a-birth.md) while the destination waits. A closer request waits while the visitor inspects the whole. A drag keeps the time line it began on until the visitor lets go. A visit keeps its requested destination aside across this interval. The release can also give kinds of body that always stay distant. Their light and their motion still belong to the picture. A release can give `branch swarms` whose named children each open at their own start. A saved link keeps a waiting destination separate from what is visible. A former link to a distant body can reopen on its enclosing system ([D-0289](decisions/0289-sharing-a-waiting-destination.md)).

| Control | What it does |
|---|---|
| Zoom | Changes the width in view, on whatever is chosen. Going in deepens it and heads for it. Going out shows what lies round it. The chosen thing stays chosen, so zooming back in returns to it. From the whole globe on, the wheel goes to what the pointer is on, and that stays under it ([D-0217](decisions/0217-the-wheel-goes-where-the-pointer-is.md)). A pointer that has rested since the globe was far off points at nothing. It stops at the two ends that the ruler has on the date. A click on the ruler flies to the width that it names |
| Drag | Turns the eye by two angles, and what faces the eye goes with the hand. Among the stars it turns the whole picture. Round a planet it turns the globe. Both turn by one whole turn while the hand goes one width of the picture. Close to the ground it slides the ground along, as far as the hand goes |
| Click | Picks a thing, and changes nothing else. It gets a ring and its name, and the view stays about what it was about. The first step in then goes to the picked thing. "Fly here" takes the eye to it at once. In a town, a click on a wall, a roof or a street flies there, because those have no name ([D-0216](decisions/0216-a-click-on-a-wall-flies-there.md)). Two clicks come closer to what they hit |
| The line of time | Moves the date, at any scale. One date holds for everything, and moving it never changes what is chosen. Nor does it change the width, but for a view of most of the universe, which goes along as that grows ([D-0192](decisions/0192-the-ruler-ends-where-the-whole-does.md)). It stops at the start of the release and at its present |

Moving is to feel as it does in [Cosmoscope](https://www.cosmoscope.space) (R37). Decision note [D-0091](decisions/0091-how-moving-feels.md) gives the rules and the reasons.

- **Everything glides.** What a hand asks for is added to what is still to go, and each picture goes a part of that. After 0.2 s 63% of it is done, and after 1 s more than 99%. It ends exactly where the hand asked, at any number of pictures a second.
- **The first step in chooses what was picked.** Where the picked thing lies no more than 16 times as far from the eye as the middle of the picture, it is chosen as the zoom sets off, and comes to the middle on the way in. Something further off waits for "Fly here". Where nothing is picked, a zoom into a system comes to the ball in its middle. Where none lies there, as in our galaxy and in the whole universe, it leads home: to the place into which the first view leads, which is New York ([D-0245](decisions/0245-a-zoom-in-from-the-whole-leads-home.md)). A list, a search and an agent may choose a thing at once.
- **A place on the ground opens by itself.** While the middle of the picture lies in a town, what lies in the town comes out as if somebody had chosen it ([D-0098](decisions/0098-a-town-opens-by-itself.md)). Nothing is chosen by that. So the picture never slides to the middle of a town while somebody aims at one of its streets.
- **A flight is a zoom and a turn that the engine does for the person.** In space the eye first turns to the thing, and then flies straight to it, as in Cosmoscope. It has that in the middle of the picture all the way, and goes round the thing that it leaves where that stands between the two. From close over a ground it rises first, and turns while it still does. No straight way leads between two things that lie close together, or go round so fast that they are shown standing still. There the eye goes out until the two are only marks in the picture of what lies round both, and the view goes over from the one to the other, which nobody can see. Then it goes in. So any two things will do, however far apart they lie and however fast they go round. A flight leaves and arrives by equal shares of the distance. The eye comes round on the way, and arrives 5.2 radii from the middle of a ball, over the lit side. Time goes on at the pace that was set (R43), and the way follows both things to where they are at the date. Any input but a pick or a new pace ends the flight, and the person goes on from the very picture that they see. A flight to a spot in the picture goes straight in, and what lies there on the ground comes to the middle meanwhile.

What can be chosen depends on the date. The tree at a date is read from the block like everything else, and a thing is on it from its birth to its end. When a person stays at the scale of the galaxy and runs time, the Sun and its planets appear as marks at their dates. Nothing of theirs is loaded until one of them is chosen. Its first page then comes at once, and the rest when it is close.

Where the chosen thing is at the date is worked out from the block, and is called the pin. In space the pin follows a body. On a surface it follows a place, and a place rides its rock through deep time unless the person asks for latitude and longitude (assumed: question 4). A town brings its own plate. Where a planet itself is chosen, the pin takes up the place under the eye as the date starts to move, with the plate that carries that place. It lets go of both at the next click, drag or zoom over the join. Following one piece of matter through time is offered only where a source can trace it.

Far out, the middle of the picture is the middle of what lies round the chosen thing, and the chosen thing is marked. On the way in the middle slides to the pin, by the width alone: between 8 times and 1 times the distance between the two, so that the picture seems to zoom toward one place and never swings aside ([D-0223](decisions/0223-the-middle-glides-over.md)). Where one goes outward as the other grows, the furthest that it ever lies counts, so no picture slides because something grew. What lies round a thing is never behind it on that way, so once a thing is in the middle, nothing further out moves the picture. A click changes what the view is on its way to, and leaves the picture as it is. How the two differ is held in the view, and wears off as the width changes. At a 16th of the width of the click it is gone, and at 16 times that width as well. Until then what was chosen keeps its place in the picture while time runs. A drag on the way goes on counting from the width of the click, so a hand that trembles does not hold the way in back. A drag among the stars can leave a turn over in the same way. What was chosen before the click stays in detail, and wears off by the same widths, so nothing that was seen goes at once ([D-0025](decisions/0025-what-a-click-keeps-and-what-a-plan-holds.md)). On the ground, a chosen thing that a drag slides out of the picture is let go, and its body becomes the chosen thing. One that was not in the picture before is not let go. Decision notes [D-0041](decisions/0041-the-middle-of-the-picture.md), [D-0044](decisions/0044-where-two-rules-of-a-view-meet.md) and [D-0047](decisions/0047-a-drag-and-the-place-under-the-eye.md) give the rules.

The zoom crosses an equal number of powers of ten each second. On a journey each leg has a speed of its own, so its author can go faster through empty stretches. A speed, a pace or a date that a person has set is never changed for them. Only a run that comes to the start of the release or to its present is over there, and the pace is then zero.

The pace has named steps: a second, a minute, an hour, a day, a week, a month and a year in each second of watching, then by tens up to 100 million years, each backward as well. On the first day of all there are three shorter ones: a nanosecond, a microsecond and a millisecond. A new pace comes in over a second, so the date never jerks. The light swings over to its new hour beside that, in half a second at most ([D-0232](decisions/0232-another-pace-comes-in-by-and-by.md)). Into the present and the first instant time slows down over two. Each thing can carry a flow of time of its own, which is a short list of dates with a pace at each (R41). So the first instants after the Bang go by slowly, and the ages after them faster and faster. It is the flow of the narrowest thing that the picture has begun to go into, and on a zoom from one to another the pace goes over by and by. A flow can also say how slowly time runs from close by, so over the Earth a day passes in seconds, and in a street the traffic can be followed ([D-0231](decisions/0231-the-closer-the-slower.md)). It holds until a person sets a pace, and from then on theirs counts ([D-0027](decisions/0027-each-thing-has-a-flow-of-time.md)).

A journey shows each of its stops as its author saw it. On the leg between two of them, the width goes through equal numbers of doublings in equal shares of the leg, and the date through equal stretches of time. The way is told outward from the closer stop, as for a person who only zooms and lets time run. What sets the picture of the wider stop apart from that wears off evenly on the way in. The picture never jumps on a leg, and a person who takes over goes on from what they see. A leg between two things that are never in one picture flies through all that lies between, so an author goes out until both are seen, and in again. Decision note [D-0050](decisions/0050-what-a-journey-shows-between-two-stops.md) gives the rule.

## The view

A view is the whole state of where a person is. Links, photographs, saved plans, the stops of a story, the journeys of the rig and the test of three routes are all values of this one type. Decision note [D-0002](decisions/0002-the-view.md) gives the reasons.

| A view holds | What it is |
|---|---|
| The release | Which release of the block the view was made in |
| What is chosen | The id of one thing in the tree |
| What is picked | The thing that was clicked and is not chosen yet, or none |
| What the pin follows | A body, a place, or a traced piece of matter. For a place, the plate that carries it, or none. And which substance on the line of sight the pin lands on: by default the first that hides what is behind it |
| The angles | One pair for each frame on the path: the stars, the ground of a body, a sample. The pair of the frame in front steers the picture, and the others are kept. Beside the pair of the ground stands how high that place lies, where it does not lie on the ball |
| What a click or a drag left over | How the picture still differs from the one that the rest of the view gives. Most views hold none of it |
| What a click has kept | The thing that was chosen before, while it stays in detail. Most views hold none |
| The width | The length of the short side of the picture, in metres, measured in the middle of the picture. Over a ball that is where the line of sight meets it, on the side that faces the eye. Over a chosen thing on the ground it is at the height of that thing, and over a place at the height that the view gives it |
| The date | An exact date |
| The pace | How much of the block's time passes in one second of watching, where somebody has set it. Zero for a still. Otherwise a word, by which time runs by the flow of what is shown, on or back |
| The layers | Which layers are shown beside those that always are: sets of data, filters on them, and what a map shows only when asked, such as borders |
| The marks | Which things are marked, and in which named style |

A link is a view with the pace at zero. The same view is always written as the same link. An opened link is held against the release before anything is shown: its width lies on the ruler, its date lies between the start and the present, and the release has the things, the ground, the plate and the layers that it asks for. Where that is not so, the first view opens, and the page says in plain words what was wrong with the link (assumed: question 28). A link to a wider picture than its date has opens at the end that the ruler has then. Decision note [D-0043](decisions/0043-an-opened-link-fits-its-release.md) says what shows each fault.

A window is the size of the picture in pixels, the quality in force, and the phase of the beat that specimens and gentle loops move on. A picture follows from a view and a window, and from nothing else. That is promised only of a settled picture: one for which everything it needs has arrived. A live picture may be coarser than a settled one, and never shows another date. So any view can be opened directly, and drawn again in a test.

The site can put a [tracking choice](decisions/0285-earth-continuity.md) beside the view in its address, as it does with a theme. The choice governs the next movement. The view still records the actual pin. For example, an ocean point without a mapped plate can be shared with land tracking selected.

### Three frames

The two angles have to be measured against something, and it differs by stage.

| Frame | Used by | What holds still | What the two angles are |
|---|---|---|---|
| The stars | Deep space and System | The stars. Bodies turn and move | The side from which the centre is seen |
| The ground | Surface | The ground of the body. The sky and the light move | The place under the middle of the picture |
| The sample | Specimen | The sample | The turn of the sample |

A pair of angles is a longitude and a latitude: the side from which the middle is seen. The top of the picture lies the way that latitude grows. The pairs of the stars and of the ground are counted along the axes of the chosen thing, or of the body that it lies on, so between those two only the longitude changes. With the ground in front, the eye stands over the place under the middle of the picture. That is the place that the ground pair names, or the chosen thing's own place where the pin follows a thing on the ground. After a click it goes from the one to the other. Once the ground has begun to rise, a click and a drag also set how high the place lies, so nothing slides on the way in from there ([D-0205](decisions/0205-a-view-keeps-how-high-its-place-lies.md)). Where a plate carries the place, the ground pair says where it lies when that plate has turned by 0, as the outlines of a map do ([D-0047](decisions/0047-a-drag-and-the-place-under-the-eye.md)). Decision note [D-0017](decisions/0017-places-up-and-tiles.md) says how the axes lie, and [D-0040](decisions/0040-what-is-in-front-and-what-stands-in.md) which frame is in front.

Each centre's recipe says whether its frame turns, about which axis and how fast, and which way is up. It gives the time of one turn against the stars, or the day from noon to noon. Either may change with the date, and so may an orbit ([D-0147](decisions/0147-what-goes-round-by-keys.md)). An orbit is a circle or an ellipse ([D-0148](decisions/0148-an-orbit-may-be-stretched.md)). It counts the lean of its up from the axes of what it lies in, or from its own orbit ([D-0141](decisions/0141-days-zeros-and-leans.md)). Round a planet the ground must hold still: at the equator the ground moves at 465 m/s, and would cross a view of 54 m in 0.12 s of the block's time. Among the planets the stars must hold still, or the whole system would swing round once a day.

Six rules join the frames.

1. **One frame is in front.** Which one follows from what is chosen, the date and the width, and from nothing of the window. Its pair of angles sets the eye.
2. **Crossing a join converts.** The pair of the frame that comes in front is set from the eye as it stands, so the picture does not jump. That is so where the width passes the stated width of a crossing, and where the date gives a chosen body its ground, takes it away, or puts the ground of another body in its place. Between the stars and the ground the conversion depends on the date. Something on the ground is seen from straight above its own place, so there the eye cannot stay as it stands. Where such a thing is chosen, or stands in, the date converts nothing, and both pairs wait for the way back ([D-0044](decisions/0044-where-two-rules-of-a-view-meet.md)). As its ground comes or goes, the eye goes over to it, or back, in the time that the body takes for the change ([D-0048](decisions/0048-how-a-ball-changes-with-time.md)). Where a view gives no pair for the ground in front, the one that follows from the stars is written down before the date moves.
3. **The join between the stars and the ground lies at a width of 45 radii of the body.** Its disc is then 32 pixels across in a picture 720 pixels high. That number is a proposal. Inside that width the ground holds still. At that width and outside it, the stars hold still and the body turns. While a body goes from one phase to the next, the smaller of its two joins counts. Where something on the ground is chosen, it is the larger one. Where the ground itself comes or goes in that time, a chosen body has it in front from the width on at which the eye begins to lean back, so that the eye has the time to do so ([D-0101](decisions/0101-how-the-eye-leans-and-which-way-is-up.md)).
4. **A return without a zoom restores.** Coming out of a sample returns to the place that was kept. A chosen thing that exists again, after the date left its life, is seen from the same side as before. So another date and back gives the same picture.
5. **A locked angle is freed by the width alone.** The tilt turns between two stated widths. The free turn of a sample counts for nothing at the join and for everything one stated step inside. Going out retraces coming in.
6. **Up turns on the way in.** While the chosen thing is only a mark in the picture of what lies round it, up is that of what lies round it, so a click turns nothing. On the way in, up turns to that of the chosen thing, or of what stands in for it, by the width alone. It turns the shorter way round, and a drag never changes over which way that is. It starts together with the middle, and takes eight doublings, so it goes gently. It is done at a 32nd of the distance to what lies round the thing, or at 45 radii of the ball where those are more. So it is done before the ground comes in front (assumed: question 26). Decision note [D-0024](decisions/0024-what-shows-on-the-way-in.md) has the numbers.

Zooming in from far away therefore arrives over whatever part of a body faces the eye at that date, unless a thing on the body was chosen. At the join between the stars and the ground the picture is the same on both sides, and what moves changes when time runs. Whether that change is seen at a fast pace is judged on the first crossing, in part 1a of the plan.

### Depth in space

In space the eye stands at a place, and sees in perspective. A far moon is smaller than a near one, it passes in front of its planet and behind it, and the stars stand behind them all. Near a ground the view is flat, which means parallel. Decision note [D-0090](decisions/0090-space-is-seen-in-perspective.md) gives the reasons.

- **One number says how much perspective a picture has.** It says how many widths more the picture takes in for each width that one goes further off. A point is drawn at `[right, up] / (1 - perspective * toward)`, with all three counted in widths from the middle of the picture. In space it is 0.83, which is 45 degrees over the short side. At 0 the same formula gives the flat view.
- **The view flattens on the way in to a ball,** between a width of 0.3 and of 0.1 radii: for the Earth between 1,900 and 640 km. There a globe fills the picture, so no sky is left to show it. What is no ball, and lies on none, keeps its perspective at every width. A specimen has a perspective of its own, 45 degrees as in space. It comes in on the way out of the surface that the specimen is cut from ([D-0112](decisions/0112-the-way-into-a-specimen.md)).
- **The width holds for the middle of the picture.** What lies further off is seen at a larger width, and what lies nearer at a smaller one. Each rule by a width takes the width at the thing that it speaks of. That is the width of a view which looks straight at the thing from where the eye is now, so turning the picture changes none of them.
- **When another thing is chosen, the width is measured anew at that thing,** and the picture stays as it is. From then on each step of the zoom brings the eye the same share closer to it. What a click leaves over also says how deep the picture was and how wide, and both wear off with the rest.
- **What stands in front hides what lies behind it, and goes clear when the eye would fly into it.** In space a body shows whole while the eye is more than 6 of its radii from its middle, and is gone at 1.5, where the way of the eye goes through it. In a flat view the height counts, as [D-0081](decisions/0081-what-stands-in-front-and-behind.md) has it: whole up to one width of the picture, and gone from four. As the view flattens, the one rule comes in as the other goes. Its shadow and its light stay (assumed: question 32).
- **The stars are drawn at their true places.** Inside a system their directions are as good as fixed, so a parent gives its child the sky as directions.

### When the date stands still

At a still date the picture is a still, except for what moves on the beat: specimens in their prepared loops, and gentle loops of water and of people, each marked as a loop (assumed: question 10). The engine draws a picture that stands anew for as long as something in it moves on the beat: 12 times a second for water, and with every picture for specimens. Where nothing does, nothing is drawn, and the picture that stands stays. The beat waits for a visitor whose system asks for less motion, and at rest on a chip that has no time for all the pixels ([D-0177](decisions/0177-water-moves-on-the-beat.md)). A photograph in a test is taken at phase zero of the beat.

## Exact time and the line of time

Time is kept exact everywhere except on the chip. Decision notes [D-0003](decisions/0003-exact-time.md) and [D-0015](decisions/0015-exact-time-in-words-and-numbers.md) give the reasons.

- **A date is two whole numbers.** A day number, and the nanoseconds since the start of that day. A day is exactly 86,400 seconds of uniform time. Where day 0 falls is data of the release, and for our world it starts at 00:00 on 1 January 2000. Both numbers are exact in a plain JavaScript number, for all 13.8 billion years. In the first instants of something a date goes on after the point, down to 10^-54 of a second ([D-0031](decisions/0031-time-finer-than-a-nanosecond.md)).
- **A happening may carry a finer clock.** It has a name, the length of its tick, and the date on the main line where its tick 0 falls. The first instants after the Bang and the hours of a collision are kept this way. A tick is a date like any other. It is exact to the finest step in the first thousandth of a second, and rounded down to the nanosecond after that. Where the place of tick 0 is uncertain, the view shows both facts: the exact time inside the happening, and the doubt of the year.
- **A recipe may give a date as loosely as its source does.** A year, a year with a doubt, a span. The cook turns each into one exact date for deciding what is there, and keeps the doubt beside it as evidence. A bare year becomes the middle of that year, and a span becomes its own middle where the recipe gives no best date. The doubt reaches both ends of what the source says.
- **A release names its present instant.** Nothing in the block is later, and a link saved at "now" holds the date itself.
- **Whether a thing is there is settled exactly, before anything is blended.** An entry is there or not there at an exact tick: there from its first, and gone at the one where it ends.
- **The chip gets no dates.** A page lists the dates that it speaks of, exactly and in order. These are its notches, and what it holds names a date by the count of its notch. The brain hands over the notch that the date has reached, and for a blend the share that is gone between two keys. So the chip compares small whole numbers, and nothing is refused or rounded. One 32-bit number for the age of the universe could not tell apart two dates less than 1,024 years from each other ([D-0022](decisions/0022-notches-and-addresses.md)).

A release names the calendar that shows its dates. The first is the Gregorian calendar, carried back before its invention, with a year 0. It writes the year first, as in `0120-03-09 14:30:05.25`. Leap seconds are not modelled.

### The line of time

Scale has a fixed ruler with both ends defined. Time needs the same care, because a plain slider of 1,000 pixels over 13.8 billion years gives 13.8 million years to each pixel.

- **The line is drawn by the page,** from what the engine tells. It is a control, and no part of the picture.
- **It is the line of the thing in front.** It goes over the life of that thing, so the zoom is also the window on time: over the whole universe it begins with the Bang, and over the Earth with the Earth ([D-0096](decisions/0096-what-stands-round-the-picture.md)). When the picture goes over to another thing, that one's line comes, and the date stays.
- **It gives each second of watching the same room.** With the same room for each year, the first second after the Bang has none. By the flow of a thing, every stretch of its life gets as much room as it takes to watch ([D-0027](decisions/0027-each-thing-has-a-flow-of-time.md)). Today alone gets less. It runs by the hour or by the day, and would take the room of all the ages before it. So it has a sixteenth of the line at most ([D-0230](decisions/0230-today-runs-at-its-own-pace.md)).
- **An exact date can be typed.**
- **A date picked by hand shows daylight.** A pixel of the line can hold millions of years, so no hand can pick an hour there. The view goes to the date near by that is lit as time at speed is: the same afternoon on each. So it is with a moment picked by its name, as far as its date is in doubt ([D-0234](decisions/0234-a-picked-date-shows-daylight.md)). Whoever flies to a town out of the search comes there on such an afternoon as well, wherever the eye stood before ([D-0268](decisions/0268-towns-can-be-looked-for.md)).
- **The pace runs from a still, through one second a second, to a proposed top** that crosses the whole line in about a minute: about 230 million years a second.
- **It names what took place, by rank,** and round dates where there is room left. What took place in the thing itself goes before what took place round it. What has no room for its name is a mark, and shows it while a hand is on it. A click on either goes there, and time stands still. Beside the date the page says what goes on, or has just passed ([D-0220](decisions/0220-what-took-place-stands-on-the-line-of-time.md)).

## When time runs too fast to show

A picture shows the time it covers. At a slow pace that is an instant. When the date races, each thing shows a look made for speed, and it sharpens again as the pace drops. Decision note [D-0004](decisions/0004-fast-time.md) gives the reasons.

At a million years a second, one picture at 60 a second covers about 17,000 years. A disc of gas that turns once in a few years has turned thousands of times in that span, so no single instant is right. Choosing one makes the disc flicker, or seem to turn backwards.

| The time one picture covers | What is drawn |
|---|---|
| Far less than the thing's own rhythm | The thing as it is at that instant |
| About as long as its rhythm, or longer | Its look for speed. An orbit becomes a ring, a turning disc long strokes along its way round, day and night one afternoon, a crowd its paths |
| Longer than a whole happening | A mark at its moment, and a tick on the line of time |

Six rules govern it.

1. **Each kind has a look for speed, made by rule from what the cook knows.** A track becomes a ring, brighter where the thing dwells. A turning thing becomes its average about its axis. Many small changes become the summary of the level above. A recipe may give a look of its own instead, such as the long strokes of the Sun's cloud ([look.md](look.md), "In space"). The look for speed is a designed stand-in. It never shows light where none could be seen, and it is not promised to equal the true average (assumed: question 2).
2. **What repeats is worked out and never sent.** Orbits, spins, days and seasons state their rhythm, or the cook works it out. The engine compares the rhythm with the pace.
3. **What does not repeat is read at a level in time that the line can bring.** The cook keeps coarser levels in time as it keeps coarser tiles in space. The level read is the finest whose keys are no shorter than the time one picture covers, at 60 pictures a second or fewer, and which the line can bring at this pace. The layers of a picture share the whole line, and the lightest comes first ([D-0161](decisions/0161-the-layers-share-the-whole-line.md)). Between keys the chip blends. A coarser level leaves dates out, so there what grows may cover a whole tile from one key to the next, and all of it changes at once ([D-0187](decisions/0187-what-grows-may-cover-a-tile-at-once.md)). In a layer that blends that may happen at every level: an edge goes over evenly into one that lies close to it at the next key, and what has none near it comes or goes halfway ([D-0188](decisions/0188-a-layer-that-blends.md)).
4. **False motion is faded before it can lie.** Motion keeps its strength up to 0.3 of the pictures shown each second, and is gone above 0.5. At 60 pictures a second that is 18 and 30 cycles. What goes round in space has changed its look long before that.
5. **Nothing flashes.** A change of brightness over more than a quarter of the picture is faded into its average from 2 cycles a second, and is gone by 3. For a person whose system asks for reduced motion, this holds at any size.
6. **A drag goes through still pictures in one light, and a jump starts afresh.** While the date is dragged, each picture stands on a date that is lit as at speed, so nothing flickers. A click on the line of time, an opened link and a stop of a story that is opened by itself are jumps, and a jump averages nothing. On a leg of a journey the date runs, at the pace that the leg gives it.

**What a view is about stands still at speed, and what goes round beside it becomes a ring** ([D-0190](decisions/0190-one-hour-and-one-day-at-speed.md)). So a picture at speed is like one of a time-lapse that is taken at the same hour of every day.

- Day and night go over the ground under the eye up to one round a second. By 1.5 rounds the lamp has come to a stand, and it is one afternoon there at any speed. That hour comes and goes with the ground, by the width and by the date.
- By the same two numbers, the body and all that it lies in come to a stand on their ways round. The light then stands over the equator, so no pole is dark.
- Whatever goes round beside it becomes an even ring between 3 and 9 rounds a second. The ring gives as much light in all as the trail did.
- The sky behind the globe stays as bright all day, from a day in 30 s of watching on. At rest the stars come out behind its night side, as they do for an eye that has got used to the dark. No eye does that in a few seconds, and the sky would flare up once in every night ([D-0252](decisions/0252-the-sky-stays-as-bright-while-days-go-by.md)).
- Nothing jumps on the way there. When a person stops time, the date goes on to the nearest one at which a picture at rest looks the same.
- When time starts or another pace is set, all of this goes over from how it was to how it is to be, by the shorter way and in half a second at most. The date keeps the slower of the two paces meanwhile, because at any pace between them it would flicker ([D-0232](decisions/0232-another-pace-comes-in-by-and-by.md)).

A mark for a passed happening is shown while the date is within half a second of watching of it, at the pace in force. So it follows from the date and the pace, and from no history. The happening is also told to the page, so that the Spotlight can offer to go back and watch it.

Where the motion itself is the subject, as with molecules, a recipe may ask for a slowed example instead, marked as slowed while the line of time shows the true date.

While time races, nothing finer in time than one picture is sent for. When the pace drops, the finer keys arrive and the picture sharpens, as tiles do in space.

## Four stages draw everything

A stage is a small program that draws one kind of centre. Four are planned, and they share everything behind them: one loader, one clock and one look.

| Stage | At the centre | The two angles | Drawn from | Kept cheap by |
|---|---|---|---|---|
| Deep space | Our part of the universe, a galaxy | Turn it, against the stars | Swarms of points, clouds of gas, lines | Nothing has a surface. Everything is a point or a cloud |
| System | A star with its planets, a planet with its moons, the middle of a galaxy | Turn it, against the stars | Bodies as small balls on their tracks, a disc of gas, orbits as lines, prepared happenings | A handful of bodies. Each stays a mark until it is the centre |
| Surface | One body that can be mapped: the Earth, the Moon, a planet, a neutron star, a star seen as a globe | From far away, turn the globe. Close in, slide the ground under one fixed tilt. Both against the ground | Tiles of a sphere at one level: maps from far away, and heights, cover and props close in | One level of tiles for a picture. Close in one scale on the screen, no horizon, and one side of every thing |
| Specimen | A sample of matter: a material, a cell, a molecule, an atom, a nucleus | Turn the sample | A few dozen kinds, each made once with great care | A sample is small, has an edge, and serves everywhere |

Every stage fills the same picture: which thing is under each pixel, how far away it is, which way it faces, what it is made of and what light it gives. Where on the thing the pixel lies follows from these. The mark of a thing that can be chosen fills an area that is large enough to hit. Gas, glass and points of light add what they give and what they let through, in order of depth. Light, tone and ink are then worked once, the same for all four. That shared half is what makes a galaxy and a street look like parts of one world.

A dated body phase may launch [hot material](decisions/0291-impact-and-transfer.md). The system stage draws the returning rock, escaping spray and collecting arm in the same depth and light as the bodies. Their paths follow the phase date in a frame fixed against the stars. Turning the eye or seeking to an earlier date changes no particle's identity.

A body gets a surface of tiles only once it has a stable one. Each phase in its recipe says whether that is so. In the hours after a collision it is drawn from its prepared happening, on the System stage. A star and a gas giant have no ground to stand on, and count as stable once they have settled. Their far levels can still be maps on a globe, where a source gives them, and they have no near levels: below the last map, the recipe says what fills the widths down to a first sample of gas or plasma. A black hole has no surface at all. It is drawn by the System stage as a body with a look of its own, and it bends the light of what lies behind it, which gets limits of its own before milestone 3.

Lamps are data. Which bodies light a place, and from where, is read from the block. Nothing in the engine assumes one Sun. From far away, everything that shines in one thing is one lamp in its middle, with the light of them all ([D-0028](decisions/0028-a-thing-between-two-others.md)).

### Kinds against stages

A kind can be drawn in more than one stage, and some stages share one path on the chip. The last column counts the paths. This is the count to plan by: about fifteen. It is corrected as each is built.

| Kind | Deep space | System | Surface, far | Surface, near | Specimen | Paths |
|---|---|---|---|---|---|---|
| Map on a globe | | | yes | | | 1, shared with Ground |
| Ground | | | | yes | | the same path |
| Prop | | | | yes | | 1 |
| Body | as a mark | yes | | | | 1 |
| Swarm | yes | yes | | yes | | 3 |
| Catalogue | yes | | | | | the path of a swarm in Deep space |
| Cloud | yes | yes | yes | | | 3 |
| Lines | yes | yes | yes | yes | | 3, one for Deep space and System together |
| Clip | | through its parts | through its parts | | | 0 |
| Specimen | | | | | yes | 1 |
| Set of data | | | yes | yes | | 2 |

In Deep space a luminous disc can give an [assembly history](decisions/0290-a-disc-gathers.md). Its seed and date put part of the light into groups on inclined paths. Their debris settles back into the same disc. Dust in front of stars absorbs their light in both the glow and the points. A catalogue keeps its observed brightness.

Whether the three stages that turn freely are one program with three settings is decided in part 1b, when the Specimen stage is built ([D-0012](decisions/0012-simplifications.md)).

## One surface, from orbit to a street

An application can opt a pictured globe into [a height survey](decisions/0281-height-surveys.md). Its registered tile reader supplies an additional shading field in metres. The wide view and the close cover consult the same field. The reader is optional, runs independently of the release loader and never holds a picture up. Its source revision is part of a reproducible visual comparison.

[Carry that relief with visible land](decisions/0282-relief-through-time.md). Optional global and dated grids give a parent when local tiles are absent and constrain elevation in a moving sheet’s own coordinates. Keep using the field after colour matching ends. Derive the visibility of generated cover, trees, buildings and their shadows from the same terrain. Dated maps still decide the shoreline and ice. A user or script can [follow the moving land or stay at fixed coordinates](decisions/0283-follow-land.md).

The Surface stage is a pyramid of tiles on a sphere, and a settled picture is drawn at one level of it. Maps on the web are drawn this way, and the fixed tilt is what allows it here. A live picture shows at each place the finest tile that is there. One that was not here in time comes out over what was drawn in its place, so nothing leaps ([D-0036](decisions/0036-a-late-tile-comes-out-softly.md)). What stands on the ground and comes late rises out of it, and what stood in its place stays until it is out ([D-0039](decisions/0039-what-comes-late-rises-from-the-ground.md)).

- **Levels.** A cube round the sphere cuts it into six tiles, and each level cuts a tile in four ([D-0017](decisions/0017-places-up-and-tiles.md)). Nineteen halvings take the side of a tile of the Earth from a quarter of the way round down to 19 metres, which is 7 cm to a pixel at 256 pixels a tile. The count of levels follows from the radius of the body and its finest data, which its recipe states.
- **The level of a picture.** It is the coarsest one whose pixels are no larger than those of the picture. On a sharper screen it is the level for 720 pixels along the short side. It goes by the window, and not by the pixels that a slow chip has time for ([D-0164](decisions/0164-how-pixels-give-way.md)). Close in, at the fixed tilt, a picture of 1280 x 720 then holds about 117 tiles as a level first comes and 145 at most, and about 36 of them are still in view when the next one comes. Where most of a globe is in view it can hold 136. In perspective it can hold 193, at the width where the globe has just filled the picture ([D-0090](decisions/0090-space-is-seen-in-perspective.md)). Where the edge of a large globe is in view, the level is coarser, so that a picture never needs more than its limit ([D-0024](decisions/0024-what-shows-on-the-way-in.md)).
- **From one level to the next.** A level counts for nothing as it comes in, and for everything one doubling later. Its parent counts for the rest. One share, from the width alone, serves the whole picture. It mixes colour and light, and never lines, identities or depth ([D-0080](decisions/0080-how-a-place-is-added-up.md)).
- **The ground from above.** A map may have a picture under its layers: the colour of the ground, how it leans, and how far the nearest shore, river and road are. Distances stay clean when they are enlarged, so those stay sharp lines at any width. The Moon, Mercury, Mars and Jupiter are drawn from real maps in this way ([D-0172](decisions/0172-the-ground-as-seen-from-above.md)). A tile may also say how its ground changes with the date: where snow and ice lie by season, when the land is green, how deep the water is, how bright the lamps are by night, and where the ice of an ice age lay. One picture so serves every date ([D-0076](decisions/0076-the-ground-follows-the-date.md)). The picture shows long before the tiles take over from the ball: all of it is out where the disc is 12 pixels across ([D-0037](decisions/0037-the-ground-shows-from-afar.md)). Wherever no tile of it is here, the coarse picture that the parent holds shows in its place ([D-0198](decisions/0198-the-face-of-a-body-from-afar.md)). Its sheets can have years of their own. Then one picture goes slowly over into the next, and a whole one can come in over the maps that began before it ([D-0186](decisions/0186-the-ground-from-above-by-date.md)). The past may be told more coarsely than today. Where a fine tile has nothing for a date, the tile over it shows ([D-0212](decisions/0212-the-past-may-be-told-more-coarsely.md)). A sheet may also tell how the ground was before, and when each spot of it came to its usual look. So fields and towns spread over a land from place to place, and one sheet tells it for all dates ([D-0221](decisions/0221-the-ground-changes-spot-by-spot.md)).
- **Tiles end, and detail does not.** That finest level is sharp down to a view about 54 metres across. Closer than that, the picture is carried by the thing's own model and by the outside of its material, until a specimen takes over. The section on the middle of the zoom says what fills the scales where a place has no data of its own.
- **Tilt.** The eye looks straight down from far away, and leans back to 45° while only maps are on the screen. What is in the middle of the picture stays there: a chosen thing at the height that it lies at, or the place under the eye at the height that the view gives it. The two widths between which it leans are data in the recipe of the body, and follow from its radius where it gives none ([D-0101](decisions/0101-how-the-eye-leans-and-which-way-is-up.md)): to keep the edge of a globe out of a picture at 45°, the width must stay under about 0.29 of the radius. The eye begins at a tenth of the radius at most, because from there on the picture is parallel. For the Earth it leans between 637 and 25 km across: after the globe has become a drawing, and before the first tower comes ([D-0170](decisions/0170-who-draws-what-on-the-way-down.md)). From there on the view never turns. Things prepared for that angle appear only once it is locked. Where typical ground begins before that, it is flat patches alone until then.
- **Heading.** Each piece of ground has one heading, written in its recipe. It counts from the north of the middle of its piece, as that lies when its plate has turned by 0 ([D-0100](decisions/0100-a-piece-of-ground.md)). It is up in the picture for as long as anything on that ground can show. Further off north is up, and between the two the picture turns gently as the ground is dragged along or the width changes. A town on a pole has a heading of its own too, so nothing turns about there ([D-0101](decisions/0101-how-the-eye-leans-and-which-way-is-up.md); assumed: question 12). Near a pole without such a ground, a drag past the pole still turns the picture.
- **One scale.** In a parallel view, flat ground has the same scale everywhere on the screen. So one level serves the picture, with its coarser parents kept behind it. Whether one level is enough on steep or crowded ground has to be tested.
- **What a level holds.** Far levels hold pictures and outlines with dates: land and sea, ice, plates, borders. Near levels add heights, cover, roads, rivers and props. This is why the Earth through its ages is simple. It is two dimensions on a sphere, as several histories laid over each other, each with its own sources and its own pace. Each layer says how it changes with the date. Land moves, carried on plates that turn. Ice grows and shrinks. A border jumps at its date and is never blended. Whatever lies on the ground names the plate that carries it, so a border, a road and the hole of an impact go with their land through any time. Or it says that none does, as the ice round a pole ([D-0049](decisions/0049-what-lies-on-a-plate-goes-with-it.md)). Blending two maps of a coast would show two faint coasts, and no coast that moves.
- **How a tile holds an outline.** As a grid of numbers, each of which says how far its pixel lies from the nearest outline. So the outline stays clean where a tile is enlarged, and where one key goes over into the next. Where a layer covers a whole tile, or nothing of it is near, there is no page. In each layer the outlines on one plate have tiles of their own, which the engine turns with the plate, and so have the outlines that no plate carries. For a layer that grows, the cook adds keys between those of the recipe, as many as keep the outline within half a pixel of the true one ([D-0023](decisions/0023-pages-and-grids-of-distances.md)).
- **Close-by ground.** The cover of a piece of ground lies on the pages of what stands there, as lines with their years: the line round a park, or the middle of a street and its width. The chip draws those lines flat into two pictures of the ground, layer over layer, and the land takes its colour from there. So a kerb is as sharp as the screen at every width. For wide pictures the cover is one more map, which shows nothing smaller than 80 m, and on a wide ground nothing smaller than 1/160 of its width ([D-0200](decisions/0200-the-cover-as-lines.md)). The heights lie in tiles of their own: 129 x 129 for each tile, in steps of 1/64 of a pixel ([D-0102](decisions/0102-heights-in-tiles.md)). At a coarser level a height is the mean of the ground round it, so no hill comes and goes as the picture moves. The land is a net of even squares, 4 to 8 pixels across, whose corners the heights raise ([D-0201](decisions/0201-the-land-is-a-net.md)). Over its outer tenth a piece of ground goes over to the ball round it. The ground of a whole city may be told in many recipes, each with some of its shapes, its buildings and its crowds, and is one ground all the same ([D-0207](decisions/0207-a-ground-in-several-recipes.md)). One that tells a landmark clears the ground under it: whatever another recipe has there gives way for as long as the landmark stands ([D-0225](decisions/0225-a-landmark-is-built-of-solids.md)).
- **How the ground close by begins.** It rises out of the picture from above between a width of 12 and of 6 km. Hills and buildings grow to their height, and a building takes on its own colours as it rises. Streets, parks and all else that covers the ground come out after that, from 8 to 4 km: the cover turns opaque over the look of the ball. So the picture from above shows the small houses until they are drawn themselves ([D-0208](decisions/0208-the-streets-come-out-after-the-houses.md)). Ground that the engine makes itself comes out in the colours of its globe: each wide piece of it is as light as the globe is there, and has the hue of the globe. From 4 km to 500 m its own colours take their place ([D-0266](decisions/0266-made-ground-comes-out-in-the-colours-of-its-globe.md)). At 12 km the first picture with land in it is the same as the last one without, and in wider ones nothing of it is drawn or asked for ([D-0204](decisions/0204-the-ground-rises-out-of-the-picture.md)). At its rim it goes over into its ball in the same way, along a fifth of the width of the view at every width ([D-0206](decisions/0206-a-ground-goes-over-into-its-ball.md)).
- **Where the middle lies.** A flat picture is the same wherever on the line of sight its middle lies. From close by a plan takes the place where that line comes to the land as the picture draws it, however high the view tells it. It goes over to that while the picture narrows from 32 to 16 times the way between the two. The cover, the shadows and the depths are counted from there. So a street stays whole down to the last metre, also for somebody who came from afar and knows nothing of its height ([D-0227](decisions/0227-a-picture-is-told-from-its-ground.md)).
- **Each range of widths has a form of its own, as a map-maker does it.** A town is a mark and a name, then a wash with its main roads, then streets and plain blocks, then whole houses with their windows, and at last one wall. Each form is made for its own widths alone, so that it reads well there and little has to be loaded. What takes over has the same average colour, the same edges and the same shade as what was there, only sharper ([D-0170](decisions/0170-who-draws-what-on-the-way-down.md)). Making a smaller-scale map from a larger one by machine is an old and hard problem. It begins with the plainest rule that the widths allow: where a recipe asks for it, the houses that stand close together are one solid, a cluster, which sinks into the ground once they are out ([D-0156](decisions/0156-a-cluster-stands-for-its-houses.md)). It has a bar of its own in milestone 4.
- **Buildings.** Open maps hold the footprints of 2.5 billion of them, and the height of about 8 in 100. What is missing follows from the way of building of that place and time, and from one number for chance that belongs to the building ([D-0171](decisions/0171-what-todays-earth-is-made-from.md)). A page keeps the facts in about 45 bytes for each building, with its years, its colours and which of its sides the one angle ever sees. The visitor's machine makes the walls, the windows and the roof out of that ([D-0105](decisions/0105-buildings-on-pages.md)), in the worker that unpacks the page ([D-0202](decisions/0202-a-worker-makes-the-faces.md)). Close by, a wall stays one flat face, and each of its pixels works out the frames, the sills and the bricks that stand out of it there ([D-0173](decisions/0173-a-wall-close-by.md)). What the one angle never sees stays as a bare shape, for the shadows ([D-0100](decisions/0100-a-piece-of-ground.md)). A side that a neighbour hides goes only if that neighbour stood for as long as the building did. For each wall that is left, two bytes tell how much of the sky it sees at every height ([D-0103](decisions/0103-what-the-one-angle-never-sees.md)). A landmark such as a statue is told by hand, out of the same solids, one on the other. For that, a roof may end in a level top, and a foot may be round or have folds ([D-0225](decisions/0225-a-landmark-is-built-of-solids.md)).
- **What is there by the many.** Trees, cars, boats, street lamps and people are crowds of a ground ([D-0135](decisions/0135-what-is-there-by-the-many.md)). A tree stands where the recipe says, or where a rule puts it, which fills a patch with a wood ([D-0189](decisions/0189-woods-by-rule.md)). The kit has plants of all ages and climates, from moss and grass to the giant horsetails of the coal age ([D-0255](decisions/0255-the-plants-of-every-place-and-age.md)). All else is laid out along lines, and whoever goes along one goes a whole number of rounds a day. So where each of them is follows from the date, and nothing is simulated. How much of a crowd is there can go by date too. Then each street and each group of trees fills quarter by quarter, on dates of its own ([D-0149](decisions/0149-how-much-of-a-crowd-is-there.md)). On a page the trees of a small square are one stay, and so is a stretch of a line with all who are on it. The chip draws all trees of a page in one go. Each crown is one square with a picture that knows its own depth. Close by it goes over into the very leaves that the picture was painted from, each drawn by itself ([D-0137](decisions/0137-what-is-there-by-the-many-close-by.md)). Of all the others the chip first finds who is in the picture, where they are and which way they face. Then one draw takes all of a sort, with one of three shapes by how large it shows. As time races they go one after the other, until the street is empty ([D-0136](decisions/0136-whoever-goes-along-a-line.md)).
- **Bridges.** A recipe tells the line of a deck and how high it lies, where its towers stand, and what holds it: cables, stays, a truss or an arch ([D-0209](decisions/0209-a-bridge-is-told-by-its-deck.md)). The sag of its cables, its ropes, its posts and its lanes follow by rule. It lies on the pages in stretches of about 320 m, and the visitor's machine builds it out of some hundred bytes for each. What is thin on it, such as a cable, is never drawn thinner than a line of the pen. The cook lifts whoever goes along a bridge onto its deck, in the years in which it is there, and leaves on the ground whoever crosses under it.
- **Trying the route to a material.** The local trial draws a survey around the eye anywhere on the globe. A marker leads into one town. In a [dated survey](decisions/0109-the-city-through-time.md), City and Aerial draw the outlines and courtyards from the town's packed building pages. Each page uses its own list of dates. As the eye approaches, the same records supply the faces. The plan says which pages to draw and which date and size to use on each. A click finds the nearest face there. Its kind of wall or roof names the material drawn on that face. [D-0107](decisions/0107-from-survey-to-material.md) gives the limits.
- **The wider city through time.** In that trial, rules for the chosen year draw changing land cover and roads. Selected bridges have opening years. Separate layers can hold dated roof outlines, estimates of former shores and examples of docks and boats. They provide context around the town. They cannot supply the missing histories of individual sites.
- **Props.** An author hands in a model, and the cook prepares it for the one fixed angle. Each has three looks: from above, close by, and the material that it leads into (R58). Plain shared models come first. Hidden faces are removed only from things that are always placed at the same turn. A picture with depth is used where it costs fewer bytes for the same look, which is decided in milestone 4. A picture alone cannot show the yard that appears when the house next door is pulled down.
- **Time.** Every entry carries the years it stood. Time is kept exact, and whether a thing is there is settled exactly before anything is blended. The chip gets the notch that the date has reached in the page.
- **Light.** The lamps of a place are data: which bodies light it, and from where, follows from the date and the place. Near buildings, bridges and anything that moves are drawn into a depth picture as the brightest lamp sees them. It lies on the ground and moves in whole pixels, so no shadow trembles ([D-0203](decisions/0203-shadows-ink-and-edges.md)). It covers what the eye sees and nothing more, which the chip finds out by itself, so its pixels are as fine as they can be ([D-0176](decisions/0176-the-lamp-shows-what-the-eye-sees.md)). Far ground uses relief shading prepared with the tile. Both look outside the picture, toward the lamp, for what throws a shadow into it. Below a stated height of the lamp, sharp shadows give way to the soft light alone, because a tower of 50 m throws a shadow of 571 m at 5°. By night each street lamp and each car lays its light flat on the ground, and what stands beside it asks there how much of it falls on it ([D-0178](decisions/0178-each-lamp-lays-its-own-light.md)).
- **Fast time.** When days go by in a second the Sun is averaged, and only the soft light prepared with the tile is used. Two shadow pictures are never blended, because at a low Sun their edges lie tens of metres apart.
- **Data.** Sets of data, such as emigration and votes, are layers on the same tiles, shown or hidden by an action. Changing a layer never sends for the ground again.

Shadows are not prepared for every hour. The path of the Sun differs by place, season and age, so that would multiply what is sent. Working shadows out from the heights themselves would read the heights about 30 million times a picture, at 32 reads for each of 921,600 pixels, and the steps would have to grow with distance. It is kept as a later means, added only if milestone 4 measures a need. Night is drawn by a stated convention: a dimmer, cooler light, and lamps where a recipe gives them (assumed: question 17).

The fixed view has a long history in ink. The [Turgot map of Paris](https://en.wikipedia.org/wiki/Turgot_map_of_Paris) of 1739 draws the whole city in isometric view toward the south-east. A [Maxis design paper of 28 October 1997](https://linkedbyair.net/bin/The%20Sims%20Design%20Documents/117522730-The-Sims-Tech-Design-Ch10-Graphics.pdf) describes sprites that carry a depth buffer, rendered beforehand from a model of each object.

## The middle of the zoom

Between the maps from orbit and the first specimen lie scales that almost no data covers. A map with 1.2 km to a texel is sharp down to a view about 880 km across. From there to the finest tile, at a view of 54 m, is 14 levels, or 4.2 powers of ten. From 54 m to a first specimen of grains is another 3.4. Of today's Earth, open maps hold the streets and the outlines of buildings ([D-0171](decisions/0171-what-todays-earth-is-made-from.md)). Of earlier dates only a town or two will have records of their own in that range. Decision note [D-0009](decisions/0009-the-middle-of-the-zoom.md) gives the reasons for what follows (assumed: question 1).

- **Every tile of ground carries its cover,** even where nothing finer is known: what covers the ground, how rough it is, what grows there and in which season. That is a few bytes for each tile, taken from the far maps of that age.
- **Below the finest true tile of a place, the engine draws typical ground.** Patches and typical things from the kit are laid out by a fixed rule from the place and the date. Nothing is simulated, and the same place and date give the same picture on every visit. One record for each globe gives its kinds of ground and what can stand on them, and another its climate by date. One plain function chooses among them ([D-0241](decisions/0241-typical-ground-for-a-whole-globe.md)). Where maps tell which kinds did lie at a place, and how much of it was field or town, that comes before the climate. All of those maps are one page for a whole globe ([D-0246](decisions/0246-known-ground-comes-before-the-climate.md)). The same page says where each town lay and how far it reached in which year ([D-0247](decisions/0247-towns-by-place-and-reach.md)). The visitor's own machine makes this ground, by those rules, from 12 km wide on. The name of each page says all that it is made from, so nothing of it is stored ([D-0253](decisions/0253-ground-that-is-made-where-it-is-seen.md)). In winter it is white wherever the globe over it is, and water that froze has floes ([D-0263](decisions/0263-winter-on-made-ground.md)). A town has its streets, plots and houses in the same way. They follow from its place, its region, its climate and how far it had grown by then ([D-0259](decisions/0259-a-typical-town-is-laid-out-by-rule.md)). So has the land that people worked: fields, lanes and villages follow from how much of it the maps say was farmed and grazed, and from how people of that part of the world farmed then ([D-0257](decisions/0257-fields-by-rule.md)).
- **Typical is marked as typical.** In the picture it has a mark of its own: its lines are broken, and its washes are paler ([look.md](look.md), "The four marks"). The notice "pointed at" says that the thing is typical, and gives the source of the cover it was made from.
- **What is known beats what is typical, at the position and date of that knowledge. A survey in one part of the picture leaves the remaining ground available to the rules. Zoom, playback speed and network order must preserve that ownership and the chosen reference frame ([D-0285](decisions/0285-earth-continuity.md)).** Where a record exists, the typical gives way to it.
- **The outside of a material is made in bands of width.** A patch, then an element such as a blade, a cobble or a roof tile, then a surface. Each prepared piece states the widths it serves.
- **A body or a cloud without tiles says what fills the widths** between its last prepared picture and its first sample. The molten Earth, the Sun, a gas giant and a cloud of gas are of this sort.
- **A stretched tile is not a true picture.** In a settled picture a tile counts toward promise 3 up to four times its own size. Beyond that the view must show typical ground, a labelled diagram, a plain "nothing here", or a plain "not made yet". A live picture may stretch what it holds further, until finer tiles come, and the notice "Settled" says that it is still coarse ([D-0046](decisions/0046-marks-and-when-gates-fall-due.md)).

Typical ground is no kind of its own. It is a rule of the Ground kind, and its things are props and swarms placed by rule.

The content also needs limits of its own, which the cook enforces. At one power of ten a second, 3.3 levels pass each second. About 30 tiles of a level are still in view when the next one comes, and the line brings 2.4 MB a second. That leaves about 24 KB for each tile, all layers together. One may take more where those in view beside it take less ([D-0184](decisions/0184-a-tile-is-weighed-with-those-beside-it.md)). A steady zoom will therefore be coarser at its edges and sharpen when it stops, so the look must hold on coarse data.

## The look

**From space a planet looks as a camera sees it. On its ground everything is drawn, in ink and colour.** The owner chose this from stills of the same streets drawn in two ways (R54). [look.md](look.md) holds the rules, with pictures. Its numbers are proposals until it has run on both measure laptops, and the owner has seen it move. [D-0140](decisions/0140-ink-and-colour-on-the-ground.md) gives the reasons.

- **Everything has its true place, its true size and its true colour,** wherever these are known. The colour is laid flat, a little fuller than in nature. All shade is one cool wash, and it falls where the lamp of that date and hour throws it.
- **Lines are found in the picture, and nobody prepares them.** A line lies where the depth jumps, on the nearer of the two, and where a side turns into another. Both stand in the picture that every stage fills. On a coast, along a road and round a brick nothing jumps, and there the map or the material says how far off the edge is. The view is parallel, so an edge moves across the screen as its thing does, and the line with it. Whether the lines hold still enough is for gate 20.
- **What is too small for a line gets none.** The ink of a thing grows with its size on the screen, and its washes tell what it is until then.
- **Names are drawn at the size of the screen, and ink is to be as well.** Colour and light are worked at the inner size of the picture, 1280 x 720 as a first target. The panel of an M1 MacBook Air has 4.4 times as many pixels, and fine lines and names suffer first from being enlarged. A line that is found in the picture is as coarse as the picture. How it gets finer near a ground is still open (question 8).
- **In space everything is drawn at the size of the screen.** That is wherever the view is in full perspective. There is little to draw there, and nothing shows a low size as plainly as the edge of a lit planet on black. One pixel of a tile may then cover two of the screen in each direction. As the view flattens, the one size goes over to the other ([D-0092](decisions/0092-as-sharp-and-as-smooth-as-the-screen.md)).

**The Earth should be recognisable from orbit down to its buildings** (R44). The owner prefers animated illustration (R52). Every visitor can [choose a theme](decisions/0174-a-theme-is-a-row-of-numbers.md) for the Earth. A theme is a row of numbers that one program reads. So one goes over into another [within half a second](decisions/0233-one-theme-goes-over-into-another.md), and keeps the same place, scale, date and chosen surface. Space is the same in every theme. The survey gives a reference for the coast, the outline of a roof and the light.

**What is thin in space is light.** An orbit is the trail of its body, in the colour that the body has from afar, and it is fainter the longer ago the body was there. A mark is a point of that colour in a thin ring. Both are drawn at the size of the screen, and whatever stands before them hides them. Only the mark of a place on a ground close by is drawn over all that stands there, as its name is ([D-0097](decisions/0097-when-a-ring-makes-room.md)). A star has a glare, and that goes as much as something hides the star ([D-0033](decisions/0033-what-is-thin-in-space.md)). It goes by how much light reaches the eye as well, so only a near star burns ([D-0127](decisions/0127-stars-one-can-fly-to.md)).

**A ring is one sheet of rubble.** Its pieces are far too small to be seen, so it is drawn by how much light all of them stop. From the side of its lamp it is bright, and from the other side only what gets through it shows. It throws its shadow on its ball, and its ball throws one on it ([D-0180](decisions/0180-how-rings-are-drawn.md)).

In Deep space nothing has a surface, so there the look lives in the pass for clear things: the light of stars, gas and dust. A galaxy that looks too small to show a star goes over into one small disc, with all of its light, its lean and its arms. So a picture shows as many of them as there are, and few of them cost anything ([D-0128](decisions/0128-a-galaxy-far-off-is-one-small-disc.md)). How speed shows there is question 23.

On the way in to a globe the light of a camera goes over into ink and colour, between the two widths where the view flattens. So the globe lays itself flat and becomes a drawing in one movement. One number, from the width alone, says how far that has gone ([D-0070](decisions/0070-the-picture-that-every-stage-fills.md)). A body that has no ground, such as a star or a gas giant, stays in the light of a camera. Where the map of a body ends, its look goes on by a rule ([D-0195](decisions/0195-what-has-no-ground-has-no-ink.md)).

The picture that every stage fills must fit the 32 bytes a pixel that WebGPU guarantees for one pass. It is laid out in 20 of them: which thing it is, where on it the pixel lies, which way it faces, what it throws back, and what light it gives. It holds no light yet. That is worked out from it once, the same for every stage ([D-0070](decisions/0070-the-picture-that-every-stage-fills.md)).

How sure a thing is reaches the picture through the look. An example, a typical thing, a slowed motion, a loop and an untested idea each have a mark. [look.md](look.md) says what four of them are, and the mark of a loop comes with the first loop.

### Names

Names on the picture are a system of their own: letters for every script that places are written in, which names show at a width, how they avoid each other, how they hold still through a zoom, and how a name changes with the date. A name is also how a body smaller than a pixel is picked.

In milestone 1 the page draws at most 40 names, by rank, at positions that the engine gives. [D-0096](decisions/0096-what-stands-round-the-picture.md) says where each stands and what a click hits. A name stands to the right of its mark, and goes to the left where the ring of another thing or another name lies on the right ([D-0099](decisions/0099-a-name-goes-to-the-left.md)). Where the rings of two marks would lie on each other, that of the lesser one goes, and its name with it. In a town the large places come out first, and each of the others once the view is close enough for its size ([D-0097](decisions/0097-when-a-ring-makes-room.md)). What lies in a thing keeps its mark and its name for one step further in: the stars have theirs round the Sun, and not over the Earth ([D-0127](decisions/0127-stars-one-can-fly-to.md)). On a globe a place that says no size and has no ground of its own is only a name on the map, and comes out once the globe fills the picture. Whoever only zooms in sees them as well, because a place on the ground opens where the middle of the picture lies in it ([D-0098](decisions/0098-a-town-opens-by-itself.md)). Who draws names after that is decided by a note before milestone 2: the engine on the chip, from letters that the cook prepares, or the page over the picture. The trial of the look draws them on the chip, as strokes of an alphabet of its own.

## Crossings

A crossing is a change of what draws the centre. In scale it is the moment when the centre passes to a thing inside the present one, or back out. In time it is the moment when the date changes what a thing is drawn from. Most crossings need a match, and no effect. Decision note [D-0010](decisions/0010-the-real-scope.md) gives the reasons for the tables here.

1. **A parent always holds the outside of its children, at every date.** Their mark, track, size, light and shadow, and a coarse look. Where a child has a picture of its ground, that is a coarse picture of all of it, with its shores where there is water. Where there is none, its mean colour is the colour of the point that the child is from afar ([D-0198](decisions/0198-the-face-of-a-body-from-afar.md)). It also says how far everything in a child reaches, and how much light that gives together, so that nothing is lost where a new thing is put between two others ([D-0028](decisions/0028-a-thing-between-two-others.md)). All the children of a thing are in one page. So the Solar System runs through billions of years without one page of the Earth, and a click on the Earth has a true picture to show at once. Where a map changes on so many dates that the page has no room for its coarse look on all of them, it holds the last ones, and names the pages with the others ([D-0155](decisions/0155-the-coarse-look-on-earlier-dates.md)).
2. **For a stretch of scale or of time the two sides overlap, and they must agree.** Same place, same depth, same turn, same phase, same light, same look. The cook makes the outside by reducing the inside wherever it can. `tools/prove` then draws both and compares them, and a mismatch stops the build.
3. **Every pixel has one owner.** Identity and depth are never blended. Colour is joined after light, and no light is counted twice. Two whole scenes are never faded across each other.
4. **Then the zoom does the rest.** Going in, the inner thing grows until it fills the picture, and the rest of the outer one leaves by the edges.

Three ways of sharing a picture are allowed, and each crossing names the one it uses.

| Method | Used for |
|---|---|
| Parent and child are read in one step | Tiles: the levels of one pyramid |
| The inner thing owns every pixel inside its own outline, and the outer thing owns the rest | A mark that grows into a body, and a surface that opens into a specimen. This is the default |
| Two lit layers are joined after the ink | Only by a decision note, where neither of the others can work |

Ink is drawn after the owner of each pixel is settled, from what that owner filled in.

Six more rules keep a crossing cheap and whole.

- **At most two things are drawn in detail, in one shared room.** The room also holds the marks of everything else, what is being unpacked, and what waits to be freed. A finer thing that fits only by dropping its parent too soon is refused.
- **Other bodies still act through their marks.** The Moon can darken the ground during a descent into a stone, and none of its own surface is loaded for that.
- **The inner one loads early.** A click sends for its first page at once. What the parent holds of the child names that page, so it needs one request. As a first target the page is no more than 128 KiB.
- **A child takes its setting from its parent.** Its lamps and its sky.
- **The check cuts date and scale at every start and end.** A hole can be one tick long and one step of zoom wide, and photographs at a few dates miss it.
- **The frame of the angles changes at a stated width,** by the rules of the view.

### Ten sorts of crossing in scale

| No. | Crossing | Note |
|---|---|---|
| 1 | The diagram at the top of the ruler, and Deep space | On each date the ruler ends where our part of the universe does |
| 2 | Deep space into Deep space | Our part of the universe into a galaxy |
| 3 | Deep space into System | |
| 4 | System into System | A star's system into a planet with its moons |
| 5 | System into Surface | A mark grows into a globe. The frame of the angles changes here. Built first, in part 1a |
| 6 | Surface, far into near | The turn to the tilt, and things appear. One pyramid, and still a change of what is drawn |
| 7 | Surface into Specimen | The first sample lies in the surface from the start. The surface takes on its grain and sinks back round it into the dusk, and then the angles come free ([D-0117](decisions/0117-a-surface-gives-way-to-its-sample.md)) |
| 8 | Specimen into Specimen | Five or six rungs. The inner one opens inside the outer one, from its middle outward ([D-0112](decisions/0112-the-way-into-a-specimen.md)) |
| 9 | Specimen into the diagrams at the bottom | |
| 10 | Deep space or System straight into a Specimen | Where nothing is chosen and the zoom enters gas or a glow. What shines in it comes out of the glow first, and then the glow opens from its middle outward ([D-0242](decisions/0242-what-fills-a-thing-by-date.md)) |

### Five sorts of crossing in time

| Crossing | Rule |
|---|---|
| A thing is born or ends while it is chosen | Far out, its mark appears or goes at the exact tick. The marks of other things come and go over half a second while time runs, and so do a picture from above and a piece of ground with dates of their own ([D-0038](decisions/0038-marks-come-and-go-softly.md)). Close in, the view shows what it came from or what lies round it, with the thing marked as not there yet or as gone. The width and the date do not move, and the angles are kept for its return |
| A body goes from one phase to the next | Its size, its shape, its light and its look go over at one speed, in the time that its recipe gives. What it is made of changes at the date ([D-0048](decisions/0048-how-a-ball-changes-with-time.md)) |
| A happening hands over to a stable form: a collision to a surface, a cloud to a system | An overlap in time, as in scale. The cook prepares both for a stretch of dates, and `tools/prove` draws both and compares them. A body keeps its prepared form until the globe matches it. For a ball the stretch is the time that it takes to come to its phase, and its ground is there for all of it |
| Things merge or split | The chosen thing stays chosen. The recipe says what it became, and from its end on the view shows that in its place. With no answer, the view stays where the thing was, and shows what lies round it (assumed: question 11). [D-0040](decisions/0040-what-is-in-front-and-what-stands-in.md) gives the order |
| The substance under the pin changes with the date | An exact cut, with the specimen marked as changed. Tested one tick before, on and after |

### The pass mark of a crossing

A jump of at most 0.25 pixel at the handover. A pinned point that drifts at most 0.1 pixel against a high-precision answer. Light that agrees within 2%. All three are proposals, and [limits.md](limits.md) says in which picture a pixel counts. Each crossing is filmed going in, coming out, with its tiles arriving late, and with the date run forward and back across every birth, end and change of stage, at three widths. From picture to picture everything moves, so whatever only moves is taken out first, and a jump is what is left ([D-0034](decisions/0034-how-a-crossing-is-proved.md)).

These marks hold where both sides draw one and the same thing. At a birth, an end, a merger or a split, another thing may come to stand in for the chosen one. The picture then goes over to it in one step, at that exact tick and at no other ([D-0040](decisions/0040-what-is-in-front-and-what-stands-in.md)). The step is as long as the two lie apart, so a recipe has to keep it short: what a happening begins or ends lies where it takes place ([D-0052](decisions/0052-the-build-goes-on.md)).

The risk of a tree is a scene for each scale, joined by fades set by hand, which is what the first engine became. Three things prevent it. A node is data and never code. There is one engine, one clock and one date. And no crossing is a fade: both sides are really drawn, and really agree.

## Into matter, and why the zoom never ends

The pin always lands on one chosen thing: a surface, a substance, or a stretch of depth in something clear. What that thing is made of is where zooming in leads. Where nothing with a material is chosen, whatever lies under the middle of the picture leads down: a wall, a roof, a street, a leaf of a tree, the coat of somebody who goes by. The brain finds it with one line of sight, out of the pages that the picture is drawn from ([D-0211](decisions/0211-what-lies-under-the-middle.md)). A wall is made of what most walls that look like it are made of, unless its style gives it a colour by which it is known ([D-0226](decisions/0226-what-a-colour-tells.md)). Where no piece of ground says anything, the maps of the ball do: the ice, the sea or the land that lies there at that date. And where no map does, the ball itself does. So every place on every ball leads down, on any date ([D-0260](decisions/0260-a-ball-leads-down-everywhere.md)). A pixel that looks through air, water or glass has more than one thing behind it, so the pin says which. After a click it is what was chosen before that still leads down, until half of it has worn off, so a click changes nothing that is seen ([D-0114](decisions/0114-which-thing-leads-down.md)). What lies in a wall says which way that faces ([D-0115](decisions/0115-which-way-a-surface-faces.md)).

A material is made as two halves of one thing. Its outside is how it looks on any surface. Its inside is a chain of specimens. A temple wall draws its marble with the marble's own outside, so the crossing into the stone matches without anyone arranging it. The outside is made in bands of width, so that every doubling between the last tile and the first specimen has something to show.

Below a material the chain is short: grain or tissue, then crystal or cell, then molecule, atom, nucleus, and what lies inside that. Below what has been measured, the picture gives way to labelled diagrams of the mathematics that people have proposed, marked as untested, down to the Planck length. A few dozen specimens are expected to cover every material, which the library of milestone 5 will show. They move on the beat of the window, in prepared loops. The date only chooses which specimen is there, and what state it is in. A specimen is marked as an example of its kind, and never as the very atoms of that place.

Under a town the tree forks by what a thing is. A living thing and a material have different insides, and each kind of life has its own cell.

| The pin lands on | First inside | Then |
|---|---|---|
| A tree, grass, a roof of thatch | Plant tissue: wood, leaf or stem | The plant cell, with its wall, its store of water and, in green parts, the bodies that catch light |
| An animal | Skin, muscle or bone | The animal cell, which has no wall |
| A pond, a river, the sea | Clear water, and whatever lives in it | Water molecules on the move |
| Ice and snow | Crystals | Water molecules held in a six-sided frame |
| A wall of granite, a roof of slate | Grains of several minerals | The crystal of each mineral |
| Air | Dust and droplets | Molecules far apart |
| Empty space, in each age | A few hundred of what is in it, as far apart as they were: quarks, protons and neutrons, nuclei, or atoms | The light between them, one grain beside the other |

Below these rungs everything shares the same ones: molecules, atoms, the nucleus, and then the labelled diagrams down to the Planck length. Gas and plasma have no grains of rock or cells, so the light between two of their particles leads straight to those shared rungs.

Two questions choose the specimen. What kind of thing is it, and what state is it in at this place and date: solid, liquid, gas or plasma, and for life, living or no longer alive. The states are names in recipes, and the engine holds no list of them. Wherever a recipe writes `material: water`, it may write `state: frozen` beside it, and the record of the material names the first specimen of each state ([D-0110](decisions/0110-what-a-thing-is-made-of.md), [D-0059](decisions/0059-a-state-beside-every-material.md)). The same lake is water in one age and ice in another, and the thatch of a roof is plant tissue whose cells are empty walls.

Each part of a prop, a body or a stretch of ground names what it is made of, and that name leads to its specimens. The recipe for an oak says wood and leaf, and the block holds the way down. On a ground that is a rule: `check` refuses a layer, a wall, a roof or a named part without a material, and a material without a sample, as soon as the world has any sample at all ([D-0213](decisions/0213-nothing-on-a-ground-is-a-dead-end.md)).

The same holds in empty space. A thing says by `filled with` what is in it at each date, wherever nothing else is: thin gas, plasma, dust, air, water or rock ([D-0242](decisions/0242-what-fills-a-thing-by-date.md)). Where one hands over to the next, neither shows for a moment, and only the glow or the dark that both lie in is left. Before the first stars there is no Sun to find. A future release with a route into early matter could lead into the gas of that age and down to its atoms. The first release keeps that age at one scale. Before atoms could hold together, about 380,000 years after the Bang, it leads into plasma. Where there is nothing, the answer is nothing: the ruler goes on, and no sample is made up.

**"Always" is a check that the cook runs.** It follows every kind of pixel, in every stretch of time, down the tree to the bottom and up to the root. A path that ends early stops the build. Where it ends only because nobody has made the next piece yet, the view says "not made yet" in plain words, and the build goes on. The cook counts each of these as a debt and lists them. The tiny worlds have none left at the end of milestone 1, and the block has none left at the end of milestone 5 (assumed: question 31). "Nothing here" is only for a place where nothing is.

From the Planck length, 1.6 × 10⁻³⁵ m, to the width of the observable universe, about 8.8 × 10²⁶ m, is 62 powers of ten. At one power of ten a second the whole zoom takes about a minute. Early on, our part of the universe was far smaller, and a picture as wide as today's would show nothing of it. So on each date the ruler ends where that part is as large in the picture as it is today. A view of most of it goes along as it grows. Every other view keeps its width in metres, so there the date and the width never pull on each other ([D-0192](decisions/0192-the-ruler-ends-where-the-whole-does.md)). What lies round our part of the universe in the widest picture is a labelled diagram and not empty space.

## The kinds of asset

The engine has eleven kinds. A kind is how the engine draws, and it is what a part can be. Each has one path through the cook, made as good as it can be. A new kind is engine work, and it arrives with its own tests.

| Kind | What is handed in | What the engine does |
|---|---|---|
| Map on a globe | Pictures or outlines with dates: land, ice, plates, borders. How each layer changes: it moves, it grows, it jumps, or it blends from one date into the next ([D-0188](decisions/0188-a-layer-that-blends.md)). And the plate that carries each outline | Cuts tiles and levels. Carries what lies on a plate, grows ice, and switches a border at its date |
| Ground | Heights and cover | Tiles, relief and shadows, and typical ground where nothing finer is known |
| Prop | A model of one kind of thing, and what may vary in it | Prepares it for the fixed angle, places it, grows it in, lights it and inks it |
| Body | A ball, or another solid shape, and its phases: rock, gas, a star, a black hole. How flat it is between its poles ([D-0196](decisions/0196-a-ball-may-be-flat.md)). How long it takes to come to each phase, and whether its surface is then stable | Turns it, lights it, gives it air, and draws its mark when it is far away |
| Swarm | How many there are, what the greatest and the least are like, the shape that they fill, and how they go round: stars, galaxies, rubble, people. Webs have separate dates for gathering and lighting up. A glowing ball can give a prepared three-dimensional field ([D-0288](decisions/0288-gathering-web.md)). They are laid out by rule, from a seed and the date ([D-0120](decisions/0120-swarms-and-clouds-by-rule.md)) | Makes those that are near or bright enough to show, however far in a person goes, and draws them all as one |
| Catalogue | Lights in space that somebody has found one by one, such as the stars that an eye sees at night: where each stands, how it goes, how bright it is, and its colour ([D-0256](decisions/0256-lights-found-one-by-one.md)) | Draws them in the place of the brightest members of the swarms round them, and moves each on with the date |
| Cloud | Gas, dust, plasma or air: the light that it gives, the light that it takes, and the shape that it fills. By rule at first, and later as bricks with dates | Walks rays through it with a cap on the steps, and joins it with what is solid |
| Lines | Orbits, borders, routes, with dates along their length where they grow. A line on the ground names its plate, and a ribbon gives its width in metres | Keeps a line's width on the screen, and a ribbon's width on the ground |
| Clip | A prepared happening: swarms, clouds and bodies with keys close together in time | Reads the keys round the date, at the level in time that suits the pace, and blends them. It adds no path of its own on the chip |
| Specimen | A sample of matter, with its outside. A labelled diagram is a specimen that is a drawing | Turns it, and makes the crossing into it |
| Set of data | Rows with a time and a source, and a place where there is one | Finds them, marks them, lays them over the ground, and tells the page which are in view |

Two things are asked of every part, whatever its kind. It says what each of its pieces is made of, which leads to the specimens. It may give a look for when time runs too fast, and if it gives none the engine makes one by the rule of its kind.

Kinds are not what an author thinks in. A river uses four of them: from far away it is a line on a map on a globe, close in it is a ribbon on the ground with a bed cut into the heights, and below that its water is a specimen. The next section says what an author fills in instead.

## Things, happenings and templates

An author thinks in subjects: a river, a building, an impact. Five records and a layer of templates stand between an author and the kinds. Decision note [D-0005](decisions/0005-authors-layer.md) gives the reasons.

| Record | Holds |
|---|---|
| A thing | Its id, its names by date, its life, its place and the frame that carries it, its parent, how far it reaches by date where it is no ball, what it came from and what it became, what it is made of, its sources, its rights, how sure each fact is, its rank |
| A happening | Its id, a moment or a span, where it was (a thing, a place, or everywhere), its rank, its sources and rights, what shows it, what it changes, what it begins and what it ends |
| A part | One of the eleven kinds, with its data |
| A material | Its name, its names by date, from when to when it is there, its states, and the first specimen under each state |
| A specimen | Its id, its names, how far it reaches, whether it is a true picture or a labelled diagram, which specimen lies where inside it, what it is built from and how that moves on the beat, what fills the space between, and its words ([D-0113](decisions/0113-what-a-specimen-holds.md)) |

Decision note [D-0016](decisions/0016-how-a-recipe-is-written.md) says how a recipe writes each of them, and how a wrong one is refused. What would never show is refused as well ([D-0042](decisions/0042-what-counts-for-nothing-is-refused.md)).

A thing or a happening may have many parts, or none. A great extinction has a span, a rank and sources, and no picture of its own. Every record also carries the name of its account of the past, so that rival accounts can be held later (assumed: question 14).

**What is no ball may say how far it reaches, by date.** Our part of the universe, a cloud and a town are such things. They grow evenly, by doubling, with their age, or in steps. What lies in one in space lies within that reach, and its place may be a share of it. It then goes outward as the thing grows, as the galaxies ride outward on space, and each of them needs one line for all dates. Where a recipe gives no reach, a thing goes as far as all that lies in it ([D-0143](decisions/0143-how-a-thing-grows.md)).

**A template turns what an author knows into parts.** It covers one sort of subject. The author of a river gives its course stretch by stretch with the years each course held, its width and depth, how much it carries by season, what its bed is made of, its name, its rank and its sources. The template makes the line for the far levels, the ribbon and the cut bed for the near ones, the link from its water to the specimen, a look for speed, and the outside that the parent holds.

- A template is data plus a small pure program that runs only in the cook.
- It lives in `kit/templates`, carries a version, and is written by the builders and reviewed as a kind is.
- It arrives with a sweep on the bench and a trial by somebody who did not write it.
- The first templates are a river, a building, a road, a coast, a crater and a route.

So there are three sizes of work. A new subject that a template covers is data. A new template is builders' work. Only a new kind is engine work.

**An effect lets one recipe act on another's ground.** A river cuts its bed into ground it does not own. A building flattens what is under it. A crater changes the Earth's maps and heights from its date on, and a new planet opens a gap in the disc of its star. A recipe declares such an effect on its host or on a sibling, with years, and on the ground with the plate that carries it. The first six effects are carve, flatten, cover, veil, gap and crater. The cook applies effects in a fixed order and records what depended on what.

**Shared ground has one rule.** What is known beats what is typical. A recipe may name what it replaces. A tie between two known claims stops the cook, and the message names both.

**Descent is a record of its own.** What came from what, in what share, on which source. It stands without any happening, so the tree still holds when a happening is taken out. This is the record of what became of the matter that the fourth refinement promises.

**Authors hand in models.** The cook makes the form for the fixed angle, so an author need not know the tilt, the heading, or how many pixels a metre gets. A picture painted by hand for that angle is an advanced option, made from a template that the bench gives out.

**Every recipe states its rights.** The source, the licence and the credit that is owed. The cook refuses an entry without them, and refuses a mix that the licences forbid. "Ask what is there" returns the credit. Where the makers of a map ask to be named on the picture itself, the recipe says so and the page does it.

**What rules worked out says so.** Its source names the rules, their version, and the sources of the facts that they worked with. One version gives the same from the same for ever. The cook refuses to call such a fact measured ([D-0240](decisions/0240-rules-have-a-name-and-a-version.md)).

A recipe says what a thing is, where and when it was, how sure that is, where it is known from and under what terms. It never names a level, a tile, a page or a pass. If a recipe ever needs one of those words, the engine has a fault and the recipe does not.

## The engine knows kinds, and never things

[Independent modules](decisions/0294-world-modules.md) contribute facts, assets and events through the common recipe reader. A new kind or a surface shader can be added as one reviewed file and indexed automatically. An authoring boundary is independent of a page boundary. Adjacent disjoint surfaces with identical clocks and rules may share a drawing layer. The same physical surface feeds generated local ground. A named event on fixed ground can give the width at which a search flight reaches it.

Nothing in the engine is special. The Earth, the Moon and their collision are entries in the block, and so will be the birth of Saturn, the asteroid that ended the age of the dinosaurs, and every great extinction. Any of them can be added, changed or taken out, and no code changes.

**The laws are authored once, and the world follows from them** (R46). A recipe holds facts, and nobody writes down what follows from them. A train goes by behind a tree, and part of it is hidden, because of where the two stand and how large they are. Every law gives its answer directly from the facts and the date, so any date opens at once and looks the same by every way to it. What has to be worked out step by step, such as a collision, runs in the cook, and comes out as facts with dates. Decision note [D-0029](decisions/0029-the-laws-are-authored-once.md) says how far the design holds to this.

Adding the birth of Saturn, for example, is one new recipe. The cook rebuilds Saturn's own pages, the marks that the Solar System holds of it, the pages of the Sun's disc inside the gap that the recipe declares, and the directory pages above those. The engine, the cook, the contract and the kit are unchanged, and no name from the block is in them.

The ripple stops early. A page is named by what it holds, so a page that comes out the same keeps its name. The cook's record of what depended on what says exactly which pages one edit can change.

| What could look special | Where it lives |
|---|---|
| Which things can be chosen, and when each begins and ends | Records of the things themselves. The cook reads them into the tree |
| Which happenings matter most | A rank in each record. It decides which marks, names and ticks on the line of time show at a width |
| Where the zoom has something to show | An index that the cook works out from what the block holds |
| How one happening looks | Its parts, each of one of the kinds |
| What is said about it | Cues, lenses and stories, on top |
| The numbers of our own world: the radius of the Earth, the length of its day, the ends of the ruler, the first view a visitor sees | The release and the recipes. The engine reads them |

Six rules hold this.

- **No id in the code.** Every id in the block carries a prefix. A check stops the build if such an id appears in the engine, the cook, the contract or the kit. It scans for ids and not for plain names, because real towns are called Page and Index.
- **No number of our world in the code.** A second check scans `engine/`, `cook/`, `kit/` and `contract/` for lengths, years and angles that were not read from the release. Only `contract/time` is left out, because it holds the calendar.
- **Rank is data.** Nothing matters because code says so. Today the collision ranks high, and tomorrow anything may rank beside it or above it.
- **Adding, changing and removing are one small act.** Edit a recipe and cook. The cook rebuilds the pages that its record of dependencies names, and nothing else.
- **A link outlives a correction and a removal.** A link names the release it was made in. The site opens it in the newest release, drawn by today's engine, and says where what it shows has been corrected, removed or withdrawn. Where the thing is gone, it opens what lies round it (assumed: question 6).
- **Only a new kind is engine work.** If a happening needs a way of drawing that no kind gives, a kind is added by a written decision, with its tests.

Two worlds prove it. From the first cooked page the engine is tested on the tiny world and on a second, made-up one. The second differs in structure and not only in names: two suns, another radius and length of day, a main body with no water and no life, a body with rings, a ruler with other ends, another epoch, a town on a pole, a happening one tick long, one that splits a thing and one that merges two, and names in other scripts. Whatever the engine has quietly learned about the first world fails on the second.

Three cheap tests close what the second world leaves open. Rename every name and id in the first world, and require equal plans. Take out any one top thing, and require the world to run. Take out a happening, and require the tree to hold.

## One place, several kinds of change

A projected landscape can reuse the same [settlement curve and farm maps](handoff/landscape.md) as the generated ground. Only records for a nearby area are needed on the chip. Source tiles have priority when the table is full.

A shared subject can take part in several [processes](handoff/earth-change.md). Declare a field by subject, property, frame, footprint and unit. Give it a release and revision. The process names its domain, prepared evidence and characteristic detail lifetime. A change of river course can affect an entire catchment. A change of service on a crossing can leave its structure untouched. Review these dependencies before dividing results into pages.

Answer the field directly at the View's instant. Evidence carries its own spatial support, uncertainty and sources. Disputed, unavailable, absent and inferred answers remain distinguishable. A separate query keeps crossed boundaries in order and reports gaps in coverage. Only the depiction depends on the projection and pace. An approximate representation must honour the selected identity and important connections. The four scales and their current tests are in [D-0278](decisions/0278-earth-change.md).

A page standing in for a missing one uses the requested date for row lifetime, rise and picking. Dated pictures retain their own shoreline and ice. Keep a selected surface's owner and point through a temporary absence.

## Lives long and short

Everything in the block has a life, with a start and often an end. Far out, a thing appears once and stays. Near the human scale things come and go, and a whole town can vanish. One mechanism serves both, and it rewards what stays without being told what stays.

| Where | How lives look | What the engine does |
|---|---|---|
| A planet, a moon, a star | It appears once, and then it is always there | Its pages cover vast stretches of time, and are fetched once and held |
| Land, sea, ice, plates | They change slowly | Keys far apart in time. Land is carried on its plates between them |
| A town, a border, a road | It appears, grows and shrinks, and may vanish | Pages cut short in time, each of a bounded size |
| A building, a ship, a crowd | It changes within a lifetime, or within a day | Each entry carries its years, and the chip shows or hides it with no reload |

Five rules make fast change cheap.

- **Every entry carries its own years.** Moving the date inside a page loads nothing. An entry is there or not there at an exact tick, and a building is never faded in from nothing.
- **Entries are sorted into bands by the length of their lives.** Each band is a few times longer than the one before, and a page in a band covers about as long as the lives in it. A cathedral that stands 800 years sits in a long band, and is not copied into every short page round it. No entry then sits in more than three pages, and most sit in one. What is so large that every picture of the ground shows it lies apart from that. There the largest things of a place come first, so that a wide picture gets them from few pages, and one that stands for long sits in more of them ([D-0158](decisions/0158-the-lists-of-what-stands-are-cut-level-by-level.md)).
- **Pages are filled by count, and not by the calendar.** A page holds a bounded number of entries, all of like size, in one tile and one stretch of dates. A billion quiet years make one page, and a busy century in Rome makes many.
- **Any date opens from a few pages, one for each band.** Nothing is replayed from the beginning, and going backwards costs the same as going forwards. The long bands are usually held already.
- **At speed, many small changes become one summary.** A town racing through centuries shows its built-up shape growing and shrinking, and its houses return when the pace drops.

The size is manageable on paper. One reviewer's estimate for a city of 48,000 buildings renewed every 40 to 80 years over 2,000 years is 1.2 to 2.4 million lives, or 38 to 77 MB of entries at 32 bytes each. Part 1c tests the bands on a made-up town of 100,000 lives.

Decision note [D-0130](decisions/0130-what-stands-on-the-ground.md) says how the pages are cut, and gives the counts for that town. Models and real buildings go through the same pages. A picture asks for what is large enough to be seen in it and, while time runs, lasts long enough to be watched ([D-0131](decisions/0131-who-is-drawn-and-when.md)). Where a dense city holds more than one picture may ask for, houses come out from the middle of the picture outward, the largest first ([D-0191](decisions/0191-houses-come-out-from-the-middle.md)). A thing that changes now and then, such as a house that gets one more storey, is told in several entries. Each of them knows how long the whole thing lasts, so it keeps its look and is not left out too soon. A page can also say which thing of the tree an entry is, so that a click can find it ([D-0134](decisions/0134-which-thing-a-stay-is.md)).

A building with dates for the work goes up and comes down within its life. The date gives the height of each corner over the ground, including the lower edge of an upper storey. Its shadow and the line of sight follow the same shape. Going back shows the same work in reverse. A plot supplies the dates in a typical town. A map can mark an open start as construction or specify a cut that keeps full height until the loss. A dated interval otherwise includes the work at both ends. See [D-0280](decisions/0280-observations-and-zoom.md). [D-0272](decisions/0272-buildings-by-date.md) says how the drawing distinguishes those lives from a survey or a change of page.

Visibility belongs to the engine. A map describes a footprint and its life. An asset describes how to draw it. Neither describes which neighbour to hide or when. The cook may leave out work only when it cannot change the picture for any state the page serves. The engine turns the current height into corners, then the graphics chip decides which way each face points and which surface is nearest at each pixel. Picking and shadows follow the same changing shape.

A town is not a world of its own. It is a named part of the one surface, made of entries with places and years. So Rome can gain a building every year, and a town can vanish whole, and nothing in the engine is torn down.

After its end a thing can no longer be chosen. A person who had chosen it sees the place as it then is, with the thing marked as gone.

Nothing is told that the Earth is permanent. Its pages simply never end, so they are not fetched again while they are held.

## The parts of the engine

The engine has six parts, and the fixed view makes three of them far simpler than they are in a general engine. Decision notes [D-0006](decisions/0006-the-directory.md) and [D-0007](decisions/0007-folders-and-threads.md) give the reasons for the directory and for the threads.

| Part | Does | Made simple by |
|---|---|---|
| The cook | Turns records and parts into pages: tiles by level in space and in time, props for the fixed angle, prepared happenings, the tree, the directory and the indexes. Runs the checks that need no picture | It runs before anyone visits, at any cost |
| The directory | Says where every page is. A small root for each release, always held, a page for each thing, and more pages under those | Once the root and the page of the chosen thing are there, any page is at most two requests away |
| The brain | Turns a view into a plan: which nodes, which level, which tiles and keys, and how far a crossing has gone | The tile is found by arithmetic, and the date by a short search in a sorted list. Detail is not judged thing by thing |
| The loader | Fetches pages by name, checks them, fills a fixed room, and swaps whole groups | Tiles are asked for in one fixed order: what makes every place true, the picture itself, what lies round it, and what lies further on ([D-0066](decisions/0066-the-order-of-loading.md)). That order is worked out in three parts, one after each picture, so that the brain keeps to its time ([D-0160](decisions/0160-the-order-of-loading-in-parts.md)). It learns from the pages that come how many bytes may be under way at once ([D-0067](decisions/0067-how-much-is-under-way.md)). What does not come is asked for again, and nothing else is held up by it ([D-0069](decisions/0069-how-pages-are-fetched-and-taken-in.md)) |
| The stages and the shared half | Fill the picture, then work light, tone and the look | One scale, one side, no horizon |
| The actions | Open a view, zoom, turn, choose, set the date and the pace, let any of these glide, pick, fly, show layers, mark things, and ask what is there. Tells what is shown | One set serves the page, the tests and the agent |

The brain ends in one plan for each picture. The chip side carries the plan out and decides nothing. A plan can be saved and drawn again, which is how a fault on somebody's laptop becomes a test. It names pages and never slots, says which of them may not go out while the picture stands, and says which are missing. Decision note [D-0025](decisions/0025-what-a-click-keeps-and-what-a-plan-holds.md) says what else it holds.

### The directory

- Each release has a small root. It is fetched first and always held. It says what is true of the whole release, and does not grow with what is in the block.
- A page of the directory is found by its address: the release, and what it speaks of. Its name is the hash of that, so nobody has to be told it ([D-0022](decisions/0022-notches-and-addresses.md)). The name stays the same when the world is cooked anew, though the page may then hold something else. So it is asked for with the revision of the world, and no browser answers with a page that it has kept of an older one ([D-0197](decisions/0197-a-world-has-a-revision.md)).
- Each thing has a page. It holds the outside of everything from the root of the tree down to the thing, and of whatever can stand in for it. So the root and this page together say, for any date, which other pages a view needs. A link names the release and the thing, so both are asked for at once. The root also says what the page of the first view's thing says, for a visitor who brings no link. In both files the turns of a globe's plates are rows of plain numbers, because everything on or round that globe tells them again ([D-0159](decisions/0159-the-pages-of-things-are-written-in-rows.md)).
- One directory page speaks of the 16 tiles two levels below its own ([D-0060](decisions/0060-small-pages-of-the-directory.md)), so a picture needs few of them: 64 or fewer for the tiles of each map, with all the plates in it ([D-0162](decisions/0162-the-circles-and-the-pages-of-a-picture.md)). Each map has pages of its own, because one page for all maps of a body would save next to no time, and could grow past its limit ([D-0163](decisions/0163-each-map-has-its-own-pages.md)). Nobody asks about a tile that lies outside the circle of what a plate carries. The page of a whole face speaks of the face and its quarters too. For each layer it lists the dates where pages are cut, with the name and the size of each page. Where the layer covers a whole tile, or shows nothing in it, it says so and there is no page. Where nothing finer is to be said, there is no page of the directory either, and each tile looks like the one over it. All the pages over one place are asked for at once.
- Where a map changes on so many dates that such a page would be too large, there is one for each piece of the dates. The outside of the map says when each piece begins, and how many of them a page further down takes together. The page for a date tells all that serves on that date ([D-0154](decisions/0154-the-lists-of-tiles-are-cut-by-date.md)).
- What stands on the ground has pages of its own in the directory. Each speaks of one tile and one piece of the dates, and names all that a picture about as wide as the tile can show there. The outside of the body says between which levels there are any, where each piece begins, and how many of them a page for a narrower tile takes together. No piece reaches over a date at which nearly everything gives way, as a forest does to a town. In its file such a page is a table of plain numbers, because the middle of a large city needs thousands of names ([D-0130](decisions/0130-what-stands-on-the-ground.md), [D-0158](decisions/0158-the-lists-of-what-stands-are-cut-level-by-level.md)).
- Each material has a page as well. For each of its states it names every step of the way down at once, and says how the material looks from outside. So a zoom into matter asks for one page of the directory, and then only for the samples themselves ([D-0113](decisions/0113-what-a-specimen-holds.md)).
- What a parent holds of a child names the child's first page. It also names the pages with the coarse look of a long history. They tell it at several levels in time, and in the last of these one page tells all of it ([D-0155](decisions/0155-the-coarse-look-on-earlier-dates.md)).
- Three more indexes are pages under the same root: the index of time (happenings by date and rank, each with the way through the tree to where it took place), the list of names, with every town that a table tells of ([D-0268](decisions/0268-towns-can-be-looked-for.md)), and the map of where the zoom has something to show. A long index lies in pieces. The first holds what ranks highest, and says where every other piece begins.

Decision note [D-0032](decisions/0032-the-directory-cover-and-the-record.md) says what each page holds, how requests are counted, and what real worlds will need besides.

A page is one file in milestone 1. Its head says what it is, then comes what it says, and then its grids. A page of content is named by the first half of the SHA-256 of what it holds before it is packed. To read pages out of one large file by byte range is decided after the hosting test, before milestone 2, behind the loader's one interface.

A large piece of ground, such as a whole city, may be cooked beforehand. Its finished pages then lie in a pack beside a light recipe of the ground, and a build brings the pack to the world. A pack is taken only where the cook of that day would make the same pages. Without one, the world keeps the ground that its own recipes tell of ([D-0157](decisions/0157-a-whole-city-comes-in-a-pack.md)).

### One engine worker

The brain, the loader's swaps and the chip side live in one worker. It draws to a canvas that the page hands over. Fetching and unpacking run in other workers. The page starts them, and each keeps the pages that it fetched, still packed. So they go on when the worker of the engine loses its chip ([D-0069](decisions/0069-how-pages-are-fetched-and-taken-in.md)). The page holds the actions, the names on the picture and everything built on top. The same code can run in the page, for a browser that cannot draw from a worker.

The worker draws 60 pictures a second, or as few above that as the screen allows. On a screen that can show 120, it draws 120 while something moves and the chip has room to spare ([D-0092](decisions/0092-as-sharp-and-as-smooth-as-the-screen.md)), if need be with a few pixels fewer ([D-0215](decisions/0215-a-few-pixels-before-the-pictures.md)). On a chip that is too slow, what moves gets fewer pixels, and what stands gets all of them ([D-0164](decisions/0164-how-pixels-give-way.md)). A picture that would come out as the one that stands is not drawn ([D-0064](decisions/0064-when-a-picture-is-drawn.md)). For each picture it takes in what came, does what was asked, lets the date run on by the count of the pictures, draws, and then tells of it. A turn that breaks has done nothing, and the next goes on from the last sound one ([D-0053](decisions/0053-one-door.md)).

The first picture waits only for the shaders that draw a globe. All others are built behind the pictures, and what a picture lacks comes first ([D-0166](decisions/0166-the-first-picture-waits-for-a-globe-alone.md)). What few pictures show, such as a natural ground, is built once one shows it ([D-0228](decisions/0228-natural-ground-is-laid-out-of-prints.md)). While something moves, a picture works out one pixel in four of the glow of a galaxy, or one in eight at 120 pictures a second, and takes the others from the picture before. When the move ends, one more picture comes that has all of them ([D-0167](decisions/0167-a-glow-in-parts.md)).

When the worker loses its chip, the page ends it, starts another on a fresh canvas, and hands it the view that stood. After a real breakdown of the chip a new one is not enough, because Chrome gives the old worker no refresh any more ([D-0051](decisions/0051-when-the-chip-breaks-down.md)).

A chip device and its buffers cannot be passed between threads, so this is decided before the chip layer is built. The rig confirms it in milestone 0. It runs every trial both ways, and holds the page's thread for one second in one of them ([D-0019](decisions/0019-the-rig.md)).

### The fixed room

Everything the engine holds fits in a room of a fixed size, counted from the engine's own pools, because no browser reports the memory in use on the chip. In milestone 1 the room is a table of slots for each role, with two rules: the oldest goes out first, and the only parent is never dropped.

A picture at the fixed tilt reads up to 144 tiles of one level, and 223 with all the coarser ones over them. A whole globe whose land has moved apart needs more, because each plate has tiles of its own: up to 436 with 52 plates. The room for ground has 1,024 slots of one byte a pixel, so the next level and the way back fit as well ([D-0065](decisions/0065-several-slots-in-a-layer.md)). The pictures of the ground from above have 256 slots of 408 KiB ([D-0172](decisions/0172-the-ground-as-seen-from-above.md), [D-0076](decisions/0076-the-ground-follows-the-date.md)). What stands on the ground has 384 slots of 16 KiB, which is room for two pictures ([D-0132](decisions/0132-the-chip-finds-who-is-there.md)). The faces of its buildings stand on shelves of 16 MiB, up to four of them, and each page takes only as much of one as it fills. A large picture that only some views need, such as what the lamp sees, is made for the first of them, and given back a while after the last ([D-0168](decisions/0168-room-by-need.md)). Beside it, the memory of the page has room for 32 pages with all that lies in a thing, or with the coarse look or the outlines of a map ([D-0054](decisions/0054-the-engine-is-joined.md)), and for as many pages of the directory as take 36 MiB together ([D-0163](decisions/0163-each-map-has-its-own-pages.md)). The 16 samples of matter that are held go to the chip only with a picture that shows them ([D-0114](decisions/0114-which-thing-leads-down.md)).

Pixels go into the room through buffers that lie open for writing, and the chip copies them to their slots at the start of the next picture ([D-0063](decisions/0063-pixels-go-through-open-buffers.md)). That costs the thread of the engine less than half of what the browser's own call does.

### What a release is

A release names its data, the engine that draws it, and the look. It holds the root of the directory, the instant at which it starts, the present instant, the two ends of the ruler, the clocks, the names of the layers that are shown only when asked, and the first view a visitor sees. Old releases are kept for as long as the owner chooses.

## What the universe tells

The engine tells the page what it is showing, as plain data, so that anything can be built to react to it. Whatever reacts can answer only with the actions that a person has.

The Spotlight and [Pages](handoff/pages.md) use this boundary. A guide, sound and a spoken account of the picture for somebody who cannot see it can follow.

| Notice | Says | Known from |
|---|---|---|
| The view | What is chosen, the pin, the width, the date, the pace, the stage and the layers | The plan of the picture |
| In the picture | The named things on the screen, with the kind and the size of each | The plan of the picture |
| Mapped globe | While available, the [surface geometry](decisions/0275-showing-a-surface.md) for placing dated marks using the current projection | The plan of the picture |
| Pointed at | The thing under the pointer, what it is made of, and its source | The picture of identities, read back a moment later |
| Picked | The thing that a person clicked or chose | The same picture |
| Crossed | A stage, a thing or a level was entered or left | The brain |
| Passed | A happening that the date has just run over, or is about to reach | The index of time |
| Settled | The picture is complete for this view, or is still coarse, and why | The loader and the clock |

There is one notice for each picture that differs from the one before, and it holds the view, how settled it is, the names of what is in it with the place of each, and which actions it is the first to show. Every action is answered once: it is done, or it is refused with the reason ([D-0053](decisions/0053-one-door.md)). Two more notices say how the chip does and how the line does. With them the page always says why there is no picture ([D-0056](decisions/0056-the-page-says-what-it-waits-for.md)). One more answers whoever looks for a thing or a moment by its name ([D-0222](decisions/0222-a-search-by-name.md)).

Four rules keep the telling safe.

- **Notices are plain data.** Names, numbers and sources. No pixels, and nothing of the engine's insides.
- **Each one says which picture and which release it belongs to.** A listener never acts on an answer that is out of date.
- **Telling never slows a picture.** Notices leave after the picture is sent. A listener that falls behind gets the latest state, and misses what lay between. It still hears what became of each action.
- **Whatever comes back is an ordinary action.** A listener cannot draw into the picture, and cannot change the block.

Most of this is expected to cost little, because the plan for a picture is already the list of what is in it. The rig measures what it costs.

### What a Spotlight, a lens and a story also need

These are design targets. Opening a view and several other actions already exist. The live [action list](../engine/act/actions.ts) and [notices](../engine/act/notices.ts) define today's interface. The remaining controls need a general design and tests, including a way to stop and resume a Story.

| Intended control | Needed by |
|---|---|
| Open a whole view at once | A link |
| Follow a journey: stops with times, against a clock given from outside. Hold, and go on | A Story, with or without audio |
| Load ahead for a journey | A path that is known ahead |
| Show layers: a set, a filter, a look | A lens that shows only some animals |
| Mark many things, by ids or by a filter, in a named style. Clear marks | Picking a branch of the tree of life marks its animals on the globe |
| Ask for rows that have no place: by id, by relation, by years | The tree of life, drawn by the page |
| Ask which happenings lie in a stretch of years, at a width and a rank | The ticks on the line of time |
| Ask what can be chosen at this date | A spoken guide |
| Ask what pace suits this view | The Spotlight's offer of a pace |
| Say what the pin follows, and which substance it lands on | The view |

| Notice to add | Says |
|---|---|
| Travel | A journey started, reached a stop, ended, or was interrupted by the person |
| The state of what is chosen | It is there, not there yet, gone, or has become another thing |
| What can be chosen has changed | Things appeared or ended as the date moved |
| The quality in force changed, or the device was lost and is back | Why a picture is coarse |
| How sure | The thing pointed at is an example, typical, slowed, or untested |

Two things that looked as if they sat on top belong to the engine in part.

- **The engine knows layers.** A lens is a name, kept on top, for some layers and a program.
- **A journey is a record in the contract.** The engine reads it to load ahead, the rig plays it and a story is built on it. Music and cards stay on top.

## What sits on top

[A published atlas](decisions/0277-world-borders.md) can share one projection across many rings. The site reads its dated records, draws only what the globe shows and links a selection to Pages. The engine knows how a region projects. The atlas supplies the evidence about its history.

[Small dated contributions](decisions/0276-dated-geography.md) use points, lines, regions and optional tracks. A View asks the public engine helpers to sample a file at the shown date and project it onto the shown surface. A file has no executable behaviour. [A change to the physical world](handoff/contributions.md) goes through a reviewed recipe or implementation, keeping the specialised work of a collision out of the path of an ordinary life.

[Pages](decisions/0273-the-pages-window.md) reads public notices in a separate window. Its links, history and figures stay independent. A dock changes the space the engine draws into. Opening a mark in [History](handoff/history.md) pins a reading. An explicit visit calls the same control API available to a harness ([D-0274](decisions/0274-one-universe-and-pages.md)).

**A View** expresses a subject through layers and dated features. A feature can lead to several articles. A subject in **Pages** has meaning independently of any camera state. An explicit visit or Story can lead from the subject to a place and date. Simply following a citation, reading or touching a diagram leaves the world alone. Keep the engine's camera record `View` and the reader's notion of a subject separate. See [the glossary](glossary.md#omnia-and-the-engine).

Everything from here to the promises sits on top of the engine and its contents, and is part of neither. The requirement on the engine is only that such things can be built with the notices and the actions, and with nothing else.

| Intended capabilities, including proposed extensions | It makes possible |
|---|---|
| Notices of the view, of what is in the picture, and of what is pointed at or picked | The Spotlight, a reading page, a spoken account of the picture |
| Actions to open a view, zoom, turn, choose, travel, follow a journey, set the date and the pace, show layers and mark things | Stories, guides and agents |
| Sets of data found by place, width and date | Cues and lenses |
| A link for any view | A place in a story that can be shared |
| A look for speed at any pace, and a notice of what was passed | A story that races and still reads, and the offer to go back and watch |

The test is the one used for assets. Build a cue, a lens and a story in the site using the public interface, leaving the engine unchanged. Run the same guided tour from a harness with the site absent. The following sections describe the intended use.

Three things that the first design placed on top are engine work, and are named so: loading ahead along a known path, holding a path to a clock given from outside, and the ring of light that marks a thing.

## On top: the Spotlight and lenses

The Spotlight is a proposed way for Pages to choose a cue about the current picture. It belongs in the reader. The reader can also start with a question that has no place on a map.

- **It listens.** From the view, what is in the picture, and what is pointed at or picked, it gathers every cue that applies.
- **It chooses one.** The closest match in place, width and date wins, then what its author ranked higher, then what has not been shown lately.
- **It shows it.** Words, a picture or a small live diagram, always with the source.
- **It can act.** It offers a place and date to go to, a journey, a pace that suits what is on the screen, or the way down into what a thing is made of. It offers, and the person decides. It can also ask the engine to mark the thing it speaks of, with a ring of light in the picture.

A cue is written by recipe, like a row in a set of data: where, at what widths and at what dates it applies, what to show, and its source. Cues are kept beside the block and not in it, because the block holds what is known and a cue holds what we choose to point out. A cue may name a small program for the panel, and a program can read notices and send actions and nothing else. A program written by a stranger runs in a sealed frame, which is designed before milestone 6.

A lens describes the layers and behaviour behind a knowledge View. The engine supplies common drawing and controls. The site interprets the subject, the connection to Pages and the evidence behind each feature.

Consider a proposed View of evolution. At the scale of the Earth it lays the paths of chosen animals over the globe, as lines with dates and with how sure each one is. The Spotlight runs the tree of life, and as the date moves forward the paths lengthen and the tree grows branches, both from the one date. Picking a branch marks its animals on the globe, and picking an animal lights its branch.

The engine draws the universe, and the page draws about it. A tree of descent, a chart or a line of time is drawn by the page, from the same block and the same date.

## On top: stories

**A guided tour is scripted control of the Block Universe** (R77). A caller sends ordinary actions and can use the resulting notices to decide what to do next. The website can initiate the script, an agent can generate it in response to a question, and a harness can replay it. The tour requires no article, site storage, player in Pages or special camera. The engine never has to know why the visitor is watching.

| What | Where it belongs |
|---|---|
| The current world state and commands | The engine exposes [`act` and `listen`](../engine/act/engine.ts). The same actions apply to all callers |
| The sequence, timing and choice of the next action | The caller or a script it invokes. Actions can be generated one by one. A prepared [journey](../contract/journeys.ts) with stops and leg times is convenient when the path is known |
| The Story someone tells during the tour | Any interested client. Pages can follow notices to display sources, words, diagrams or audio. The same journey also works in silence with no reader |

The current API accepts [individual actions](../engine/act/actions.ts). There is no public command for a whole timed journey. A script can already drive the individual controls. A general facility to follow a known path against an external clock, hold, resume or load ahead is a proposed optimisation. It can serve all clients. Keep it optional for scripts whose next step is still unknown.

- **Time in a script and time in the block differ.** A few seconds of a tour may cross a million years. The date comes from the requested view or pace. Optional narration must be able to join late without changing the world.
- **The visitor can take over.** Direct input ends the guided movement within one picture. Stop submitting future actions and discard stale replies. A caller may retain a position to resume when asked. No background action may reclaim the controls.
- **A tour uses the ordinary limits.** It cannot edit the block, bypass the fixed ground tilt or change which objects exist. A stop can be shared as a normal world link.
- **The author has choices.** A recorder can collect stops from notices. An agent can work out a path on demand. A teacher can reuse one path with different explanations. None of these requires a second implementation of travel.

The [worked check](handoff/knowledge.md#what-would-prove-the-design) uses the seasons. The [rig](../apps/rig/journeys/ride.ts) is an example of an independent caller using journeys. The longer term design applies the same public controls to all of them.

## What must always hold

Twenty-three promises. A change that breaks one does not go in. [gates.md](gates.md) gives each promise its test in full, where the test runs, the number that passes, and the milestone at which it must first pass.

A test knows the answer without the engine wherever the answer is a decision. Pictures have no such answer. They are held by photographs, by fixtures with exact answers, and by the owner's eye.

| No. | Promise | Test |
|---|---|---|
| 1 | A settled picture follows from the view and the window alone | 1,000 random settled views, each reached by three routes: travel and then set the date, set the date and then travel, and open the link. The plans are equal field by field, and pixels are compared on a sample |
| 2 | The visitor is never lost | 10,000 changes of date, choice and width at once, and every start and end one tick before, on and after. No date is ever changed for the person, and no width but in a view of most of the whole, which goes along as that grows. The chosen thing is never swapped for a neighbour, and the angles return when it exists again |
| 3 | Always in, always out | The cook cuts date and scale at every start and end. In every piece it finds a true picture, typical ground, a labelled diagram, a plain "nothing here", or a plain "not made yet". In a settled picture, a tile stretched beyond four times its size does not count |
| 4 | A crossing matches, in scale and in time | `tools/prove` draws both sides of every sort of crossing and compares them against the pass mark. Each is filmed going in, coming out, with tiles arriving late, and with the date run across it |
| 5 | A parent stands alone | Withhold every page of the Earth and run the Solar System. Its mark, light and shadow are right, and nothing of its inside is asked for. A choice made when it is 32, 128, 192 and 256 pixels across always has a dated picture to show |
| 6 | Time is exact, and any date opens directly | 10,000 random dates, and every birth and end one tick before, on and after, checked against a search through everything |
| 7 | There is always something true to draw | Withhold all new data for 2 s during a zoom and a change of date together. No hole appears, and nothing from another age stands in. What is held may be stretched, and is told as coarse. After a cold jump with nothing held, the picture before stays until the first page of the new place is here. From then on the ruler and the date are right, and whatever has not come is told as a plain "not here yet". There is never a wrong picture |
| 8 | The room is fixed | Two things in detail at most, and everything else that is held, inside one limit counted from the engine's own pools. Load changes how fine a picture is, and never what is in it |
| 9 | Nothing waits | No step on the path of a picture blocks on the network, on a shader being built, or on an answer from the chip. A run with data and shaders made slow shows no late picture |
| 10 | Everything is an action | No button does what a program cannot. A person's session, replayed as actions, gives equal settled plans |
| 11 | The universe tells what it shows | A panel built only on the notices and the actions stays in step with the picture. A slow listener delays no picture. When the page's thread is held for a second, pictures go on and input waits. None acts on an old answer |
| 12 | Any pace can be drawn | Named stretches of a system's life at a million years a second. Nothing flickers or runs backwards, the cost stays inside the limits, and four fixtures with exact answers match them |
| 13 | What sits on top needs nothing new | A Spotlight, a lens and a story are built in the site with the notices and the actions alone. Any input stops a story within one picture |
| 14 | The engine names nothing | No id from the block and no number of our world is in the code. A second, made-up world passes every test unchanged. Adding and then removing a happening changes exactly the pages that the cook's record of dependencies predicts: its own, the marks its ancestors hold, the host's pages inside the place and years of its declared effects, and the directory pages over them |
| 15 | Change costs only what changes | Drag the date through the busiest century of a town. Only the short bands are fetched, and what stayed is not fetched again while it is held |
| 16 | It is on time | Four 20-minute journeys on each measure laptop, inside every limit of [limits.md](limits.md) |
| 17 | What is shown says how sure it is | For 1,000 random pixels of settled views, "ask what is there" returns a source or one of the marks: an example, typical, slowed, untested |
| 18 | Nothing flashes | A flash meter runs over every journey of the rig and every story. Brightness over a quarter of the picture never rises and falls again more than three times a second, at any pace |
| 19 | A lost device comes back | Lose the device in mid-journey, once alone and once with the process of the browser that drives it. The same view returns within 3 s of getting a device again |
| 20 | Lines and places hold still | Through a zoom and a change of band, strokes stray at most 0.5 pixel for 95% of cases, and none jumps more than 1 pixel without a cause. A pinned point drifts at most 0.1 pixel |
| 21 | A link outlives a correction and a removal | Cook a release and make links. Cook a second with one correction and one removal. Each link opens the same view in the second, and says what changed |
| 22 | The cook repeats itself | The same inputs give the same page names on two machines. A partial cook gives exactly what a clean cook gives |
| 23 | Any page is two requests away | From the root and the page of the chosen thing, every page of the tiny worlds is reached in at most two requests one after another, and the first page of a thing just chosen in one |

Places stay exact for a plain reason. Each node counts in its own numbers from its own middle, and no picture spans more than the range of one node and the mark of its child. How two things lie to each other is added up only as far as the nearest thing that both lie in, and never from the root ([D-0080](decisions/0080-how-a-place-is-added-up.md)). Three reviewers checked the spacing of 64-bit numbers at each range and found it enough: about 1 nm at the Earth's radius, and a millimetre or two across the Solar System.

## Build order

[plan.md](plan.md) carries the order of work. Its shape follows from this design.

| Milestone | What is built | Why it comes then |
|---|---|---|
| 0. The instruments | The rig, the photographs, the look tried in motion, the first contract and the oracles | The look and its cost must meet before the engine is built round them |
| 1. One thread through everything, in three parts | One join, then down to the ground and into matter, then time and the rest | The joins are the largest risk, so they are proved before any stage is made rich |
| 2 to 5. One stage made rich at a time | The Earth from orbit, up and out, down to a street, everywhere | Each rests on the thread |
| 6. Open to all | The guide, the templates and the bench, for strangers | Whether everything after the thread is only content is what the stranger tests |

## Limits, and choices still open

The fixed view gives up five things. It is better to name them now than to find them later.

- **The sky from the ground.** A sunset, the stars over a town, an eclipse seen from below. From orbit all three can be shown.
- **The far side of a thing on the ground.**
- **The inside of a building**, except as a cutaway prepared for it.
- **Two far-apart things near the ground, both large in one picture.** In space perspective shows them.
- **Free flight.**

A later kind of asset could give some of this back: a prepared look-out, drawn for one spot like a film set. The engine does not need it to be whole.

Four things in this page are expectations and not findings: that four stages are enough, that a few dozen specimens cover every material, that one level of tiles serves a picture on steep or crowded ground, and that the notices cost almost nothing to produce. Each has a test in the plan.

The choices that are the owner's are in [open-questions.md](open-questions.md), each with the answer this design has taken as assumed. The choices that are the builders' and still open are in decision note [D-0012](decisions/0012-simplifications.md), each with the milestone that decides it.

## Sources

[sources.md](sources.md) lists every source with what was taken from it. The main ones for this page are these.

| Source | What was used |
|---|---|
| The owner's words, 27 and 28 December 2026, recorded in [requirements.md](requirements.md) | The sphere, two angles and a scale. Certain things at the centre. The tree that grows with time. The fixed tilt on the ground. A look for when time runs too fast. Living things and materials under a town. The engine telling what it shows. An engine that knows kinds and never particular things. Lives that are long far out and short near the human scale |
| The Astra research report *Render a block universe on demand*, 27 December 2026 | The requirements, what is prepared and what is drawn, and the tests. Its two counterexamples on fast time: one instant gives a wrong picture at speed, and so do two averages taken apart. Its budgets are proposed and not measured |
| The second design, *Omnia, one clock across every scale*, 27 December 2026 | It reached the same architecture from the same brief. Taken from it: the chosen thing kept apart from the pin, the fixed ruler, exact time in whole numbers, one thread through all four stages first, and the check that cuts date and scale at every start and end. Its pass marks and budgets are copied into [gates.md](gates.md) and [limits.md](limits.md) as proposals |
| The handover from the block core trial, 27 December 2026 | What worked there: years on every thing, a fixed room, the coarse first. What failed: strokes that lay on the screen |
| Three independent reviews, 27 December 2026, in [review/](review/README.md) | The ten blocking fixes that this revision applies |
| [Turgot map of Paris](https://en.wikipedia.org/wiki/Turgot_map_of_Paris) | A whole city drawn from one fixed angle, published in 1739 |
| [Maxis design paper, 28 October 1997](https://linkedbyair.net/bin/The%20Sims%20Design%20Documents/117522730-The-Sims-Tech-Design-Ch10-Graphics.pdf) | Sprites with a depth buffer, rendered beforehand from models |
| [Shen, Chiang and Ma, 1999](https://ntrs.nasa.gov/citations/20000069008) | Levels in time for fields that change |
| [W3C, Understanding success criterion 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html), as read by the reviewers on 27 December 2026 | No more than three flashes in any one second over a large area |

The Planck length and the width of the observable universe are standard values. The count of powers of ten, the number of levels and the sums in the section on the middle of the zoom are our own arithmetic.
