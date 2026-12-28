# Change 0011: The actions, the first notices and a plain page

- Milestone: 1, part 1a
- Needs: changes 9 and 10
- Needs the owner: no. Three assumed answers are used: a click chooses and moves nothing, what was clicked keeps its place in the picture while time runs, and a wrong link opens the first view ([open-questions.md](../open-questions.md), questions 5, 27 and 28)
- Gates it moves: 10 and 11, in plain form

## Why

Every command is an action, and the engine tells what it shows. A page, a test and an agent then all use one door, and nothing built on top can reach inside.

## Build

In `engine/act` and `engine/run`, and a plain page in `apps/omnia`.

- **Actions**: open a view, zoom, turn, choose, set the date, set the pace. Each is plain data. One that gives a view outside the release changes nothing, and is answered in plain words.
- **Notices**: the view, what is settled and why, and the state of what is chosen: there, not there yet, gone. Each says which picture and which release it belongs to, and leaves after the picture is sent.
- **`engine/run`**: the loop, the clock and the wiring, inside the worker. It is the only folder that joins the parts of the engine.
- The page hands its canvas to the worker, sends actions and listens to notices. It draws nothing into the picture.
- A link for the view in the address of the page, written when the view settles and read when the page opens. One that does not fit the release opens the first view, and the page says what was wrong with it (D-0043).
- A click chooses and moves nothing. The chosen thing is marked. A drag straight after a click turns the eye about the place in the middle of the picture (D-0041).

## Tests

- The scan of the site finds no call into the engine except through `act`.
- A listener that takes a second to answer makes no picture late.
- With the page's thread held for a second, pictures go on and input waits.
- A notice from an older picture is never acted on.
- A recorded session, replayed as actions, gives equal settled plans.
- 10,000 random actions never change a date or a width that the person set.
- A link with each fault that D-0043 names opens the first view, and the page shows the words for that fault. A link from another release opens, and the view names the release at hand.

## Done when

- A person can open a view of a tiny world, zoom, turn, choose a thing and move the date, on the software chip.
- Gates 10 and 11 pass in plain form.
- The one command is green.

## Do not

- Do not build the Spotlight, a lens, a story or the line of time. They are milestone 2, on top.
- Do not add an action that a person could not perform by hand.

## Read first

[design.md](../design.md): "How a person moves", "What the universe tells", "What sits on top". Decision notes [D-0007](../decisions/0007-folders-and-threads.md), [D-0041](../decisions/0041-the-middle-of-the-picture.md), [D-0043](../decisions/0043-an-opened-link-fits-its-release.md) and [D-0045](../decisions/0045-what-the-one-command-lets-through.md), which lets `engine/act` start the worker from `engine/run/worker.ts`.
