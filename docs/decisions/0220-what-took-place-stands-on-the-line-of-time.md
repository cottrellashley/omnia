# D-0220: What took place stands on the line of time, by name

- Date: 28 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that builds change 0019
- Raised by: the owner, who asked for "all the time scales at all scales". The line of time named round dates alone, such as "10 billion years ago". It did not say that the first stars came there, or that the dinosaurs ended. The design had left this for later

## Decision

**1. The line of time names what took place in the life that it goes over.** The names lie under the line, in the same row as the dates, each with a mark on the line. A stretch, such as the dark ages, has its name in the middle of its room.

**2. Rank decides who gets a name.** The highest comes first. But whatever took place in the thing itself, or in anything that lies in it, goes before what took place round it. So the line of the Moon names the Moon's own days first, and the line of a town those of the town. A name gets its place where its words have room beside those that already stand there. What has no room for its name still gets a mark, where no other mark lies closer than 16 pixels. The mark shows its name while a hand is on it, and the other names stand back meanwhile.

Round dates fill the room that is left. A round date of the calendar is a year, such as 1900, and is told without a day and an hour. The two ends of the line are told as finely as time runs there: by the year over a town, and by the day over a week.

**3. What belongs to a line.** All that began in the life of its thing, and took place in one of these:

- everywhere,
- in that thing, or in anything that lies in it,
- at something that the thing lies in.

So the line of the Earth names the first forests, and what befell the Sun or the whole universe since there is an Earth. It does not name what took place on another planet.

**4. A click on a name goes to its date, and time stands still there.** Somebody who clicks on a name wants to look at it. The button that lets time go on is at hand.

**5. The page says what goes on.** Beside the date stands the name of what began last, as long as it lasts, and for 3 seconds of watching at the least. Of two that began together it names the longer one, so that the words do not change halfway. At the end of a line it names nothing. Time stands still there, so what is over would be named for as long as somebody looks. On a phone the name stands under the date, at the other end of the row that tells the pace.

**6. The index of times says of each happening in what it took place.** Each entry carries the ids from the root of the tree down to its thing (`way`). Without them, a page that holds one name of a far planet would have to ask for that planet to find out whether it belongs to the line. An entry for something that took place everywhere has none.

**7. The engine asks for the first piece of that index once in a visit,** as soon as the picture lacks nothing, and tells it to the page as one notice, `happened`. It holds the 128 happenings that rank highest. The engine never lets it go.

## Why

**Names and dates in one row.** Two rows of words under one line would be a table, and a visitor reads a picture. Seen on the page at six widths, from 390 to 1,440 pixels: the universe has eight names at 1,440, five at 960 and two on a phone.

**The flow gives the room.** The line gives each second of watching the same room ([D-0027](0027-each-thing-has-a-flow-of-time.md)). The recipe of a thing already lets time go slowly where much happens. So the names lie well apart there without any rule of their own.

**The date stays above it all.** The gold mark of the date lies over every other mark, so a hand always gets hold of it.

These were left alone:

- **Names that lean, or lie on two lines, so that more of them fit.** Eight names on a line can be taken in at a look.
- **Further pieces of the index.** With more than 128 happenings, those that rank lowest are not named on the line of a small thing. Asking for the piece in which its life lies comes when a block has so many. The index is cut by date for that already.
- **What began before the life of a thing and still went on in it.** It would have to stand at the very start of the line, on the first date.

## What it gives up

- A round date can be missing where a name takes its room. The date that is shown stands in large letters over the line, and a line with few names still has its dates.
- On a phone nobody can lay a hand on a mark without tapping it. A tap goes there, and the page then says the name beside the date.

## What it changes

- [design.md](../design.md): "The line of time", and the index of times under "The directory".
- In the code: `contract/directory.ts`, `cook/directory/indexes.ts`, `engine/act/notices.ts`, `engine/run`, `engine/brain/flow.ts`, and the page in `apps/omnia`. The names of the pages that hold an index of times change, and no others.
- In `content/cosmos/universe.yaml` stand eight great moments of the universe, each with its source. In `content/cosmos/moments.yaml` stand three of our galaxy, five of the Moon, and thirteen of people from the first writing until now.

## How it is tested

- `tests/omnia/ages.test.ts`: what belongs to a line and in which order, where it stands, and what the page tells at each date. On 60 made-up lines with 30 happenings each, no words lie over others, and what is not shown lies closer than a mark to something that is.
- `tests/cook/worlds.test.ts`: the way of each entry against the tree of both tiny worlds.
- `tests/run/wire.test.ts`: the index is asked for once in a visit, and the first picture is there at the same instant whether it comes at once or five seconds late. A release that has none goes on without it.
- `tests/omnia/omnia.chip.test.ts`: on the page itself, a click on a name goes to its date, and time stands still there.
