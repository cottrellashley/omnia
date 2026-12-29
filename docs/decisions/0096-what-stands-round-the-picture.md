# D-0096: What stands round the picture

- Date: 28 December 2026
- Status: accepted. The numbers are proposals, and the look is the owner's to judge. When a name stands on the left of its mark is decided by [D-0099](0099-a-name-goes-to-the-left.md)
- Decided by: the agent that builds the way from the universe to the satellite view, for change 14
- Raised by: the owner, who wants moving about to feel as in Cosmoscope from the planets up (R37), and each thing to have its own scale and its own flow of time (R41). The plain page could only zoom, turn, and choose a thing by its id

## Decision

**The engine tells, and the page writes.** With each picture the engine tells three things more than what is drawn. The page draws its names, its ruler and its line of time from them, and works out nothing of the world by itself.

| The notice tells | What the page makes of it |
|---|---|
| What the things in the picture are called, where each is drawn and how far it reaches there: its disc, or the ring of its mark | The names over the picture, what a click hits, and the ring round what is picked |
| What lies round the thing that the picture is about, from the root of the tree down to that thing, as far as it is there at the date. Each with the width that shows it whole | The steps at the head of the page, the gold notches on the ruler, and the title |
| How time runs for what is in front, and from when to when that lives ([D-0027](0027-each-thing-has-a-flow-of-time.md)) | The line of time |

**Names.** A name stands to the right of its mark, and on the left where something else lies on the right and nothing is near on the left. While a disc grows it goes round, and stands over a large one. The names come by their rank. One that would lie on another, on something of the page, or over the edge is left out. One that stood stays until another comes over it. What fills the picture wears no name in it, because the title says it.

**A click** hits a name first, and then the smallest disc or mark under the hand, with 16 pixels round it at the least. It picks that thing, which gets a gold ring and a card with "Fly here". A click on nothing, the cross or Escape lets go of it. Two clicks, or Enter, fly there at once. A disc that fills the picture is hit by nobody, so a hand on it only turns it.

**The ruler** goes from the width of the observable universe at its top to the Planck length at its foot. A click flies to the width that it names, a drag takes the picture along, and plus and minus halve and double the width.

**The steps** at the head of the page name all that lies round the chosen thing, and what a zoom in goes on to from there ([D-0245](0245-a-zoom-in-from-the-whole-leads-home.md)). A click on one flies out or in until it fills the picture. The chosen thing stays chosen, so the way back in is still there. A planet does not lie round its moon, but far beside it. So from the Moon a click on "The Earth" flies to the Earth itself, and close to the Moon the title is never that of the Earth. At another date the row is another one: before our galaxy was there, only the universe stands in it.

**The line of time** is that of the thing in front. It goes from the first date of its life to the last, and gives each second of watching the same room. So over the whole universe the first second has a good part of the line, and over the Earth the line begins with the Earth. A click jumps to a date, and a drag moves it. The line names its two ends and round dates between them. As the picture goes over to another thing, its line comes, and the mark glides to where the same date stands on that.

**Where time ends, the story begins again.** Time runs no further than the present, because the block ends there. The button that lets it go on then shows a ring that turns back, and is called "Play again from the beginning". It goes to the first date of the line of time, and time runs by itself from there, whatever pace stood before. What could do nothing at an end is dim there: "Faster" at the present, and the button for back at the first instant.

**Time is told as people say it:** "1.14 minutes after the Big Bang", "4.57 billion years ago", "1066", "20 July 1969, 20:17 UTC". Where it runs so fast that no hour or no day could be read, that is left out.

**What an engineer wants to know is folded away** under "Details": the ids, the exact date and width, and whether the picture is settled.

## Why

- **One line of time for each thing.** On a single line for everything the whole history of people is a thousandth of a pixel wide. The other way is an overview with a window that a person widens and narrows. Here the picture is that window: whoever zooms to the Earth has the ages of the Earth.
- **The steps fly to a width, and choose nothing.** Flying to the Solar System as a thing would leave the Earth behind, and whoever zooms in again would come to the Sun.
- **Names on the right first.** To the left of its mark a name often came to stand beside the mark of another thing, and then it named the wrong one.
- **Play at the present tells a life again.** A button that does nothing seems to be broken. And a pace that somebody has set, such as an hour a second, would never come to the end of a life. Dates beyond the present are no way out, because nothing in the block says what is there then.
- **The page measures the letters itself.** How wide a name is depends on the letters of the page, which the engine does not have.

## What it gives up

- A name in a crowd may be missing, although there would be room for it over its mark or under it.
- What fills the picture cannot be picked by a click on it.
- The window of a line cannot be set by itself. Whoever wants the last century to fill the line has to zoom to something that lives as long, or types the date.
- On a line that is long in watching, a pixel can be a million years. An exact date is typed under "Details".

## What it changes

[D-0053](0053-one-door.md): what a notice holds. `docs/design.md`: "The line of time" and "Names". `docs/changes/0014-depth-and-flights.md`. `docs/status.md`. In the code: `engine/brain/called.ts` and `flow.ts`, `engine/act/notices.ts`, and `apps/omnia`.

## How it is tested

- What the engine tells, against the oracles, in `tests/brain/called.test.ts` and `tests/brain/flow.test.ts`.
- Where names stand and what a click hits, in `tests/omnia/spots.test.ts`: no name lies on another, on its own disc or on the page, and none jumps while its disc grows.
- The line and the ruler, in `tests/omnia/ages.test.ts` and `ruler.test.ts`. The words, in `words.test.ts`. What the buttons of time do at its two ends, in `ends.test.ts`.
- In the pinned Chrome, in `tests/omnia/omnia.chip.test.ts`: a pick and its card, a flight by each of the ways, the steps out and in again, the ruler, and the line of time.
- It belongs to gate 11.
