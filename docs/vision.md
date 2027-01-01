# The Block Universe at every scale

**[Omnia is the vision](why-omnia.md).** One place to explore all human knowledge. A visitor can travel through the Block Universe with Views and follow ideas in Pages. Together they connect a question with the world it concerns. The [Control Panel](why-omnia.md#the-control-panel) gives the visitor a stable map of ideas, Pages for investigating them and a way to introduce or remove a View at any scale. The engine makes the journey possible.

This is the detailed tour of the Block Universe. It goes through every scale in order, from the observable universe down to a material and below. It says how time behaves, what is stored or made by rule, and how one scale hands over to the next. [How the world and knowledge fit together](handoff/knowledge.md) describes the other direction, from an idea into the world.

**It decides nothing.** The owner's words are in [requirements.md](requirements.md), and [design.md](design.md) says how the engine works. Where this page differs from either, that page is right, and this one has to be mended.

**Nothing on it has been measured.** Every width, time and size here is a proposal, an estimate or a count. They stand here so that the parts can be pictured together. The page behind the link holds the number that counts.

Seven words say how far a thing has come.

| Word | Means |
|---|---|
| Decided | The owner said it, or a decision note that was accepted |
| Assumed | It was taken so that the work can go on. The owner has not confirmed it |
| Open | Nobody has settled it |
| Built | It is in `main` and has its tests |
| Tried | It can be seen at work, and is not yet drawn by the engine's own stages, or not yet proved as the design asks |
| Being built | Somebody is working on it now |
| Designed | It is written down, and nobody has begun to build it |

**The engine now goes the whole way by itself,** from the web of galaxies into one brick of New York, on [a page that is open to everybody](https://omnia-zeta-six.vercel.app/omnia/). **The local journey** is an older trial beside it, in `apps/omnia`, on one's own machine. It still shows what the engine does not yet: one neighbourhood of New York through its years ([D-0107](decisions/0107-from-survey-to-material.md)).

What is said here of the state of the work is that of 28 December 2026. [status.md](status.md) has the newest.

## What is on this page

1. [Omnia in two minutes](#omnia-in-two-minutes)
2. [What the owner wants](#what-the-owner-wants)
3. [What is true at every scale](#what-is-true-at-every-scale)
4. [A visit is a way from event to event](#a-visit-is-a-way-from-event-to-event)
5. [The whole zoom in one table](#the-whole-zoom-in-one-table)
6. [Above the satellite view: what those scales share](#above-the-satellite-view-what-those-scales-share)
7. [The scales above, one by one](#the-scales-above-one-by-one)
8. [The bridge: the satellite view](#the-bridge-the-satellite-view)
9. [Below the satellite view: facts, rules and assets](#below-the-satellite-view-facts-rules-and-assets)
10. [The scales below, one by one](#the-scales-below-one-by-one)
11. [Time at every scale](#time-at-every-scale)
12. [The small things that matter](#the-small-things-that-matter)
13. [The engine in one picture](#the-engine-in-one-picture)
14. [What comes on top](#what-comes-on-top)
15. [Decided, assumed and open](#decided-assumed-and-open)
16. [Built, tried and designed](#built-tried-and-designed)
17. [Who builds what, and in which order](#who-builds-what-and-in-which-order)
18. [Where to read on](#where-to-read-on)

## Omnia in two minutes

**A way in through an idea.** A visitor can start with a letter or a theorem. A View might show a writer’s journeys. Pages might follow an argument into logic without moving the map at all. A guided tour can bring the visitor back into the world. A script can also drive the same tour without the reader. The paragraphs below describe the intended experience. [The handoff](handoff/knowledge.md#what-works-today) separates it from what works today.

**A way in.** It begins with everything that can be seen: a web of galaxies that turns under the hand. The wheel goes in, and one galaxy grows out of the web, golden in the middle and blue along its arms. Its stars come apart and pass by on all sides. One of them is the Sun, with planets on faint trails of light. One blue point becomes a globe, with clouds, a thin rim of air and a dark side. Over New York the globe lays itself flat and turns into a drawing. The harbour comes up, then the streets, then the towers with their shadows. One house fills the picture, then one wall, then one brick. The brick opens, and the way goes on through its grains, its crystals and its molecules to one atom, and past it.

**A way through time.** The same person stays where they are and moves the date. Over New York the towers go, and lower brick houses stand in their place. Then there are a few timber houses, then woods and marsh. Over the whole Earth ice comes and goes, and the lands drift together. Among the planets the Earth is first a molten ball, then dust in a disc, then part of a cloud. At the scale of the universe everything draws together, back to the first instant.

**Both at once.** Every width is open at every date, and every date at every width. Nobody has to be at the right scale when something happens. Somebody can watch the whole galaxy while the Sun lights up in it. When they then zoom in, they find the Sun as it is at that date.

**Four things make this possible.**

- **A date can be opened directly.** The engine evaluates the prepared facts and rules for that date. It can build geometry, move shadows and draw change without simulating every earlier moment. An experiment in Pages can run on its own clock.
- **Travel has four controls.** Zoom, turn, pick a thing and move time. A Story uses those same controls. An article or a diagram has its own interactions.
- **Near the ground everything is seen from one fixed angle.** So only what that angle sees has to be made, loaded and drawn.
- **Few facts are stored, and rules make the rest out of them.**

```
   everything that can be seen
   a galaxy
   stars and black holes            THE UPPER HALF
   the Solar System                 natural light, and real depth
   a planet
  ------------------------------------------------------------
   the satellite view               THE BRIDGE: light turns into ink,
                                    depth closes, and the eye leans
  ------------------------------------------------------------
   a city as from a plane
   its blocks as an eagle sees them THE LOWER HALF
   one building, one wall           ink and colour, one fixed angle
   what the wall is made of
   crystals, cells, molecules       samples that can be turned
   atoms, and what lies in them
```

The two halves are only a way of building. Whoever uses Omnia never meets them.

## What the owner wants

The goal in one sentence, from the owner's earlier repository, whose whole spirit is to come into this engine (R60): "To compact all of human knowledge in the most visually intuitive and interactively interesting and engaging as possible."

[requirements.md](requirements.md) holds the owner's own words, each with a number. This is what they come to.

| The wish | What it asks of whoever builds |
|---|---|
| Explore "at ANY scale at ANY point in time, all of HUMAN knowledge" (R1) | One model and one way through it, and never a row of separate worlds |
| Time and scale are always smooth, as in an open world (R6) | Nobody ever waits at a border. What has not come yet is shown coarser, and never as a hole |
| "EFFICIENT, SMOOTH, CHEAP", and amazing to look at (R5) | The goal is 60 pictures a second on two ordinary laptops, a MacBook Air and one with Windows ([limits.md](limits.md)). What a picture costs goes by what is in it, and not by how much the universe holds |
| From the planets up it feels like [Cosmoscope](https://www.cosmoscope.space) (R37) | No difference in depth, in smoothness, in speed, or in how a hand moves things |
| It goes much further down than Cosmoscope does (R38) | Fewer things can be entered, and each of them all the way down |
| It looks awesome and never childish, and today's Earth can be recognised down to its buildings (R44). The owner prefers the look of animated illustration (R52) | Real buildings in their real places, drawn as an illustration. The owner's eye decides, on pictures that move |
| The laws are written once, and the universe follows from them (R46) | No scene is ever made by hand |
| As little as possible is stored (R47) | Facts and rules, in place of pictures |
| The city changes with the year at every width, also from above: its buildings, roads, banks, ports and boats (R53) | One set of records serves every width, so a house is the same house from a plane and from close by |
| The engine does not know what is important (R25, R26) | Anything can be added, changed or taken out as content, and no code changes |
| Whoever makes an asset need not know the engine (R3, R4) | An artist makes a beautiful tree once. The engine handles every place, date and light in which it will ever stand |
| The whole Earth is free to explore from above, and one part of New York goes all the way down (R50, R51) | One thin slice through everything comes first. All of New York follows (R48), and then the rest |

### What a person can watch on the Earth

These are the owner's own examples (R55). They hold the lower half to more than a city.

- "remain above Europe and watch civilisation develop over thousands of years"
- choose a city such as London, and see it "from early settlements through Roman occupation, medieval expansion, industrialisation and the present day"
- "select a forest and watch it grow, burn, recover, experience seasonal changes, become farmland, and eventually become part of a settlement"
- "select a river and observe its changing course, floodplains, surrounding vegetation, bridges, ports and settlements"
- choose a place that is under water today, and go "backwards through geological time", to "an entirely different landscape"

"Everything should feel like one continuously evolving Earth."

**One beautiful town is not the goal** (R56). New York comes first because one place has to work all the way down before many can (R50). But what is made for it has to serve "millions of different towns, cities, forests, rivers and landscapes, across thousands or millions of years, without individually programming them".

### What Omnia is not

| Out of bounds | Why |
|---|---|
| A free camera, a horizon near the ground, or a second angle there | R10 and R12 are fixed: "we CANNOT change the angle we look at the objects! it MUST be cheap but look detailed" |
| A walk down a street, or the inside of a house | Every side of everything would have to be made. A cutaway can be prepared as an asset of its own |
| A simulation that runs while somebody watches | What has to be worked out step by step is worked out beforehand, and comes out as facts with dates |
| A scene, a path or an effect written for one place | If a picture comes out wrong, the rule is mended, and never the case |
| Anything about the Earth, New York or the Moon in the code | The engine knows kinds, and never things. A check looks for it |
| A guess that is shown as a fact | Whatever a rule has made says so |
| Phones, for now | Every limit is set for two laptops |

## What is true at every scale

These twelve rules hold from the whole universe down to the last diagram. Whoever builds a scale keeps all of them.

1. **Travel in the universe has four controls.** The wheel zooms. A drag turns what is at the centre by two angles, or slides the ground. A click picks a thing. The line of time moves the date. All four work alike everywhere ([design](design.md#how-a-person-moves)).
2. **The width and the date do not pull on each other.** Moving the date never changes what is chosen, and zooming changes no date. Only the widest picture follows the date: it is as wide as the universe was then, so a view of all of it grows along ([D-0192](decisions/0192-the-ruler-ends-where-the-whole-does.md)).
3. **The physical tree changes with time.** The universe holds galaxies, a galaxy holds stars, a star holds planets. What can be chosen depends on the date. An author should be able to put an arm between a galaxy and its stars (R45). [Light and visibility across that insertion](contract-gaps.md) remain open. The [world of ideas](why-omnia.md) can have connections in many directions.
4. **Each thing has a scale and a flow of time of its own** (R41). It counts places from its own middle, so the numbers stay exact at any size. It may say how fast time is best watched there.
5. **The same place at the same date gives the same picture,** whether a person came there from a later date, from an earlier one or by a link (R47).
6. **There is always a way in, and always a way out** (R7). No zoom ends at a wall. Where nobody has made the next piece yet, the view says "not made yet". Where nothing is, it says "nothing here".
7. **There are laws, and no scenes** (R46). A train that goes by behind a tree is partly hidden because of where both stand and how large they are. Nobody ever writes that down.
8. **There are no favourites** (R25). To the engine the Earth is one ball among others. How much a thing matters is a number in its recipe, which says when its name shows. A second, made-up world proves it: the engine has to draw that one just as well, and nothing in it is ours.
9. **Only what can be seen is loaded,** no finer than the screen can show, and a few megabytes at a time. Everything held fits into a room of fixed size.
10. **Nothing waits.** Where the line or the chip is slow, the picture gets coarser. It never stops, never goes blank, and never shows another date.
11. **Nothing pretends.** What is known, what is only typical, what is an example, what is slowed down and what nobody has tested can be told apart in the picture ([look](look.md#the-four-marks)).
12. **There is one of everything:** one clock, one view, one loader, one light, one engine. No crossing is a fade between two scenes. Both sides are really drawn, and they agree ([design](design.md#crossings)).

### The five parts, as the owner names them

The owner names five parts of Omnia, and what each is responsible for (R46). They hold for the whole of it, and most of all for the ground.

| Part | What it is responsible for | Where Omnia has it | What is still missing |
|---|---|---|---|
| The world database | "Extremely compact geographical facts and dated changes" | Recipes, and the pages that the cook makes of them | A form for the facts of a whole region |
| The asset library | "Reusable visual components appropriate to geography, climate, culture and era" | Models, looks and styles that any place can name | Nothing in the engine or the cook chooses one by place and date yet |
| The temporal laws | What exists at a date, and how it changes | Exact lives, phases, orbits, plates, growth | What changes by rule between two dates that are known, such as a town |
| The physical laws | Where things can be, and how they move, grow and touch each other | Orbits, the lie of the ground, and what is worked out beforehand, such as a collision | Where typical things may stand, so that no tree grows on a road |
| The laws of drawing | What is seen, what hides what, shadows, and how much detail | The engine, from the web of galaxies to one brick | The run on two laptops that proves how fast it is |

"We author the laws once, and the universe emerges from their application." An artist makes a beautiful tree once, and the laws take care of every place, date and light in which it will ever stand. [D-0029](decisions/0029-the-laws-are-authored-once.md) holds the design against these five.

### How one scale hands over to the next

Every handover on this page goes by the same four rules, whether it leads into a galaxy or into a brick ([design](design.md#crossings)).

1. **The outer thing always knows the outside of the inner one, at every date:** where it is, how large it is, its colour, its light and its lean. So the Solar System can run through billions of years without one page of the Earth. And whoever clicks on the Earth has a true picture of it at once.
2. **For a stretch of the zoom both could draw it, and there they must agree:** the same place, the same size, the same turn, the same light. The outside is made from the inside, by reducing it. So they agree because they are one thing.
3. **Every point of the picture belongs to one of the two.** The inner thing owns what lies within its outline, and the outer one owns the rest. Two pictures are never faded over each other.
4. **The zoom does the rest.** The inner thing grows until it fills the picture, and the outer one leaves by the edges. Going out, the same happens backward.

**The inner thing is loaded early.** A click sends for its first page at once, and a zoom asks for what comes next before it is needed. If a page is late, what the outer thing holds is shown for longer, and gets coarser as it grows. So a slow line makes a handover less sharp, and never makes a hole.

```
        far off                on the way in               inside

    . . . . . . . .         . .  _______  . .        +----------------+
    . . . . o . . .         . . /       \ . .        |                |
    . . . . . . . .         . . \_______/ . .        |                |
    . . . . . . . .         . . . . . . . . .        +----------------+

    a point, drawn          its own picture,         it fills the picture,
    by what lies            within its outline.      and what lay round it
    round it                Both sides agree         has left by the edges
```

**Three things look after the handovers.**

- `npm run prove` draws both sides of every crossing between a mark and a globe. It names each one that jumps by more than a quarter of a pixel, or whose light is off by more than 2% (proposed, [D-0034](decisions/0034-how-a-crossing-is-proved.md)).
- `npm run film` draws any way through the page picture by picture, as a visitor has it, and names each place where one picture does not go over evenly into the next ([D-0194](decisions/0194-a-way-is-filmed-on-the-page.md)).
- [handovers.md](handovers.md) has one line for each handover, in scale, in time and in theme: what was seen there, whether it holds, and who mends what does not. One agent always watches them (R63).

## A visit is a way from event to event

Omnia is a block universe (R60). All of space and all of time are there at once, as every picture of a finished film is there before anybody watches it. At any date the whole has exactly one state, from the galaxies down to a single street.

**What a person sees is one event: a place and a moment together.** The Earth on the day of the great impact is one event. The Earth this morning is another. A visit is a way through such events, and nothing in the block ever changes because somebody looked.

Three things follow for whoever builds.

**A way through time is a journey, just as a way through space is.** A billion years back is a way like that to another star. It has a start and an end, and whatever lies between them passes by. So time has handovers of its own, and each gets the same care as one of scale.

**Something changes at every scale in every age.** Galaxies draw together over billions of years, and stars are born over millions. Lands drift, ice comes and goes, towns grow and vanish, shadows go round once a day, and a heart beats once a second. [time-and-scale.md](time-and-scale.md) has the table: what there is to see at each scale in each age, what of it is drawn today, and how fast it is best watched.

**So how close and how fast belong together.** Whoever looks at the whole galaxy wants a hundred million years a second, and whoever looks at a street wants an hour. The engine offers the pace at which there is something to see, and shows which one it is. The person can always set another.

| What a block universe asks | How Omnia has it |
|---|---|
| One date for all that is in the picture, near and far | Built. The stars behind a planet stand where they stood at its date |
| Any date by any way gives the same picture | Built. Gate 1 holds it with every build |
| Time goes as fast as there is something to see | Built ([D-0027](decisions/0027-each-thing-has-a-flow-of-time.md)) |
| What goes too fast to be seen is shown as its mean | Built for hours, days and orbits ([D-0190](decisions/0190-one-hour-and-one-day-at-speed.md)). Designed for a town and its traffic |
| One can come as close to a moment as to a thing | In part. The line of time counts whole nanoseconds, so inflation has no room on it yet |
| Before a thing is there, its place shows what it came from | In part. The Sun has its cloud and its disc. Where no recipe tells of anything before, the view says "not there yet" |
| Each thing says by itself how far off it still counts, and for how long a stretch of time | Built for what stands on the ground ([D-0130](decisions/0130-what-stands-on-the-ground.md), [D-0131](decisions/0131-who-is-drawn-and-when.md)) |
| For each sort of star there is a true one to see: a giant, a dwarf, a pulsar, a black hole | Planned |
| Whatever anybody knows fits in, once it says where, when, how sure and from whom | Built for what the eleven kinds can draw. Designed for sets of data that strangers bring |

## The whole zoom in one table

The width is the length of the short side of the picture. Where one scale ends and the next begins is a proposal, and nobody should feel it.

| Scale | Width | What fills the picture | How it is seen | The look |
|---|---|---|---|---|
| The whole universe | 93 billion to 10 million light years | The web of galaxies | In depth | Natural light |
| A galaxy | 10 million to 1,000 light years | Stars, gas and dust, and other galaxies behind | In depth | Natural light |
| Stars and black holes | 1,000 light years to 1, and each star from close by | Suns on every side, and the one that was picked | In depth | Natural light |
| The Solar System | 1 light year to 290,000 km | The Sun, planets, moons, and their trails | In depth. The stars hold still | Natural light |
| A planet | 290,000 to 1,900 km | One globe with land, sea, ice, clouds and air | In depth. The ground holds still | Natural light |
| The satellite view | 1,900 to 40 km | Coasts, hills, and a city as a whole | The depth closes, and then the eye leans | Goes over into ink and colour |
| As from a plane | 40 to 5 km | Streets, blocks and the tallest towers | Flat, at one fixed angle | Ink and colour |
| As an eagle sees it | 5 km to 150 m | Each building and each tree, with its shadow | The same | Ink and colour |
| One object | 150 m to 50 cm | One building, then one wall | The same | Ink and colour |
| Its material | 50 cm to 1 mm | Bricks and mortar, then a piece that is held up | The same, and then it can be turned | Natural light (assumed) |
| Small life, crystals, molecules | 1 mm to 1 nm | Cells, grains, the frame of a crystal | A sample that can be turned | Natural light (assumed) |
| Atoms and below | 1 nm to 1.6 × 10⁻³⁵ m | An atom, its nucleus, and then labelled diagrams | The same | Natural light, then pencil |

From end to end that is 62 powers of ten. At one power of ten a second the whole way takes about a minute.

**A person can also choose how all of this is painted** (R52). The settings offer five themes, and one at a time draws the Earth. It changes neither the place nor the date nor what is chosen ([D-0174](decisions/0174-a-theme-is-a-row-of-numbers.md)). The engine opens in ink and colour, and the last column of the table says what that one shows. Survey keeps natural light all the way down. Sunbeam, Diorama and Nocturne come in where the globe goes over into ink and colour, and space is the same in all five.

## Above the satellite view: what those scales share

Two models stand behind the upper half. [Cosmoscope](https://www.cosmoscope.space) is the model of how it feels. It is a site on which one zooms from everything that can be seen down to any star or planet, and sets how fast time goes. It is smooth, fast, sharp and deep. [OpenSpace](https://github.com/OpenSpace/OpenSpace) is the model of how it is built. Omnia takes over its strongest parts and stays an engine of its own, because OpenSpace cannot run in a browser and has neither the ages since the Bang nor anything below the ground ([D-0094](decisions/0094-openspace-is-the-main-reference.md)).

### Depth

In space the eye stands at a place, and sees as a camera does. A far moon is smaller than a near one. It passes in front of its planet and behind it, and the stars stand behind them all. The picture takes in 45 degrees over its short side ([D-0090](decisions/0090-space-is-seen-in-perspective.md)).

What stands in front hides what lies behind it. It goes clear when the eye would fly into it, so nobody ends up inside a planet by accident. On the way in to a globe the depth closes, because the ground is always seen flat.

### Moving

| What a person does | What happens |
|---|---|
| Turns the wheel, or pinches | The width changes by equal shares, and glides. Most of the way is done after a fifth of a second, and it ends exactly where the hand asked. From the whole globe on, what lies under the pointer stays under it |
| Drags | Among the stars the whole picture turns. Round a planet the globe turns. What faces the eye goes with the hand |
| Clicks on a thing | It gets a ring and its name, and nothing else moves. The first step in then goes to it |
| Presses "Fly here" | The eye turns to the thing, and flies forward to it within about three to six seconds. From a street it rises first, until the globe comes into view. It is fast where all is empty and slow at both ends. It arrives over the lit side, with the thing filling about half of the height |
| Does anything on the way but set a new pace | The flight is over, and the person goes on from the very picture that they see |

Round the picture the page draws a ruler for the width, a line of time with its paces, names, and the settings. A click on the ruler is a flight as well.

**Time goes on during a flight** (R43). The way is worked out anew for each picture, from where both things are at its date. So the eye arrives where the planet then is, and not where it was. OpenSpace stops its clock for a flight, and Omnia may not. [D-0091](decisions/0091-how-moving-feels.md) has all the numbers.

### What can be entered

Planets, moons, stars, black holes and galaxies, wherever somebody has written a recipe for one. A recipe is a short text that says what a thing is, where and when it was, how sure that is, and where it is known from.

Everything else out there is a crowd laid out by rule: the other stars of a galaxy, and the other galaxies of the universe. They are there to fly past, and all of them together weigh almost nothing. None of them has a name, and none can be picked. The 5,061 stars that an eye sees from the Earth are the true ones: each stands in a list with its place and its way, so Orion and the Big Dipper are there ([D-0256](decisions/0256-lights-found-one-by-one.md)). A star that matters gets a recipe, and stands among the others at its true place.

Here Omnia differs from Cosmoscope on purpose (R38). Fewer things can be entered, and each of them goes much further down.

### What can be entered at which date

The tree grows as time runs. What has not begun yet cannot be chosen, and what has ended no longer can.

| When | What can be at the centre | What is seen |
|---|---|---|
| The first 380,000 years | Our part of the universe, and the matter in it | Plasma that glows. Zooming in leads into it, down to its particles |
| Until the first stars | The same | Thin gas that cools and gathers. No lamp burns yet |
| From the first stars on, after some hundred million years | Stars, young galaxies, and soon black holes | Points of light in the dark, and discs of gas that turn into galaxies |
| About 4.6 billion years ago | The cloud of the Sun, then the Sun and its planets | A cloud falls in, becomes a disc, and planets gather in it |
| About 4.5 billion years ago | The Earth and the Moon | Molten rock, a great collision, then the first seas |
| The last few thousand years | Towns, and what stands in them | Built-up ground that grows, moves and vanishes |

The same tree at three dates:

```
the first instants      9 billion years on          today

the whole:              the whole:                  the whole:
one hot place,          a web of galaxies           a web of galaxies
growing fast             └ the Milky Way             ├ Andromeda, and others
                            └ the cloud              └ the Milky Way
                              of the Sun                ├ stars that have a name
                                                        └ the Solar System
                                                           ├ the other planets
                                                           └ the Earth
                                                              ├ the Moon
                                                              └ New York
                                                                 └ one house
                                                                    └ its brick, and
                                                                      on to one atom
```

The topmost thing is always the same one. It has ages, as a planet has: first the Bang, then the instant in which it grew enormously, then thin gas, then the web of galaxies. Everything below it comes into the tree at its birth, and leaves it at its end.

A person who has chosen the Earth and goes back past its birth keeps it chosen. The view then shows what it came from, and says that the Earth is not there yet. Coming forward again, they find it.

### The flow of time

Time starts very slowly, because so much happens in the first instants, and then goes faster and faster (R41). A recipe says so in two or three lines: a date, and how much time passes there in one second of watching.

```yaml
flow:
  - { pace: 10^-36 seconds }
  - { after: 300000000 years, pace: 300000000 years }
```

With these two lines the first seconds of watching go through inflation, which was over 10^-32 of a second after the Bang. The first 300 million years take two minutes. In between, the pace grows evenly, as a zoom does.

**Each thing can have a flow of its own.** The one that counts is that of the narrowest thing that the picture has begun to go into. So somebody at a planet sees the hours of a collision go by slowly, and for somebody who looks at the whole galaxy the same hours are nothing. As soon as a person sets a pace, theirs counts, and it is never changed for them ([D-0027](decisions/0027-each-thing-has-a-flow-of-time.md)).

**A new pace comes in by and by.** Time takes a moment to start, to stop and to go faster or slower, and it slows down before the Bang and before the present. The light and the orbits go over with it, so nothing flips ([D-0232](decisions/0232-another-pace-comes-in-by-and-by.md)). In today's world every flow is slow enough that a person can follow what moves: over the whole Earth a day takes 12 seconds ([D-0230](decisions/0230-today-runs-at-its-own-pace.md)). Time runs slower the closer the picture is. From a kilometre wide down, a car takes seven to ten seconds to cross it, and in a picture of one house time runs as the clock on the wall does ([D-0231](decisions/0231-the-closer-the-slower.md)).

### Light

Space and globes are seen in natural light, as a good camera would show them. A sun lights one side of a planet and leaves the other dark. A moon throws its shadow. A star far off is a point with a glare, and the glare goes as soon as something hides the star. An orbit is the trail of its body, bright where the body is and fainter behind it ([D-0033](decisions/0033-what-is-thin-in-space.md)).

Which lamps light a place is data, and never assumed. A world with two suns works like ours. From far off, everything that shines in a thing counts as one lamp in its middle, with the light of them all.

### What is stored, and what is loaded

Above a globe almost nothing goes over the line. The recipe of a galaxy weighs about 200 bytes, because it says what its stars are like and not where each one is ([D-0120](decisions/0120-swarms-and-clouds-by-rule.md)). The visitor's own machine makes the stars that can be seen from where the eye stands, and forgets them again. Only the true stars of the night sky come over the line, 75 KiB for all of them. The first real load on the way in is the map of a globe.

## The scales above, one by one

### The whole universe

*From 93 billion to about 10 million light years.*

| | |
|---|---|
| A person sees | Sheets and threads of galaxies round great empty places, turning in depth. At the widest it is one ball, seen from outside. Beyond its edge the ruler shows a labelled diagram with a ring for each age, and never just black |
| They can | Turn it and move time from the Bang to now. The way in opens when the Milky Way starts to form. Choose a galaxy with a recipe once its own time has come ([D-0284](decisions/0284-when-the-way-in-opens.md)) |
| It looks like | Points and small discs of light, each leaning its own way, in the colours of their stars |
| Time | The whole grows. A galaxy keeps its share of the way from the middle, so it rides outward by itself ([D-0143](decisions/0143-how-a-thing-grows.md)). On each date the ruler ends where the whole did then. So whoever looks at all of it sees it from its first spark to today ([D-0192](decisions/0192-the-ruler-ends-where-the-whole-does.md)) |
| Stored | One thing with its size by date. For the web a seed, a count, how far the empty places lie apart, and the brightest and the faintest galaxy. A few galaxies by name |
| Made by rule | Where every other galaxy lies, its size, its colour and its lean |
| Loaded | The page of that recipe, and no list of galaxies |
| How far it is | Built: a web of two million million galaxies with its gas, through all of its ages: one glow that cools and clears, the dark, the first stars along the threads, the web of today in fine threads. Designed: the diagram at the top ([change 0017](changes/0017-deep-space.md)) |

**On into a galaxy.** What lies round a thing always holds its outside: its size, its colour, its light and its lean. That is what the web shows of a galaxy that has a recipe. On the way in it grows from a point into a small disc. Where it is large enough to show more, its own stars and dust take over, at the same place, with the same lean and the same light. The rest of the web leaves by the edges of the picture. Nothing is faded over anything else.

### A galaxy

*From about 10 million to 1,000 light years.*

| | |
|---|---|
| A person sees | A wide disc with a golden middle, blue arms and dark lanes of dust. The first contents are the Milky Way and its nearest great neighbours: Andromeda, the Triangulum galaxy and the two Clouds of Magellan |
| They can | Turn it until it is seen from the edge, follow a chosen system among its stars and fly to a neighbour |
| It looks like | Light that gathers toward the middle. Old stars are golden and young ones blue, and dust takes light away. A star is a point, and never swells into a disc from afar |
| Time | At a hundred million years a second it turns. Stars go round at their own speeds. The arms are light that goes round, because arms made of the same stars would soon be wound up into a blur. Run back, the disc becomes gas with the first stars in it |
| Stored | About 200 bytes: a seed, how many stars, the brightest and the faintest, the shape, how it turns, its gas and its dust |
| Made by rule | Where each star is at any date, how bright it is, and its colour |
| Loaded | Nothing more. Stars are made in small cells as the eye comes near them |
| How far it is | Built: our galaxy with 80 billion stars, its arms, its dust and its gas, as it grows from a small knot into a disc, and its four neighbours at their true places. Beyond them 16 more out to 320 million light years, such as the Whirlpool, the Sombrero and M87, with the clusters of Virgo and Coma. Each leans and turns as the true one does ([D-0128](decisions/0128-a-galaxy-far-off-is-one-small-disc.md)) |

**On into its stars.** The disc has no wall to go through. As the eye goes in, stars that were too faint come out of the glow, and the glow gives up as much light as they bring. So the light stays the same, and no star ever pops up. By and by the disc is a band of light all round, and the nearest stars pass by.

### Stars and black holes

*From about 1,000 light years to 1.*

| | |
|---|---|
| A person sees | Suns on every side, with depth. The nearest true stars, and the brightest of them, stand at their true places, each with its name. So do the other stars that an eye sees from the Earth, without a name. The rest are typical. From close by, a star is a burning ball with a surface of its own. A black hole is a dark disc that bends the light of whatever lies behind it |
| They can | See named stars and follow a system to its planets. Individual stars stay out of reach |
| It looks like | Blue for the hottest, then white, gold, and red for the coolest. Far off there is a glare, and from close by the face of the star |
| Time | A star comes out of a cloud, burns, swells and ends. Each of these is a phase with a date, a size and a light. A birth or an end happens at one exact instant, however far off the eye is |
| Stored | For a star with a recipe: its place, its size, its light, and its phases with their dates and sources. For each other star of the night sky: its place, its way, its light and its colour |
| Made by rule | All the other stars, and the face of a star that nobody has mapped |
| Loaded | One page for the system in view, 128 KiB at most, and one with the stars of the night sky |
| How far it is | Built: the stars of the galaxy, each at a place that follows from a rule, and the Sun as a burning ball with its glare. 21 true stars within 140 light years, such as Proxima, Sirius and Arcturus, each with its own colour ([D-0127](decisions/0127-stars-one-can-fly-to.md)). The whole night sky of the Earth, whose constellations change their shape over 100,000 years. The Sun is born with a thousand others out of a dark cloud. Designed: the black hole ([plan](plan.md#milestones-2-to-6-one-stage-made-rich-at-a-time), milestone 3) |

**On into a system.** The star is still a point with a glare when its planets begin to show. At true size they would be invisible, so each has a mark, which is a point in a thin ring that keeps its size on the screen. The mark rides on the trail of its orbit. The trails grow until they fill the picture.

### The Solar System

*From 1 light year to about 290,000 km.*

| | |
|---|---|
| A person sees | The Sun, its planets and their moons, at their true distances and their true sizes. Nearly all of them are too small to be seen, so they have marks and trails |
| They can | Pick a planet or a moon, fly to it, run time and watch all of them go round, and go from a planet to its moons |
| It looks like | One lamp in the dark. Every ball has a day side and a night side, moons throw shadows, and the stars stand still behind |
| Time | At a day a second the moons go round, and at a month a second the planets. An orbit that is too fast to be followed becomes a ring. Run back 4.6 billion years, the planets go back into a disc of gas, and the disc into a cloud. The collision that made the Moon is prepared beforehand and shown by its date, in both directions |
| Stored | For each body its orbit, its turn and its lean, its size, its phases with their dates, what it is made of, and its sources |
| Made by rule | Where each body is at a date, which side is lit, and what lies in whose shadow. The craters and cracks that are finer than the map of a body ([D-0195](decisions/0195-what-has-no-ground-has-no-ink.md)) |
| Loaded | One page with the outsides of all that goes round the Sun. None of the Earth's own pages, until somebody goes there |
| How far it is | Built: the true Solar System from its cloud to today. The Sun, the planets with Pluto and 21 moons are there with their sizes, leans and turning, and so are rings, trails and marks. A disc of gas stands round the young Sun, and a great impact makes the Moon. Depth, the glide and flights are built too ([change 0014](changes/0014-depth-and-flights.md)). In part: where each planet stands. It is right on 1 January 2027, and up to 16 degrees off on other dates, or 34 for Mercury |

**On into a planet.** Under the point of the mark a ball begins to grow, and the ring fades as the ball fills it. Where the picture is 45 times as wide as the radius of the ball, one thing changes that nobody sees. Outside that width the stars hold still and the planet turns. Inside it the ground holds still under the hand and the sky goes round. At that width both give the same picture.

### A planet

*For the Earth from about 290,000 to 1,900 km.*

| | |
|---|---|
| A person sees | One globe, with land and sea, ice, clouds, a thin rim of air, and the line between day and night |
| They can | Turn it under the hand, zoom in over any point of it, and set any date. The whole Earth is free to explore in this way (R51) |
| It looks like | What a camera would show from there |
| Time | The Earth through its ages is a flat picture on a ball (R18): molten rock, the first seas, lands that ride on their plates, ice that comes and goes, where animals lived, the first towns, and borders that jump at their dates. It turns once a day, and the seasons go over it |
| Stored | Each of these is a layer with its own dates, its own sources and its own pace. An outline is kept as a grid of distances to the nearest edge. So a coast is sharp at any size, and it truly moves. Two pictures of a coast, blended, would show two faint coasts. For today there are pictures from satellites |
| Made by rule | Where land lies between two dates that are known, carried on its plate. Day and night, air and shadow |
| Loaded | The tiles that lie in the picture, as fine as the screen can show and no finer. While somebody zooms steadily there is room for about 24 KB for each |
| How far it is | Built: the globe with light, air, clouds and night, the whole true Earth of today from pictures by satellites ([D-0074](decisions/0074-the-real-earth-from-above.md)), and its ages before that: molten rock, the first sea, lands that drift for 1.8 billion years, and the ice of all ages. From 9500 BC on, 50 towns stand on it by name, each for as long as it stood. Being built: true coasts for the last 540 million years. Designed: animals, peoples and borders (milestone 2) |

The Moon, the other planets and their moons go the same way, with maps of their own. A gas giant and a star have no ground. Below their last map their recipe is to say what fills the picture, down to a first sample of gas.

**On into the satellite view.** This is the bridge, and it has a section of its own.

## The bridge: the satellite view

The satellite view of the Earth is the last picture of the upper half and the first of the lower one. Three things go over from one half to the other there. All three follow from the width alone, so going out retraces coming in.

| Width over the Earth | Depth | The look | The eye |
|---|---|---|---|
| More than 1,900 km | Full | Natural light | Looks straight down at the middle |
| 1,900 to 640 km | Closes | Goes over into ink and colour | The same |
| 640 km | None. The picture is flat | Ink and colour | The same. North is up |
| Less than 640 km | None | Ink and colour | Leans back, step by step. At 25 km it has reached 45 degrees, and stays there |

So the globe lays itself flat and becomes a drawing in one movement. While it does so it fills the picture, so there is no sky left that could show the change.

**One picture is held against itself.** Both halves draw it: New York in the middle, 637 km across, which is a tenth of the radius of the Earth, by day, straight from above, with north up. The builders of the two halves have agreed on it, and [D-0030](decisions/0030-two-halves-that-meet.md) gives the frame. The two pictures have to agree in outline, place and brightness. They are compared at three widths and at three hours of the day, by the same marks as every other crossing ([gate 4](gates.md#the-twenty-three-gates)).

**Then comes the real proof:** one flight from the Solar System to a street in New York and back, with no jump, no hole and no wait.

**Why there are two halves at all** (R49). The two ask for different work. Above, a few balls lie very far apart, and it is all places, light and flight. Below, a great many things stand on one ground, and it is all about what is loaded and how much is drawn. So each is made smooth on its own, and then they are connected.

**Why nobody will notice.** Both halves use one contract, one cook, one brain, one loader, one clock and one picture that every stage fills. Nothing in the code knows that there are two of them. Once they are joined there is no split, no seam and no second engine.

**What is there today.** The engine makes this join itself, in one movement, and in films of it every step goes over evenly into the next. Light turns into ink between 1,911 and 637 km. From there to 25 km the eye leans back, and between 12 and 6 km the city rises out of its own picture ([D-0204](decisions/0204-the-ground-rises-out-of-the-picture.md)). [handovers.md](handovers.md) has each of these. What is still missing is the flight from the Solar System to a street and back without a wait, on a laptop that counts.

## Below the satellite view: facts, rules and assets

Here is the heart of the lower half. It answers one question: what stands at this place at this date?

### One function

The owner’s words for it are “function ( state ) -> output”. Today’s survey is a starting point. Evidence for the place, period and particular fact takes precedence over a reconstruction (R75). The function holds a set of rules that lead back from there. Give it a place and a date, and it gives a list of what stands there: which asset, where, and how large. The engine then draws that list, and always properly.

```
what stands there  =  rules( facts of today, dated records, ways of building, place, date )
the picture        =  engine( what stands there, asset library, view, light )
```

```mermaid
flowchart LR
  facts[Facts of today] --> rules
  records[Dated records] --> rules
  ways[Ways of building] --> rules
  when[A place and a date] --> rules[The rules]
  rules --> list[A list: which asset, where, how large, from when to when, how sure]
  list --> engine[The engine]
  library[The asset library] --> engine
  view[The view and the light] --> engine
  engine --> picture[The picture]
```

The two lines know nothing of each other. A rule never knows about pictures, so a better rule needs no change in the engine. The engine never knows why a house stands somewhere, so a better picture needs no change in the rules.

Four things hold for the function.

- **It answers directly.** To open the year 1450 it does not go through the 575 years between. So any date opens at once, and is the same by every way to it.
- **It gives the same answer for ever.** What looks like chance is drawn from the id of the thing or of its plot. Each rule has a version, and one version gives the same world on every machine.
- **What is known beats what a rule makes.** Rules only fill what the facts and the records leave open.
- **One call gives every date.** Each line of the list says from when to when it holds. Moving the date then only compares dates, and nothing is worked out again.

### The facts of today

They are measured, and they are always the start. Each says where it is known from and how sure it is.

| Fact | What it holds |
|---|---|
| A building | The line round its foot, its height, and where they are known its floors, its use, its roof and its colours |
| A way | The line of a street, a path or a railway, how wide it is, and what it is paved with |
| An area | Water, landfill, a park, a square, a pier, a field, a wood |
| The ground | Its height, on a grid |

Open maps know most buildings of the Earth by their outline alone. One of them holds some 2.5 billion. About 8% of these have a height, 2% a number of floors, and fewer than one in 200 the shape of a roof (a count from the owner's brief, R47). So rules are needed for today as well, and what they add is marked as typical.

### The dated records

**Today alone cannot tell the past, because many different pasts lead to the same today.** From today's map alone the rules would make a believable 1650, and not the true one. So the function also takes whatever is known with a date. A record may be as loose as its source, such as "between 1850 and 1900".

A few sorts of record do most of the work. The examples only show the form.

| A record of | Says | Such as |
|---|---|---|
| A beginning | Where a town began, and when | "A fort at the tip, 1625" |
| How many | A number for a place at a few dates: people, houses, built-up ground | "2,500 people in 1664" |
| An old line | Where the shore or the edge of the town ran, and until when | "Until 1760 the shore ran along this street" |
| A year | When something that stands today was built | "This church, 1766" |
| Something that is gone | What it was, at which corner, how large, and from when to when it stood | "A tower of 94 m, 1890 to 1955" |
| An event | A fire, a flood, a clearing, streets that were laid out: where, when, and how much of what stood there went | "The fire of 1835, between these four streets" |

**A record can point at the map of today.** "Until then the shore ran along this street" is a few bytes long, and nobody has to draw the old shore. That is why the whole past of a city can start from a few kilobytes.

### The rules

Twelve rules run in the first version of the function. They run in this order, and none looks back at a later one.

| Rule | It decides | From |
|---|---|---|
| 1. How far the town reached | For each patch of 25 m, the year in which the town came there, and the year in which it was cleared for fields. The town grows outward from where it began, and faster along its main streets | Its beginnings, how many people it had, the land |
| 2. Made ground | For each patch of 10 m, the year in which it was filled in | Old shores with their dates |
| 3. The road out | The one road that was there before the town | Its beginnings, the streets of today |
| 4. Streets | From when each street of today was there | Rules 1 and 2 |
| 5. Lost streets | Streets that ran through what is one large block today, until that block was made | The streets and blocks of today |
| 6. The years of today's buildings | When each was built, where nobody wrote it down. A tower is never older than the year from which people could build so high | Their heights, the years that are known, rule 1, fires |
| 7. What is gone and known | It takes its ground back from the guesses, for its own years | The records of it |
| 8. Plots | How the ground along each street is shared out, once and for all time | The streets, the outlines of today |
| 9. Houses | One house after another on each plot, until the first building of today stood there. Each has two dates, a form and a style | Plots, the way of building, fires |
| 10. Piers | Piers and their sheds, as the shore moves outward | Old shores, rule 1 |
| 11. What grows | Fields, gardens, woods, and each tree | Rule 1, parks, the lie of the land |
| 12. What is afloat | Ships at the piers and under way | Piers, how many people there were |

So how dense and how high a place is built follows from how many people lived there, how far it lies from the middle of the town, and what could be built at the time.

What the first ten give holds for every date, and is kept. The last two are worked out for the date that is asked for, and never stored. A field and a ship are typical in any case, and cost little to make again.

Four things keep the rules honest.

- **A rule knows no place.** What belongs to a place stands in its records.
- **Each rule has a name and a version,** and every line that it made says so.
- **Each rule says how far beyond its tile it looks.** So a tile can be worked out with its rim alone, and two tiles agree at their edge.
- **A guess never moves something that is known.** It fills what is left.

**Whoever adds a rule says** what it reads and what it changes, how far it reaches in space and in time, what it costs, which records it needs, whether it answers for any date directly, which other rules it goes together with, and how anybody can find out how good it is.

### A way of building

**What belongs to a way of building stands in a file of its own,** and one file serves every town that was built in that way. It says how wide and how deep a plot is, from when on people could build how high, how far apart piers lay, and which houses were usual.

For each sort of house it says:

- from when to when it was built, how often in the middle of a town, and how often at its edge;
- how wide, how deep and how many floors, from the least to the most, and how high a floor is;
- which roof, which colours, what it is made of, and what it is used for;
- after how many years half of them are gone.

That is some fifteen numbers and two short lists. A historian or an artist can write it, and nobody has to know the engine for it. Eleven such sorts of house make up the first file, for the ports of North America, and take less than 1 KB when packed.

**A building keeps the look of the year in which it was built,** and not of the year that is being viewed. That is how an old church still stands among towers.

### What comes out

One line for each thing that ever stood there.

| It says | Such as |
|---|---|
| Which asset | A brick row house of the library, or an outline of its own |
| Where | So many metres to the east and to the north, how high the ground is, and which way it is turned |
| How large | Its width, its depth, its height, its roof |
| From when to when | Two exact dates |
| How sure that is | Said twice: once for the thing, and once for its dates |
| Why | The source, or the rule with its version. So a click can always tell where something is known from |

**A house that a rule made is five numbers:** how wide, how deep and how high it is, its style and its roof, with a byte for each. It needs no outline, and the engine makes its walls, windows and roof from them. Whatever is too large or too crooked for that has an outline of its own, as the buildings of today do.

**How little is enough** is still being worked out (R47). A building of today takes about 45 bytes on the pages as they are. Packed as tightly as the research can so far, it takes 4 to 6. All 2.5 billion buildings of the Earth would then come to 11 to 17 GB (estimated, from a sample of 3.2 million). Nobody ever loads that. A picture asks only for the few that are in it.

In the words of the recipes and of the code ([glossary.md](glossary.md)):

| Here | There |
|---|---|
| A fact, a dated record | A record in a recipe, with its source and its dates |
| A rule | A small program in the kit with a version of its own. It gives its answer from the facts and the date alone |
| A line of the list | A stay: one thing at one place, from its start to its end |
| An asset | A model, a template, a style or a look that many things share. The decision notes call it a piece of the library |
| The list for a whole place | Pages of stays, cut by place and by how long things last |

### One block at three dates

**The block is made up, and so is every number in it.** It measures 60 by 30 m and lies near the tip of an island. A street runs along its south side.

What is known of it:

| Facts of today, from a survey of 2026 | Dated records |
|---|---|
| House A, 15 by 30 m, 5 floors, 17.5 m high, brick | A register: A was built in 1884, and B in 1971 |
| Tower B, 45 by 30 m, 40 floors, 156 m high, glass | A map of 1890: the block is full, and cut into plots 7.5 m wide |
| The shore lies 400 m to the east | A map of 1660: the shore lies 150 m to the east. The town ends 300 m south of the block |

What the rules make of it:

- **The town came here in 1720** (rule 1). Its edge went outward by 5 m a year, and 300 m take 60 years.
- **Six plots lay where the tower stands** (rule 8), because 45 m hold six plots of 7.5 m.
- **About 23 houses stood on them, one after another** (rule 9), from 1720 to 1971. A house stands for 40 to 90 years. How long each one stood is drawn from the number of its plot, and the last ones went when the tower came. Some five more stood where house A is now, on two plots, until 1884.
- **Before 1720 there was a wood** of 40 trees, one for each 45 m² (rule 11).

What the list then holds:

| Date | On the list | How sure |
|---|---|---|
| 2026 | 2 lines: house A and tower B, exactly as measured. The shore of today | Known |
| 1900 | 7 lines: house A, which has stood since 1884, and six brick houses in place of the tower. Each is 7.5 m wide and 18 m deep, with three to five floors, so 10.2 to 17 m high | A is known. That six plots were there is known from the map. The houses on them are typical |
| 1650 | 40 lines: trees. No house. The water is 250 m closer | The shore is known from the map of 1660. The trees are typical |

Three of the seven lines of 1900, in full:

| Asset | East, north | Width, depth, height | From | To | How sure | Why |
|---|---|---|---|---|---|---|
| Its own outline | 7.5, 15 m | 15, 30, 17.5 m | 1884 | Still there | Known | Survey of 2026, register |
| Brick row house | 18.75, 9 m | 7.5, 18, 13.6 m | 1868 | 1946 | Typical | Plot: map of 1890. The rest: rule 9, version 1 |
| Brick row house | 26.25, 9 m | 7.5, 18, 10.2 m | 1851 | 1917 | Typical | The same |

What this shows:

- **Nobody wrote "in 1900 show six houses".** It follows from what was measured, three records and a few rules.
- **House A is the same house in 1900 and in 2026,** down to its colour and the stains on its wall.
- **A new find changes one record.** If a photograph turns up that shows a hall on two of the plots in 1905, the hall takes the place of what the rule had made there. Everything else stays.
- **Nobody wrote the shadows either.** At five in the afternoon the tower of 2026 throws its shadow over whatever stands behind it. In 1900 there is no tower, so there is no such shadow.
- **It weighs little.** All 30 buildings since 1720 take about 1.4 KB on pages as they are made today, at 45 bytes for each ([D-0105](decisions/0105-buildings-on-pages.md)). The facts and records that they follow from come to some 100 bytes, because only two of the 30 are known.

### It is not only houses

The same function serves everything that is on the ground. For each sort of thing the question is the same: what is the least that has to be stored?

| What | Stored | Made by rule | Always from a source |
|---|---|---|---|
| A building | Its outline or five numbers, its roof, its years | Windows, bricks, tiles, chimneys, stains | Any building that somebody can name |
| A wood | Its edge, which trees grow in it, how dense and how old they are | Each single tree. How it grows, how it goes through the seasons, how it comes back after a fire | When it burned or was cleared |
| A river | Its line, its width, its fall, its bed, and how much it carries by season | The water, the banks, how far a flood reaches | Its old courses, dams, bridges |
| Roads and railways | A net of lines, with their class and width | Carts, cars and trains, by the date, the hour and how busy it is | When each was built |
| Fields | How much land a town worked, and what grew there | Each field, and its colour by season | What is known of a single farm |
| Coasts and ice | Their outline at the dates that are known | Where they lay between two of these dates | Each of those outlines |
| Borders and peoples | Each outline with its dates | Nothing. A border is never guessed (R57) | All of it |
| People, animals, traffic | How many there were, by place and date | Each single one: where it goes, and what it wears | Everybody who has a name |

**Laws lean on one another.** The owner's example is a chain. The climate changes, and so does the rain. Then the rivers carry more or less, the harvests change, and people settle elsewhere. The roads follow them, then how densely they build, and in the end the town that one sees. Which of these links hold has to be tried out against what is known, one by one. A chain that needs the year before to work out the next one runs in the cook, and comes out as facts with dates.

**How far it is.** The first version of the function has houses, streets, shores, piers, ships, fields and trees. The templates for a river, a road and a coast are designed. How a wood comes back and how a river moves by rule is still to be found out ([contract-gaps.md](contract-gaps.md)).

### Where the function runs

**At first it is to run in the cook,** before anyone visits. What it gives goes onto pages, like everything else that stands on the ground, and the engine needs nothing new for that. **Later the same code can run on the visitor's machine,** in a worker. Then only the facts travel, which are several times smaller. What goes on step by step, such as a fire that spreads, always runs in the cook ([D-0029](decisions/0029-the-laws-are-authored-once.md)).

### What the first version shows

**It runs on a true city.** It covers 24 km² round the southern tip of Manhattan. It takes the map of today and about 3 KB more, which are the records of the city and its way of building. From these it gives every house, street, pier, field and ship at any date since 1625. Each house and pier that ever stood there is one line, 80,967 in all. The trial worked them out in 1.3 seconds on a machine in the cloud, and no laptop has timed it yet. So it is work for the cook or a worker, and never for a single picture.

Three pictures from one eye, in ink and colour, show what comes out:

| Date | What is seen |
|---|---|
| 1650 | A small town of timber houses and a fort, at the tip of the island. One road leads out through fields and woods. The shores lie further in than today |
| 1900 | Brick houses, block by block, on nearly the same streets as today. The first towers round a park, one great bridge, and piers with ships along both shores |
| 2026 | The towers of today, as the map has them |

| What in it is known | What is a guess |
|---|---|
| The buildings and streets of today. The old shores and the size of the town, as well as their sources tell. A few landmarks that are gone, one great fire, the year of the bridge | Each single old house, pier, field, tree and ship |

**The guess and the truth have the same form.** So a place gets truer with every record that somebody adds.

**The function is in `tools/past`** ([D-0182](decisions/0182-what-stood-here-before.md)), and it has worked through all five boroughs of New York. What it gives is a recipe like any other, so the engine draws it, and the date changes the town. Two things are missing. The past of the city is not on the public page yet. And the rules as a whole have been run on this one city only. The test that counts is still to come: other places, with the rules held still (R56).

Two other pieces of the function are in `main`. The importer gives single buildings their years ([D-0106](decisions/0106-years-on-the-map.md)). And the local journey draws one city by the year from a few maps: how far it had grown, its roads and bridges, its shores, and a harbour with boats ([D-0109](decisions/0109-the-city-through-time.md)). A recipe names the rules that it was made by, with their version ([D-0240](decisions/0240-rules-have-a-name-and-a-version.md)). What the contract still lacks for the function is being added: a date that a rule may draw, how sure a date is, and a house of five numbers.

### How far a guess can be trusted

Two trials held rules of this sort against a past that is known. The numbers are counts from that research, which stands beside the repository.

| The trial | What the rule was told | What came out |
|---|---|---|
| **London in 1891:** 185 km² and 860,000 houses. The rule sets rows of houses along the streets of today | The map of today, and 24 KB more: which of today's houses already stood, and roughly how densely each hectare was built | Every part of the town comes out nearly as dense as the rule was told. Single houses do not come out right. The built ground fits the truth to 0.47, where 1 is a perfect fit. By chance it would be 0.25, and with one old map that is stored it is 0.87 |
| **18 towns from 1990 to 2020,** in Europe, Africa, Asia and Australia, as satellites saw them. The rule says where a town grows next | How much was built in every five years. It had learned from five German towns, and was then held still | It did as well as a rule that had learned from the town itself. It explains about a fifth of where the towns grew. The rest is history |

Three things follow.

- **A rule cannot tell which house stood where.** It can keep to how much was built in each part of a town, once that is known. In Vienna the rule from London, held still, brought the single houses no closer to the truth at all. So a guess is always marked as one.
- **Towns grew in much the same way wherever it was tried.** So one rule may well serve the whole Earth. It still cannot take the place of a record.
- **Records are cheap, so they are stored.** Where a town grew takes some 18 bytes for each square kilometre and date. Which of today's houses already stood takes half a bit for each. One old map puts the rest right, at about 3 to 5 bytes for a house.

### What the engine does with the list

It draws it, and always in the same way. It works out by itself what hides what, where shadows fall, how much detail the size on the screen allows, and what has to be loaded. For that it needs the place, the size, the height and the outline of each thing. It never needs to know that one is a tree and another one a train.

It asks one thing more: how sure it is. A typical thing is drawn with a mark that says so.

### The asset library

The list names assets, and the library holds them: houses, doors, trees, boats, carts, lamps. It is one library for the whole Earth and for all dates, with a fixed number of assets that are used again and again. That is what makes a whole world possible: an asset is made once, with great care, and stands in a million places.

**An asset says where it suits,** and one rule chooses ([D-0029](decisions/0029-the-laws-are-authored-once.md), a proposal). The first version of the function already chooses its houses in this way. It showed what a choice has to ask for, and in which order. Each of these was left out once, to see what goes wrong.

| It asks for | Because | The answer comes from |
|---|---|---|
| 1. The date at which the thing began | This alone keeps glass out of 1900, and wooden gables out of 1950 | The list |
| 2. The way of building that is at home there | Another part of the world builds in another way | The ground, with dates |
| 3. How close it is to the middle of the town | Shops and lofts stand in the middle, wooden houses at the edge | How the town grew |
| 4. What it is used for | A dwelling, a workshop, a farm and a harbour look different | The facts, or the rules |
| 5. How much room there is | A plot has a width, and a building that is known has an outline and a height | The same |
| 6. What it is made of | Where that is known, it counts | The facts |
| 7. The climate | It says how steep a roof is and how thick a wall. For trees and fields it comes first, with the height of the land and the season | The ground |

The rule takes all assets that suit, and draws one of them by the id of the thing. So one rule serves a house in New York, a hut in the hills, a boat and a coat, and it knows none of them. **It goes by the date at which the thing began, and never by the date of the view.** So an old house keeps its face while the town round it is built anew.

**What an artist gives:** a model, what may vary in it and how far, what each surface is made of, where it suits, and the sources and rights. If they like, they add a close-up of their own, and a look for when time runs too fast.

**What an artist never has to think about:** where it is put, how it is scaled, the angle, the level of detail, the tiles, the loading, the light, the shadows, what stands in front of what, how one asset is varied a thousand times, and what happens when time runs or somebody zooms in. The cook takes the model apart for the one fixed angle. It keeps what that angle sees, and of the rest only what throws a shadow.

**From an idea to the world** it takes four steps ([the author's side](plan.md#the-authors-side) of the plan).

1. Make it, and write its recipe: what may vary, what its surfaces are made of, and where it suits.
2. `check` reads the recipe, and says in plain words what is wrong and in which line.
3. `preview` is to show it on the bench: at every width, date and pace, with what it costs, and in the places where the rule would put it. The bench is still to be built.
4. Hand it in. From then on it turns up wherever it suits, and no code changes.

**The proof is a stranger.** Somebody who does not know Omnia adds an asset, with nobody's help and no change to the engine. The build is not done before that has worked (milestone 6).

### Every asset has its own way into its material

The owner asked for this in so many words: each asset has its own animated way into its material, so that a person always has a beautiful way on when they zoom.

It is one movement in four steps.

1. **The whole thing.** A house among its neighbours, then alone.
2. **One surface.** The wall fills the picture. Its bricks, its joints and its stains come out as they get large enough to be read.
3. **The surface itself.** One brick, with its chipped edge, its pores and its grains of sand.
4. **It opens.** A small block of the material comes free, and from then on it can be turned in the hand.

**An asset without a way is not to be accepted.** Each surface of an asset names its material, and the check is to refuse an asset that leaves one out. So there is never a dead end.

**Each sort of material has a good way of its own from the start:** brick, stone, glass, metal, wood, leaves, soil, water, asphalt, skin. An artist who makes nothing special gets that one. An artist who does replaces it for their asset.

**It costs little, because it belongs to the asset and not to the place.** One close-up of a brick wall serves every brick wall on the Earth. This is a gift of building everything from a fixed number of assets: each of them can be made beautiful up to the moment at which the material takes over.

**How far it is.** One brick in a wall of SoHo goes the whole way: its house, its wall, the brick itself, and the piece of it that opens. Every other wall shows its bricks and does not open yet. An asset cannot say yet what its surfaces are made of ([contract-gaps.md](contract-gaps.md)), so for now that hangs on the thing and not on the asset.

## The scales below, one by one

Every scale down here has a version of its own, made for the size at which it is seen. **A level must look like the next one, only smaller:** the same place, the same mean colour, the same light. That is the test of every handover on this side.

**Away from New York** the whole Earth is free to explore from above (R51). For now the way in ends there at a view about 3 km across. Later, typical ground and typical towns are to fill what nobody has mapped, and are marked as typical (assumed).

### The satellite view

*From 640 to about 40 km, below the bridge. The first contents are New York and its surroundings.*

| | |
|---|---|
| A person sees | The whole city with its harbour, its islands and the land round it: coasts, hills, rivers, woods, and what is built as one mass. The widest roads show as lines |
| They can | Slide the ground under the hand, go in over any point, and set the year |
| It looks like | Flat washes of colour that come from satellite pictures, hills in relief, and a line of ink along every coast |
| Time | What is built grows and shrinks as one shape. The coast moves out where land was filled in. Woods come and go |
| Stored | The colour and the lie of the land in tiles, how far each point is from the shore, and the outline of the town by date |
| Made by rule | The light and the relief. How far the town reached between two dates that are known |
| Loaded | One level of tiles, up to about 145 for a picture |
| How far it is | Built: the change from a camera's light to washes ([D-0070](decisions/0070-the-picture-that-every-stage-fills.md)), the washes, the hills and the coasts of the real Earth with New York down to its streets ([D-0075](decisions/0075-the-ground-round-new-york.md)), and the lean of the eye ([D-0101](decisions/0101-how-the-eye-leans-and-which-way-is-up.md)). Tried: a New York that grows with the year, with its shores, its bridges and its harbour ([D-0109](decisions/0109-the-city-through-time.md)) |

**On into the view from a plane.** The widest roads were lines, and now the narrower ones come in beside them. The mass of the town breaks up along them into blocks, and the tallest buildings come first. Each block has the colour that the mass had there. The ground between them keeps the colour that the satellite saw, until the drawn streets, parks and water are large enough to take its place. They do so all over the picture at once, so no edge of them is ever seen.

### As from a plane

*From about 40 to 5 km.*

| | |
|---|---|
| A person sees | The pattern of the streets, each block as one shape with a height and a colour, and the tallest towers by themselves. Bridges, parks, piers, railways |
| They can | The same as before |
| It looks like | Ink and colour. The higher a block, the longer its shadow |
| Time | Blocks fill up and grow taller over the years. The hours move the shadows |
| Stored | Nothing new. The cook sums up the buildings beforehand |
| Made by rule | A block has the mean height and the mean colour of its houses. Whatever stands out from it is drawn by itself |
| Loaded | A few pages. A house that would be smaller than about three pixels lies in its block |
| How far it is | Built: the city rises out of its own picture between 12 and 6 km. Whole blocks stand for their houses until those are large enough, and the streets come out after them, so no part of the city is ever empty ([D-0156](decisions/0156-a-cluster-stands-for-its-houses.md)). Tried: in the local journey streets, roofs, piers and boats follow the year here (D-0109) |

**On into an eagle's view.** Where a house gets larger than about three pixels it comes out of its block, at its true place and with its true height. The block goes at the same moment, so nothing is drawn twice.

### As an eagle sees it

*From about 5 km to 150 m. The owner has seen this view in pictures, and chose ink and colour for it.*

| | |
|---|---|
| A person sees | Every building with its true outline and height, its roof, its windows and its shadow. Trees, kerbs, water, boats. Later people, animals and traffic |
| They can | Slide the ground, pick a building, ask what it is and how that is known, and run the years to watch the city rise and go |
| It looks like | An illustration of the real place: flat washes of colour, thin dark outlines, one cool shade, and always the same angle |
| Time | The hours move the shadows, and at night windows are lit. Over the years buildings come and go, each at its exact date |
| Stored | About 45 bytes for a building of today: its outline, its height, its roof, its floors, its colours, its years |
| Made by rule | Walls, windows, roofs and shadows from those bytes. The houses of the past, trees, and what goes on in the streets |
| Loaded | Pages of up to 512 things each, for what is large enough to be seen and stands long enough to be watched ([D-0131](decisions/0131-who-is-drawn-and-when.md)) |
| How far it is | Built: the middle of New York, 13 km wide, with 125,710 buildings and 108,976 trees, in five themes, by day and by night. Cars, boats and people go with the clock. Being built: all five boroughs, which come in a pack of their own because they are too large for a repository ([D-0157](decisions/0157-a-whole-city-comes-in-a-pack.md)). Tried: the city through its years, in the local journey and in `tools/past` |

People and traffic need no data of their own. A rule places them by the date, the hour and the street, and a gentle loop moves them. They are typical, and marked so.

**On into one object.** Nothing is exchanged here. The building that is in the middle grows, and the others leave by the edges. Its windows get frames and its roof gets tiles, each as soon as it is long enough on the screen to be read.

### One object

*From about 150 m to 50 cm.*

| | |
|---|---|
| A person sees | One building: its doors, its window frames, its gutters, its courses of brick. Then one stretch of its wall |
| They can | Click on a wall or a roof, and read what it is made of, how old it is and where that is known from |
| It looks like | The same ink and colour, with more to see |
| Time | The building keeps the look of the year in which it was built. Where the date leaves its life, it stays chosen, and the view says that it is gone or not there yet |
| Stored | For most buildings nothing beyond their 45 bytes. For an asset that an artist has made, its model |
| Made by rule | Courses, panes, chips and stains, all from the number of the building. So they are the same on every visit |
| Loaded | The close-up of the asset, once for all places where it stands |
| How far it is | Built: every wall has its frames, sills and single bricks, down to 3 cm ([D-0173](decisions/0173-a-wall-close-by.md)). Tried: a click finds the face of a wall or a roof and names its material. Designed: the library, and the close-ups that artists make |

**On into the material.** Wall and material are made as one thing with two halves. The outside is how brick looks on any wall. The inside is what one finds in it. Because the wall is drawn with the outside of the very brick that opens, the two match without anybody arranging it.

### Its material

*From about 50 cm to 1 mm.*

| | |
|---|---|
| A person sees | Bricks and mortar, then one brick with its pores and its sand. Then it opens, and a block of it lies there, about 2.5 cm across |
| They can | Turn it by two angles, for the first time since the satellite view |
| It looks like | Natural light on a real thing, as in a museum (assumed) |
| Time | The date decides which material it is, and in which state: a lake is water in one age and ice in another. Whatever moves goes in a gentle loop |
| Stored | One record for each material: its names, its states, its outside at several sizes, and where the way down begins ([D-0110](decisions/0110-what-a-thing-is-made-of.md)) |
| Made by rule | The pattern of pores, chips and grains |
| Loaded | One small page, shared by everything on the Earth that is made of it |
| How far it is | Built: the records of materials and states, and one brick in a real wall of SoHo that opens and can be turned. Built: [a descent from the surface under the centre](handoff/into-matter.md), sometimes by inference. Tried: seven materials on the very face that was clicked, in the local journey. They are patterns on the wall and do not open |

**How it opens.** Between about 45 and 6 cm the block takes over the wall from its middle outward. Every pixel shows either the wall or the block, and never a blend. The first picture of the block is the last picture of the wall. Only when the block has the whole picture do the two angles come free.

### Small life, crystals and molecules

*From about 1 mm to 1 nm.*

What a person finds goes by what they went into. The first three ways down are water, ice and granite.

| They go into | They pass |
|---|---|
| A pond, a river, the sea | Water fleas and algae, then a bacterium, then a virus, then a crowd of water molecules that jostle |
| Ice and snow | Bubbles, six-sided figures, then the frame in which the molecules are held |
| Granite, slate | Grains of several minerals, a hole with salt water and a bubble in it, then the frame of a crystal, atom by atom |
| A brick, a pane of glass | Grains that melted together in the fire, then a frame without order |
| Wood, a leaf, thatch | Plant cells with walls, and in green parts the bodies that catch light |
| Skin, muscle, bone | Animal cells, which have no wall |
| Air | Dust and droplets, then molecules far apart |

| | |
|---|---|
| They can | Turn whatever is held up, and go on in |
| It looks like | Clear, lit and glowing, as under a very good microscope (assumed) |
| Time | It moves in a loop that has been prepared. Where the true motion is far too fast to see, it is slowed and marked as slowed. The date only chooses which sample is there |
| Stored | Each sample once, for the whole universe: its pieces, how they lie and how they move, how large it is, and its sources |
| Made by rule | The copies: the frame of a crystal, a crowd of molecules |
| Loaded | One page for each, 128 KiB at most. No more than two are shown at once |
| How far it is | Built: how a recipe says all this, the drawing, and the ways down through pond water and granite, in small worlds of their own. Being built: the same below a brick, a leaf and a river of New York |

A sample is an example of its kind, and is marked as one. Nobody claims that these are the very atoms of that wall. A few dozen samples are expected to serve everything in the universe.

**From one sample to the next.** Each lies inside the one before it, at a place that the recipe names, and is at least eight times smaller. The inner one owns every pixel inside its own outline, and the outer one the rest. The width does everything else.

### Atoms, and what lies in them

*From about 1 nm to the Planck length, 1.6 × 10⁻³⁵ m.*

All ways meet here. A wall, a leaf, a lake and the Sun end in the same few steps.

| Step | About how large | What is seen |
|---|---|---|
| A molecule | 0.3 nm | Its atoms, and where their electrons are likely to be |
| An atom | 0.1 nm | A cloud of electrons, and in the middle a point |
| Its nucleus | A few millionths of a nanometre | Protons and neutrons packed together. The way there is long and almost empty |
| A proton | 10⁻¹⁵ m | Quarks, and what holds them |
| A quark | Below 10⁻¹⁸ m | Nobody has found a size for it. From here on there are labelled diagrams |
| What people have proposed | Down to 1.6 × 10⁻³⁵ m | Drawings in pencil: strings, loops of space. Each says that nobody has tested it |

| | |
|---|---|
| They can | Turn it, and go back out the same way to the very wall that they came from |
| Time | A brick is made of the same at every date. What fills space changes: a soup of quarks for the first 20 microseconds, then protons and neutrons, then the first nuclei, and atoms from about 380,000 years after the Bang on ([D-0242](decisions/0242-what-fills-a-thing-by-date.md)) |
| Stored | Five or six samples and a few diagrams, each with its sources |
| How far it is | Built: brick, stone, water and most materials of New York lead to the end of the ruler, and so does what fills space at every date. A few materials show only their first piece yet |

Here the zoom ends, and only here. At the other end it stops at the width of what can be seen today.

## Time at every scale

**The date is exact.** It is a day and the nanoseconds since the start of that day, for all 13.8 billion years. In the first instants it goes on after the point, far below the shortest time that physics knows ([D-0031](decisions/0031-time-finer-than-a-nanosecond.md)). Whether a thing is there is settled at the exact instant, before anything is drawn ([D-0003](decisions/0003-exact-time.md)).

**Any date opens directly.** It can be typed, picked on the line of time, or opened by a link. A date picked by hand is meant only so exactly, and one pixel of the line can hold millions of years. So the view goes to the date near by on which it is afternoon under the eye, and nobody comes to a black ball ([D-0234](decisions/0234-a-picked-date-shows-daylight.md)).

**Time runs forward, backward or not at all.** Its steps go from a second in each second of watching, through an hour, a day, a month and a year, up to a hundred million years. A new pace comes in gently, and every pace works backward as well.

**What is too fast to be seen gets a look for speed** (R28).

| How long one picture lasts in the world | What is drawn |
|---|---|
| Much shorter than the thing takes to change | The thing as it is at that instant |
| About as long, or longer | Its look for speed. An orbit becomes a ring, a turning disc long strokes, day and night one afternoon, a town one shape that grows and shrinks |
| Longer than all of it | A mark at its moment, and a tick on the line of time |

When the pace drops, the picture sharpens again. Nothing ever flickers, seems to turn backward or flashes ([design](design.md#when-time-runs-too-fast-to-show)).

**At speed the place under the eye keeps one hour of the day and one day of the year.** It is like a film for which somebody took one picture every afternoon. From about a day and a half in each second of watching, the Sun no longer goes over the globe. From about a year and a half, the globe stands still on its way round the Sun as well. The Moon and the other planets become rings one after another. When a person stops time, the date goes on to the nearest one that looks the same, so nothing moves ([D-0190](decisions/0190-one-hour-and-one-day-at-speed.md)).

**The nearer to people, the shorter the lives** (R27). A planet appears once and stays. A town comes, grows and may vanish. A house lasts some decades, and a stall on the market a day. So what stands on the ground is kept in bands by how long it lasts. Whoever drags the date through a busy century loads only what is short-lived, and the cathedral stays where it is ([D-0130](decisions/0130-what-stands-on-the-ground.md)).

### Handovers in time

The date can change what the picture is made of, just as the width can. That happens in five ways ([design](design.md#five-sorts-of-crossing-in-time)).

| What happens | What is seen |
|---|---|
| The chosen thing begins or ends | From afar its mark comes or goes at that exact instant. From close by the view goes over to what it came from, or to what lies round it, and says "not there yet" or "gone". The width and the date stay as they are |
| A body goes over into its next age, such as from molten rock to a crust | Its size, its light and its look go over together, in the time that its recipe gives |
| Something prepared goes over into something lasting, such as a collision into a globe | For a stretch of dates both are there, and they agree, just as in a handover from scale to scale |
| Two things become one, or one becomes several | What was chosen stays chosen. The view shows what became of it |
| What lies under the eye changes its state, such as a lake that freezes | It changes at one exact instant. A sample that is held up is marked as changed |

### How sure the past is

**The past comes from sources, and says so.** How sure a thing is can be seen from how it is drawn. The owner has five words for it, which stand in the second column (R57).

| How sure | The owner's word | Such as | How it shows |
|---|---|---|---|
| Known | Observed | A building that was surveyed, a border from a treaty | Drawn firmly. A click gives the source |
| Worked out from sources, or with a doubt in its date | Reconstructed | "Between 1850 and 1900" | The same, and the doubt is told |
| Typical | Estimated, or illustrative | A house that a rule put on a plot, the stains on its wall | Broken strokes and paler washes |
| Made up on purpose | Counterfactual | A history that went another way | Never mixed in with the true one. It would be an account of its own (question 14) |

Three more marks have to do with small scales, and not with the past.

| How sure | Such as | How it shows |
|---|---|---|
| An example | A molecule that stands for all of its kind | Four open corners round it |
| Slowed | Molecules that jostle | Steps behind what moves |
| Untested | Strings | Pencil |

**A border is never guessed.** Which country a place belonged to needs a source with a date. Where there is none, no border is drawn.

## The small things that matter

These are easy to miss, and each one was asked for or was learned from a picture that went wrong.

| Rule | Why |
|---|---|
| A click moves nothing. Only the first step in does | Otherwise the picture jumps whenever somebody is curious |
| Whatever a person has set, such as a pace or a date, is never changed for them | It is their view |
| Nothing slides, turns or opens because something grew. Only the hand does that | A galaxy that grows with the date must not push the picture about |
| A chosen thing stays chosen while the date is outside its life | Going back and coming forward again ends where it began |
| A chosen place rides on its land as the lands drift, unless a person asks for latitude and longitude (assumed) | Otherwise a town would slip into the sea |
| What stands in front goes clear when the eye would fly into it. Its shadow stays | Nobody ends up inside something |
| A stroke of ink lies on its thing, and never on the screen | The first engine failed here: its strokes slid when the view moved |
| A thing gets its lines when it is large enough for them, and they come in slowly | A small thing with a line all round it would be a blot. Its colour alone tells what it is |
| A coast moves. It is never blended from one picture into another | Two pictures of a coast show two faint coasts |
| A border jumps at its date | Half a border is wrong on every day |
| No star swells into a ball from afar, and none pops up | Then a sky looks like a sky, and not like a screen saver |
| All shadows in a picture come from the same lamps, that of a stone and that of a moon | Shadows that disagree are noticed at once |
| A level has the same mean colour as the next one | Otherwise the ground flashes on the way in |
| Two tiles agree at their edge, also in what a rule made there | Otherwise a seam shows |
| Small differences come from the number of a thing, and not from chance | A wall has the same stains on every visit |
| A sample is turned as it was left, when somebody comes back to it | The way back is the way in |
| The picture says so when it is still coarse, or when something is not made yet | An honest gap is better than a hole or a lie |
| Names keep their size, and only the most important ones show | A picture full of names is no picture |
| Nothing that covers a quarter of the picture flashes more than three times a second | It can make people ill |

## The engine in one picture

```mermaid
flowchart TD
  author[An author: facts, models, sources] --> recipes[Recipes]
  recipes --> cook[The cook, before anyone visits]
  cook --> pages[Pages, and the directory that says where each one lies]
  pages --> loader[The loader]
  view[A view: what is chosen, the width, the date, two angles] --> brain[The brain]
  loader --> brain
  brain --> plan[A plan of one picture]
  plan --> stages[Four stages draw]
  loader --> stages
  stages --> light[Light and look, once for all]
  light --> picture[The picture]
  picture --> told[The page is told what is shown]
  told --> hand[A person, a story or an agent acts]
  hand --> view
```

| Part | What it does | What it never does |
|---|---|---|
| Recipes | Say in plain data what there is, where, when, how sure and from which source | Name a level, a tile or a page |
| The cook | Turns recipes into small pages, at any cost, before anyone visits. Proves that every date and every width has an answer | Run while somebody waits |
| The loader | Fetches pages into a room of fixed size, the most needed first | Hold up a picture |
| The brain | Turns a view into a plan: what is there, how large, how fine, how far a crossing has gone. It is plain sums, and is tested against slow and obviously right versions | Touch the graphics chip |
| The stages | Carry the plan out. There are four: deep space, a system, a surface, a sample of matter | Decide anything |
| Light and look | Are worked once, the same for all four | Ask what a thing is |
| The door | Takes actions, and tells what is shown | Let the page reach past it |

### One picture, step by step

Somebody turns the wheel over New York.

1. The page sends one action through the door: zoom by so much, at this point of the picture.
2. The brain works out the new view, and from it a plan: this width, this date, these tiles at this level, these pages of buildings, and how far the look has gone from light to ink.
3. What is held already serves at once. Where a finer tile is not here yet, the coarser one stands in for it.
4. The loader asks for what is missing, the most needed first, and then for what the next step in will need.
5. The four stages carry the plan out, light and look are worked once for all of them, and the picture is shown.
6. The page hears what is shown now, and moves the names, the ruler and the line of time.

All six are done anew for each picture. Nothing in them waits for the line.

### What an author hands in

Everything that is drawn is of one of **eleven kinds**: a map on a globe, ground, a prop, a body, a swarm, a cloud, a catalogue of lights, lines, a prepared happening, a sample of matter, or a set of data. An author hardly meets them. They describe a river or a house, and a template turns that into kinds ([design](design.md#the-kinds-of-asset)).

**Why this makes it cheap.** One fixed angle, one level of detail for a picture, at most two things in detail at once, and everything else is a mark. Rules in place of lists. Each asset and each sample made once. And a picture that would come out like the last one is not drawn again.

**What can be relied on** is written down as twenty-three promises ([design](design.md#what-must-always-hold)), each with a test that decides ([gates.md](gates.md)). The limits on time, memory and bytes are in [limits.md](limits.md). When a laptop cannot keep up, detail gives way in a stated order, and the date, the chosen thing and the answer to the hand never do.

## What comes on top

**Views and Pages are central to Omnia.** They use the notices and actions at the [public boundary](design.md#what-sits-on-top). The first reader works. The table describes the intended whole. [What is live](handoff/knowledge.md#what-works-today) should guide an implementation.

| What | What it does |
|---|---|
| Pages | The independent website inside Omnia. A visitor follows the world or pins an article, explores ideas and sources, runs a model or starts a guided journey. The proposed Spotlight chooses a relevant cue inside Pages |
| Views | A life, a battle, animal migration, the reach of a law or a changing border, shown where place, date and scale support it. A lens selects the layers. A feature can lead to its sources and subjects |
| Guided tours and Stories | A script drives the public controls. A website, an agent or a harness can start it. A Story can accompany it, with or without sound. The visitor can take over |
| A small map | A chart in a corner, by scale and by how complex things are. Whoever points at a sort of thing on it finds its kinds, and goes there with one click |
| Sets of data | Anything with a place, a time and a source, laid over the ground. Two sets by strangers meet by place and date alone |
| Guides and agents | They use the same actions as everybody else, so an agent can show somebody round |
| The Mind | The subjects and links explored through Pages. An idea can be reached from several places and dates or explored without any physical location |

## Decided, assumed and open

### Decided by the owner

- Only zoom, two angles and time move the view (R10). On the ground there is one fixed angle (R12).
- The feel of Cosmoscope from the planets up (R37), with OpenSpace as the model of the engine (R42), and time that goes on during a flight (R43).
- One tree that grows with time, with room for a new thing between any two (R15, R45), each with a scale and a flow of its own (R41).
- Laws are written once, and as little as possible is stored (R46, R47).
- What stands at a place and a date follows from today's facts by rules: "function ( state ) -> output". The engine draws the list that comes out, and every asset has its own way into its material.
- The city changes with the year at every width, with its roads, banks, ports and boats (R53).
- What a person can watch on the Earth goes far beyond a city: peoples, forests, rivers, seas (R55). The general way to make them comes before one beautiful town (R56).
- What is guessed is never shown as known, and a border is never guessed (R57).
- Globes from space in the light of a camera, and the ground of today's Earth in ink and colour, as an illustration of the real place (R54, [D-0140](decisions/0140-ink-and-colour-on-the-ground.md)).
- Every visitor can choose a theme in the settings. One theme draws the whole view at a time, and the owner prefers the look of animated illustration (R52).
- One thin slice through everything first (R50), the whole Earth free from above (R51), and all of New York (R48).
- Two halves, made smooth on their own and then joined (R49).
- The whole spirit of the earlier repository: a block universe, with all of time at all of its scales (R60).
- The agents choose for themselves where the owner has said nothing, and write down what they chose (R62).

### Assumed, until the owner says otherwise

The owner has asked the agents to choose and not to ask (R62). So these hold, and any of them can still be changed.

- New York as it is today is filled first, and its past after that. The thin slice already moves through the years of its buildings.
- Below an object, materials and atoms are seen in natural light, and not in ink (question 35). So from 2.4 m to 10 cm every theme goes back into it ([D-0193](decisions/0193-a-theme-ends-slowly-before-a-wall.md)).
- Each piece of ground, such as a town, has one heading of its own. Far from any of them north is up (question 12).
- No theme paints space. It keeps the light of a camera (question 34).
- Where nothing is known, typical ground and typical things may be shown, marked as typical.
- Water and people move in a gentle loop while the date stands still.
- Twenty-odd smaller answers, each with what would change if it were another: [open-questions.md](open-questions.md).

### Open

| Point | What hangs on it |
|---|---|
| **Which licences Omnia itself gets** (N4). The map of New York is free for anyone to take, as its makers ask ([D-0210](decisions/0210-a-map-that-is-free-to-take.md)) | Nobody else may lawfully use the engine, and the owner may still take the map off the page |
| **Which Windows laptop is the measure, and a run of the measuring page on both** (N1, N2) | Every limit stays a proposal until then |
| **When the past of the city comes into the engine's own New York.** The function has made it, and the local journey shows some of it (D-0107, D-0182) | Whether the slice moves through time all the way down |
| **The form of a region's facts, and of the rules with their versions** | The whole past below the satellite view |
| **Where large files are to live, and what that may cost** (N5) | Everything that is larger than a repository |

### Where two pages do not agree yet

The rule on strokes asks that they lie on their things (promise 20). Ink and colour finds its lines in the picture, and so do the themes of the local journey ([D-0140](decisions/0140-ink-and-colour-on-the-ground.md), [D-0108](decisions/0108-one-view-several-looks.md)). Nobody has shown yet that such lines hold still while the view moves.

The design asks that a coast moves and is never blended. The local journey blends its shores from one estimate to the next (D-0109). That holds for the trial alone.

## Built, tried and designed

As of 28 December 2026. [status.md](status.md) is always newer.

| Part | Built | Tried | Being built, or only designed |
|---|---|---|---|
| Moving, time and the tree | The view, exact time down to the first instants, the four controls, the flow of time, how things grow, depth, the glide and flights | | |
| Deep space | The web with its gas through all its ages, our galaxy with its four neighbours and 16 true galaxies beyond them, crowds of stars by rule, 21 true stars by name, and the true night sky of the Earth | | Designed: the black hole, the diagram at the top |
| Systems and planets | The true Solar System from its cloud to today, the Earth through its ages with its drifting lands and its ice | | Being built: true coasts of the past. Designed: life, peoples and borders on the globe |
| The bridge | The way from a camera's light to ink, the lean of the eye, the city that rises out of its picture | | Designed: the proof on two laptops |
| The near ground | The middle of New York with every building, its trees, boats, cars and people, blocks for wide views, walls down to single bricks, five themes | One neighbourhood of New York through its years | Being built: all five boroughs, in a pack of their own |
| Facts, records and rules | Years for single buildings. The function itself, in `tools/past`, for all five boroughs at any date since the first town | The growth of the whole city, with its shores, bridges and harbour, from a few maps and the year. Two rules, held against the true past of London and of 18 other towns | Being built: the past of the city on the public page. Designed: a library that chooses by place and date. Not found out yet: how a wood and a river change by rule |
| Matter | [Samples and descent](handoff/into-matter.md) from a chosen material or the surface under the centre, including a SoHo brick | Seven materials on a clicked face in the separate trial | Identifying each exact sample for the reader remains open |
| On top | Public actions and notices, search for world things, settings and [the Pages reader](handoff/pages.md) | | [History](handoff/history.md) links the map and Library. Further Views and visitor-controlled Stories remain open |

**Measured: nothing.** The measuring page is built, and no measure laptop has run it. The owner tried the first globe on a MacBook Pro, which is no measure laptop, and called it "very nice and smooth". A test holds it to the work that it took on that day ([D-0071](decisions/0071-the-speed-that-was-liked.md)).

**How to see it.** [The page of the engine](https://omnia-zeta-six.vercel.app/omnia/) opens on the Earth of 22 September 2026, with New York under the eye. Turn the wheel to go in, or out. With `?world=one` or `?world=two` behind the address it opens one of the two made-up worlds. The local journey opens from a prepared release on one's own machine, and [CONTRIBUTING.md](../CONTRIBUTING.md#from-a-survey-to-a-material) says how. Its city is not published, because of the licences.

## Who builds what, and in which order

First comes the thin slice, then it is made wide, then the halves are joined, and then it is made rich. [plan.md](plan.md) has the milestones and what ends each of them.

| Work | Half | Where it is written down |
|---|---|---|
| Every handover, in scale, in time and in theme | Both | [handovers.md](handovers.md) |
| How fast it is, and what is slow | Both | [slowest.md](slowest.md) |
| Our own block through all of time | Both | [Change 0021](changes/0021-the-block-through-time.md), [time-and-scale.md](time-and-scale.md) |
| Depth, the glide and flights | Upper | [Change 0014](changes/0014-depth-and-flights.md) |
| Trails, marks, glare, and the first crossings | Upper | [Change 0013](changes/0013-system-and-first-crossings.md) |
| Stars, galaxies and the top of the ruler | Upper | [Change 0017](changes/0017-deep-space.md) |
| The globe, and the change into ink and colour | Both | [Change 0012](changes/0012-surface-far.md) |
| The way from the globe to a material in one neighbourhood | Lower | [D-0107](decisions/0107-from-survey-to-material.md) |
| The ground in the cook, then its drawing, then all five boroughs | Lower | [Change 0015](changes/0015-the-near-ground.md) |
| What stands there at which date | Lower | [Change 0018](changes/0018-lives.md) |
| The function from today's facts to any date, and how few bytes it needs | Lower | [D-0182](decisions/0182-what-stood-here-before.md), and [contract-gaps.md](contract-gaps.md) for what is missing |
| Water, ice and granite, down to the last diagram | Lower | Part 1b of [the plan](plan.md#part-1b-down) |
| What a recipe can say | Both | [Change 0019](changes/0019-what-a-recipe-could-not-say.md) |
| Loading, speed, faults and the cook | Both | [Change 0010](changes/0010-the-loader.md), [change 0008](changes/0008-the-cook.md), [limits.md](limits.md) |

**After New York** the same rules and the same library are tried where the past is known in other ways, so that nothing in them has quietly learned one city. Then come the histories of the whole Earth, and people, animals and traffic.

### Ten questions to ask of any new piece

1. Does it add a way to move? Then it is out.
2. Is there a name of a place, or a number of our own world, in the code? Then it belongs in a recipe.
3. Does it need the picture before, or the way somebody came? Then it breaks the rule that a date opens directly.
4. Is it a scene for one case? Then a rule is missing.
5. Could it be made by rule from less? Then store less.
6. Does it say from which source it is known, and how sure that is?
7. What does somebody see who zooms in on it, and who zooms on after that?
8. What does it show when time races, and at the instant before it began?
9. What is drawn while it is still on its way over the line?
10. Would somebody who does not know the engine be able to add one more of it?

## Where to read on

| You want to | Read |
|---|---|
| Know what the owner said, word for word | [requirements.md](requirements.md) |
| Build something | [AGENTS.md](../AGENTS.md), then [status.md](status.md), then the page of the change |
| Understand the engine | [design.md](design.md) |
| Draw something | [look.md](look.md), and the open points above |
| Add a thing, a place or an asset | [D-0016](decisions/0016-how-a-recipe-is-written.md), and [the author's side](plan.md#the-authors-side) of the plan |
| Know why something is as it is | [decisions/](decisions/README.md) |
| Look up a word | [glossary.md](glossary.md) |
