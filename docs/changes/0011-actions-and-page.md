# Change 0011: The actions, the first notices and a plain page

- Milestone: 1, part 1a
- Needs: changes 9 and 10
- Needs the owner: no. One assumed answer is used: a wrong link opens the first view ([open-questions.md](../open-questions.md), question 28). How moving feels follows [D-0091](../decisions/0091-how-moving-feels.md). This change builds the wheel, the pinch, and the steps of time with slower, faster, pause and now. [Change 14](0014-depth-and-flights.md) builds the rest
- Gates it moves: 10 in plain form, and 11 in all that needs no picture. What gate 11 asks of a picture passes in [change 0012](0012-surface-far.md), which draws the first plan

## Why

Every command is an action, and the engine tells what it shows. A page, a test and an agent then all use one door, and nothing built on top can reach inside.

## Build

In `engine/act` and `engine/run`, and a plain page in `apps/omnia`. `engine/run/parts.ts` names what the loop asks of the other parts of the engine. `engine/run/wire.ts` fills that with the loader and the brain, and `tests/run/oracles/parts.ts` with the oracles.

- **Actions**: open a view, zoom, turn, choose, set the date, and set the pace or let time run by the flow of what is shown (D-0027). Each is plain data. A turn says how far the hand has gone, to the right and upward, in widths of the picture, and the brain works out the rest (D-0047). A zoom and a date stop at the ends of the release. A view that is opened and does not fit the release changes nothing, and is answered in plain words. An action for which the brain gives nothing yet waits for its page, and is made once that is here. Every action is answered once: it is done or it is refused (D-0053).
- **Notices**: the view, what is settled and why, and the state of what is chosen: there, not there yet, gone. Each says which picture and which release it belongs to, and leaves after the picture is sent. Two more say how the chip and the line do, and the page puts them into plain words (D-0051, [D-0056](../decisions/0056-the-page-says-what-it-waits-for.md)).
- **`engine/run`**: the loop, the clock and the wiring, inside the worker. It is the only folder that joins the parts of the engine. The loop makes a plan for each picture, at the pace of `everyPicture`, and nothing draws it before change 0012. It makes none where the last one still holds (D-0064).
- `engine/act` starts the worker of `engine/run`, so the page has one door ([plan.md](../plan.md), "The repository").
- The page hands its canvas to the worker, sends actions and listens to notices. It draws nothing into the picture.
- After a breakdown of the chip the page starts another worker on a fresh canvas. It opens the view that stood, and hands on what nobody has seen done (D-0051).
- A wheel makes the picture 4.9% wider or narrower at each notch, and two fingers take it with them. Time stands still or runs in 15 named steps each way, with buttons for faster, slower, a pause and the present (D-0053).
- A link for the view in the address of the page, written when the view settles and read when the page opens. One that does not fit the release opens the first view, and the page says what was wrong with it (D-0043). Where a link says what a click has kept in detail, the way to that thing is asked for as well as the way to the chosen one.
- A thing is chosen by its id. Choosing moves nothing, and a drag straight after it turns the eye about the place in the middle of the picture (D-0041). A click on the picture, and the mark on the chosen thing, come with change 0012.

## Tests

- The scan of the site finds no call into the engine except through `act`.
- A listener that takes a second to answer makes no plan late.
- With the page's thread held for a second, plans go on and input waits.
- With a settled view at a still date and nothing that moves on the beat, two seconds go by without a plan. The next input has its plan at the next picture.
- A notice from an older picture is never acted on.
- A recorded session, replayed as actions, gives equal settled plans.
- 10,000 random actions never change a date or a width that the person set. They run with plain moves and with those of the brain, and 300 with those of the oracles. A pace that was set changes by itself in one case only: a run that comes to the start or to the present is over, and the pace is zero.
- A thing on the ground that a turn takes out of the picture is let go, and a notice says that its body is chosen now.
- A link with each fault that D-0043 names opens the first view, and the page shows the words for that fault. A link from another release opens, and the view names the release at hand.

## Done when

- The page opens a view of each tiny world, zooms, turns, chooses a thing by its id and moves the date. Its notices say what the view is, whether it is settled and why, and whether the chosen thing is there.
- Gate 10 passes in plain form, and what gate 11 asks holds for the plans.
- The one command is green.

## Do not

- Do not build the Spotlight, a lens, a story or the line of time. They are milestone 2, on top.
- Do not add an action that a person could not perform by hand.

## Read first

[design.md](../design.md): "How a person moves", "What the universe tells", "What sits on top". Decision notes [D-0007](../decisions/0007-folders-and-threads.md), [D-0041](../decisions/0041-the-middle-of-the-picture.md), [D-0043](../decisions/0043-an-opened-link-fits-its-release.md), [D-0047](../decisions/0047-a-drag-and-the-place-under-the-eye.md), [D-0053](../decisions/0053-one-door.md), [D-0064](../decisions/0064-when-a-picture-is-drawn.md) and [D-0045](../decisions/0045-what-the-one-command-lets-through.md), which lets `engine/act` start the worker from `engine/run/worker.ts`.
