# D-0064: When a picture is drawn

- Date: 28 December 2026
- Status: accepted. [D-0092](0092-as-sharp-and-as-smooth-as-the-screen.md) gives a fast screen up to 120 pictures a second, and closes question 30
- Decided by: the agent that measures the engine
- Raised by: the first run of the rig on a real chip, whose screen refreshes 120 times a second. The limits speak of 60 pictures a second, and the loop of the engine drew at every refresh

## Decision

**60 pictures a second, or as few above that as the screen allows.** So a picture comes at every refresh, at every second one or at every fourth. In the mode at 30 pictures a second it comes half as often as that.

| The screen refreshes | Pictures a second | In the mode at 30 |
|---|---|---|
| 60 times a second | 60 | 30 |
| 75, 90 or 100 times | 75, 90 or 100 | 37, 45 or 50 |
| 120 or 240 times | 60 | 30 |
| 144 or 165 times | 72 or 82 | 36 or 41 |
| 48 or 50 times | 48 or 50 | 24 or 25 |

**The engine finds the length of a refresh by itself, and goes on looking.** It takes the lower quarter of the last 16 steps from one refresh to the next. After slow pictures all of those are too long, so a step that is under three quarters of that length counts in its place. After a picture that came late the next one keeps its full distance.

**A picture that would come out as the one that stands is not drawn.** Promise 1 says when that is: the view, the window and all that is held for them are as they were. The loop goes on listening, and the next input is answered in the next picture as always.

## Why

**The limits.** All of them are for 60 pictures a second. A laptop with a screen of 120 would have drawn twice as many, with half the time for each. The rig already drew 60 there, by a rule of its own. Now it draws at the pace of the engine, so a run also tells how even that is.

**The length of a refresh.** No browser tells it. A window may move to another screen, and a laptop on its battery may slow its own down. A browser leaves out a refresh now and then, so a step can only seem too long. That is why a short step tells more than the middle one. In the test a browser that leaves out one refresh in forty does not change the pace, and a move from one screen to another settles within 20 refreshes. Pictures that take several refreshes each hide the short steps. Without the rule for a far shorter step the loop left out four more refreshes after them, although the pictures were quick again.

**A picture that is not drawn costs nothing.** Omnia is for study, so a view stands still while somebody reads. The test scene of the rig keeps the chip of a MacBook Pro with an M4 Pro busy for 1.2 ms of each 16.7. By my estimate an M1 needs four to six times as long. A MacBook Air has no fan, so heat that is not made at rest is room for the next journey. How much power it saves has not been measured.

## What it gives up

- A screen of 120 could show moves twice as finely. That costs up to twice the work while something moves. Question 30 asks the owner.
- On a screen of 75, 90 or 100 there is less time for a picture than at 60. No measure laptop has one so far, and the rig says so where it meets one.
- A chip that rests slows itself down, so the first picture after a rest may take longer. The rig does not time that yet.

## What it changes

`docs/design.md`: "When the date stands still", and "One engine worker". `docs/limits.md`: the mode at 30, worded for every screen. `docs/open-questions.md`: question 30. The pages of changes 0011 and 0012. In the code: `engine/run/loop.ts`, and `apps/rig/film.ts`, which uses it.

## How it is tested

- `tests/run/loop.test.ts`, on eleven screens from 30 to 240 refreshes a second: which refreshes show a picture, with a clock that counts whole milliseconds, with instants that are up to 0.2 ms off, with refreshes left out, after pictures that took 2 to 12 refreshes each, and with a window that moves from one screen to another.
- `tests/rig/film.test.ts`: a screen of 120 gets 60 pictures, all of them on time.
- That nothing is drawn at rest is tested in changes 0011 and 0012, which build the loop round it.
- It belongs to gate 16.
