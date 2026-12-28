# D-0053: One door to the engine, and one notice for each picture

- Date: 28 December 2026
- Status: accepted. It carries out what [D-0051](0051-when-the-chip-breaks-down.md) asks of the page after a breakdown, and builds the loop of [D-0064](0064-when-a-picture-is-drawn.md). In the table of [D-0007](0007-folders-and-threads.md) the row of `engine/run` gains `contract` and `limits`. How a wheel zooms and in which steps time runs follow the owner's word of the same day, that moving about is to feel like Cosmoscope
- Decided by: the agent that searches for faults, for change 0011
- Raised by: change 0011. The design says that every command is an action and that the engine tells what it shows. It did not say what becomes of an action that comes too late, or of a listener that is too slow

## Decision

**`engine/act` is the only door.** A page opens the engine on a place of its own, and gets three things to call: `act`, `listen` and `end`. An action is plain data: open a view, zoom, turn, choose, set the date, and set the pace or let time run by the flow of what is shown. Three more came with [D-0091](0091-how-moving-feels.md): let a zoom, a turn or a pace glide in over the next pictures, pick a thing, and fly to a thing or to a width. A session that was written down, a test and an agent use the same nine.

**There is one notice for each picture that differs from the one before.** It holds the number of the picture, the view, the quality, what has become of the chosen thing, whether the picture is settled, what the things in it are called and where they are drawn, what lies round the chosen thing, how time runs for what is in front ([D-0096](0096-what-stands-round-the-picture.md)), and the numbers of the actions that it is the first to show. While nothing changes nothing is drawn and nothing is told. Other notices say that the release is open, that an action was refused, how the chip and the line do, and that the engine itself broke.

**Pictures are numbered by the time that they take.** The number grows by one in each picture's time, also where a picture was left out or was not drawn. So what a run of time shows follows from the numbers, and a session can be played again without a clock. The page numbers the actions from 1.

**In each turn** the loop takes in what came, does what was asked in its order, lets time go on, has the picture drawn and tells of it. An action is in the next picture. What was going on by itself does so up to the picture before that one, also where the new one comes late. So whatever an action sets going begins with the time of one picture, and the numbers of the pictures say all of it.

**The date runs by the count of the pictures.** A run holds the date at which it began, and how many pictures' time it has lasted. So a second's worth of pictures covers the pace exactly. By the flow of what is shown the pace changes as the date goes on, and a new run begins where something else is chosen or the width changes ([D-0027](0027-each-thing-has-a-flow-of-time.md)). The picture in which time is let go still shows the date it runs from. A picture that comes late covers the time that went by, and a second at the most. So time runs on nearly from where it stood after a tab was hidden, and a machine that needs seconds for each picture still comes to the end of a zoom. Where a screen changes how many pictures there are in a second, a new run begins at the date that stands. It loses less than a nanosecond.

**What becomes of an action:**

| What happens | What the engine does |
|---|---|
| It does not fit the release | It is refused, and each fault is said in plain words |
| Its thing has no page here yet | It waits. All else that is asked for is done meanwhile |
| Something else is opened, chosen or flown to while it waits | It is refused with no fault named, because nothing was wrong with it |
| It comes before anything is shown | It is done to the first view of the release, or to the view that is asked for before it. Of several such views the last that is ready opens |
| It answers a picture, and a person has done something since | It is refused, and the words say so. Answers do not stand in each other's way |
| The turn in which it was to be done breaks | It is refused with no fault named, and so is one that waits, because it may be what broke. Nothing of that turn was done, and the next turn goes on from the last sound one |

So every action is answered once: it is done, or it is refused.

**A listener that falls behind** hears the last picture and none of those between. The last one then names all that was done in them, so nobody waits for an answer that never comes. A listener hears nothing new until it has done with the last notice, and holds up neither the engine nor another listener.

**After a breakdown** the page does the four steps of D-0051. It opens the view that stood, with the number 0, and then hands on every action that nobody has seen done. The pictures are counted on. Only an answer to the last picture still counts, because the new worker does not know what a person did before.

**The page.** One pixel of a wheel makes the picture e^0.000477 times as wide, so a notch makes 4.9%. Two fingers take the picture with them. Time stands still or runs in 15 steps each way: a second, a minute, an hour, a day, a week, a month and a year in each second, and then by tens up to 100 million years. "Faster" and "Slower" keep the way in which time runs, and "Slower" ends at a still. "Now" goes to the present of the release.

## Why

- **Numbers in place of clocks.** A test played 200 random actions, with glides, flights and time running at three paces, and wrote down the notices. Played again from them, each picture had the same view to the last bit.
- **Refusals that name no fault.** Without them an action that was overtaken would never be answered. The page would have to guess whether to go on waiting.
- **A turn that breaks does nothing.** Were half of it kept, an action would count as refused and still have moved the view, and no session could be played again.
- **What was done stays with the last picture.** A page that is held for a tenth of a second hears one picture in place of six. A recorder in it would have lost the actions of the other five.
- **Time that adds up.** On a screen of 120, each late picture counted as two where one and a half had gone by, so time ran too fast. The part that is left out is now made good at the next late picture.

## What it gives up

- A listener cannot see every picture, and is not told how many it missed. The numbers say so.
- An answer is refused after any act of a person, also one that has nothing to do with it.
- The count of pictures in a second is a whole number, and stays as it is until it is more than one off. So time can run a little too slow or too fast: by 0.6% on a screen of 165, which has 82.5 pictures in a second.
- `act` gives nothing back. Whoever wants to know what became of one action listens for it.

## What it changes

`docs/plan.md`: the table of folders. `docs/design.md`: "One engine worker" and "What the universe tells". `docs/glossary.md`: the door, and an answer. The page of change 0011. In the code: `engine/act`, `engine/run` and `apps/omnia`.

The brain and the loader are joined to the loop by [D-0054](0054-the-engine-is-joined.md), which also publishes the page. The tests below have the oracles in their place, and those of D-0054 have the real parts.

## How it is tested

- `tests/run`: every rule of the table, and the replay. In each tiny world 10,000 random actions with plain moves never change a date or a width that a person set, and nor do 300 with the moves of the oracles, which take some milliseconds each. The date of a run is held against the oracle, on and back and at both ends.
- `tests/act`: the door with a page and a worker that are made up. In the pinned Chrome, with a real worker: a listener that takes a second, a page that is held for a second, two seconds at rest, and a real breakdown.
- `tests/omnia`: the page in both tiny worlds, and a link with each fault that D-0043 names.
- It belongs to gates 10 and 11, in plain form.
