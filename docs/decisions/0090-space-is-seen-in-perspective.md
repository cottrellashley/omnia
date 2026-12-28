# D-0090: Space is seen in perspective, and the ground is seen flat

- Date: 28 December 2026
- Status: accepted. The owner's words decide that space has depth (R37), so questions 3 and 27 are closed. Every number here is a proposal. What goes clear is still assumed (question 32)
- Decided by: the owner, for the depth. The agent that studied [Cosmoscope](https://www.cosmoscope.space) and OpenSpace, for how it is built
- Raised by: the owner's words that Omnia is to feel no different from Cosmoscope "at planets scales or hight then this". The design drew space flat. There a far moon is as large as a near one, no star lies behind a planet, and a planet never passes by

## Decision

**In space the eye stands at a place, and sees in perspective.** The short side of the picture takes in 45 degrees. What lies further off is smaller, a moon goes in front of its planet and behind it, and the stars stand behind them all.

**Near a ground the view is flat, which means parallel, as before.** On the way in it flattens between a width of 0.3 and of 0.1 radii of the ball that the picture is about, or lies on. For the Earth that is between 1,900 and 640 km. It goes by doublings, and starts and stops gently. What is no ball, and lies on none, keeps its perspective at every width. So everything that is prepared for the fixed tilt stays as it is, and R12 holds.

**One number says how much perspective a picture has.** It says how many widths more the picture takes in for each width that one goes further off: 0.83 in space, which is twice the tangent of 22.5 degrees, and 0 near a ground. Take a point that lies so far to the right, up, and toward the eye, all in widths. It is drawn at

`[right, up] / (1 - perspective * toward)`

With 0 that is the flat view, so one formula serves every picture. What makes the divisor 0 or less lies beside the eye or behind it, and is not drawn.

**The width is measured in the middle of the picture, on the side of a ball that faces the eye.** So in space the eye stands 1.2 widths before that place, and each step of the zoom brings it the same share closer to the ground.

**The width at a thing is that of a view which looks straight at it, with the eye as far away as it is now.** At a ball it is the width at the side that faces the eye. Every rule that compares a width with a thing takes the width there. So a far planet comes out of its mark when it is large enough in the picture, and not when it would be if it lay in the middle. It goes by how far off the eye is and not by the depth, so turning the picture brings nothing out and takes nothing in.

**When another thing is chosen, the width is measured anew at that thing, and the picture stays as it is.** From then on each step brings the eye the same share closer to the new one. The ruler goes over to the new width. It never leaves its two ends: what would lie beyond them is left over. Where the eye stands inside the chosen ball, or all but touches it, the new width is a 16th of the old one, and the rest is left over as well.

**What a click leaves over holds two numbers more** than [D-0041](0041-the-middle-of-the-picture.md) gave it, and both can be left out. One is how much perspective the picture had, because it may be flat for the one thing and deep for the other. The other is how wide the picture was before the click. What stands in front of the middle, and what goes over by the width of the picture, still counts from there. Both wear off with the rest. As the picture goes flat, how wide it was before counts for less by the same share, because a flat picture is as wide at every depth.

**A drag over a globe goes by the width at its front.** So what faces the eye keeps up with the hand in a deep picture too. A drag on the way in to what was clicked leaves both numbers as they are.

### What each thing needs

| What is drawn | In perspective |
|---|---|
| The sign of a mark | It lies where its middle is drawn, and keeps its size in the picture |
| A ball | It is found along the line of sight of each pixel. That starts at `[x, y, 0]` and goes along `[perspective * x, perspective * y, -1]`. Its outline is that of the cone that touches it |
| An orbit | Point by point, counted from where the thing is, so it is exact there. It ends where the divisor falls under 1/16, close beside the eye |
| A tile | The ground under each pixel, found along the same line of sight as the ball. Close in it is counted from the middle of the picture ([D-0055](0055-the-ground-is-told-round-the-middle-of-the-picture.md)), and that asks nothing of the perspective |
| A star | By its true place. Seen from inside a system its direction is as good as fixed, so a parent hands the sky to its children as directions |
| Depth | The order of depth goes by the divisor. Nothing is cut off for lying far behind |
| Light and shadow | They are worked in space, before the perspective, so nothing changes |

**One level of tiles still serves a picture.** It is the one that the middle needs. Toward the edge of a globe the ground is further off, but never so far that a coarser level would do. The eye sees no further round a globe than its horizon, and that is less than half of it.

### What the eye would fly into

**In space, a body in front hides what lies behind it, as it does in nature. It goes clear when the eye would fly into it.** Three things have to come together: its middle lies nearer than the middle of the picture, the way of the eye goes through it, and the eye is close.

- It shows whole while the eye is more than 6 of its own radii from its middle, and is gone at 1.5.
- It goes clear in full where the line from the eye to the middle of the picture comes within 1 of its radii of its middle, and not at all from 2 on. So what the eye passes by stays whole.
- It counts from the middle of the picture, and in full from 0.33 of its radius nearer. So a planet under a low satellite stays whole.

The rule of [D-0081](0081-what-stands-in-front-and-behind.md) by the height counts for as much as the view is flat: whole up to 1 width of the picture, and gone from 4. In a flat view the eye stands nowhere, so there it is the only one. In full perspective it says nothing. In between, what the one rule leaves of a body is shown for as much as the other leaves.

## Why

**The owner asked for the feel of Cosmoscope, and most of it is depth.** On the owner's Mac it draws a sky of stars behind each planet, and moons that pass in front of it. None of that is possible in a flat view.

**Why 45 degrees.** With it a planet that one flies to fills 47% of the height from 5.2 radii away, as it does there.

**Why the ground is flat.** Things on the ground are prepared for one side alone. In perspective each would be seen from an angle of its own.

**Why nobody sees it flatten.** The middle keeps its place and its size. The zoom itself moves the edge of the picture by 444 pixels for each halving of the width. The change moves nothing by more than 40 besides, in a picture 720 pixels high. And no sky shows any more. In full perspective a globe fills a window of 16:9 from a width of 0.46 radii on, and one of 2.17:1 from 0.35.

**Why the width is measured at the surface.** The zoom then goes by the height over the ground. OpenSpace moves its camera the same way: by a share of the distance to the surface (`translateVertically`).

**What it costs in tiles.** Counted over random sides of a globe, a picture of 1280 x 720 needs at most 193 tiles of one level, where the globe has just filled the window, and one of 2560 x 1080 at most 198 for as many pixels. So a layer may have 200 tiles where the view has all of its depth, and the 140 of flat ground where it has none, with an even way between. With all the coarser ones over them that is about 290 of the 384 slots.

**What it costs the brain.** A plan and the longest part of the order of loading took 2.6 to 2.7 ms for 95 of 100 pictures, against 2.4 to 2.7 without depth, on the same machine in the cloud in the same minutes. No laptop took part.

## What it gives up

- One width no longer goes for the whole picture. It holds for the middle, and a ruler laid beside a far moon would be wrong.
- In a window wider than 2.4:1 the corners still show sky while the view flattens. The stars there move outward.
- While the ground comes, the room keeps fewer slots free for the next level than at the fixed tilt.
- The chip is timed with 140 tiles that hold heights. Whether it draws 200 of a whole globe as quickly is not measured.
- For up to four doublings after a click, a view and its link can hold two numbers more.
- A view is too far from what a click has chosen to say how the two differ once it is a billion widths of the picture away. Seen from beside a moon, a far star is. Such a view opens at the thing.
- A thing that circles closer than about 0.36 radii over another ball sees that ball in perspective, and the ball itself is seen flat. Going from the one to the other, the picture changes its depth over four doublings.
- Two crossings now have to match in depth as well. Both sides use the one formula, so they do by construction.
- Where a ball is there at once, with nothing before it, a picture that is less than 0.3 of its radii wide goes flat at once. By then the ball covers all of it.

## What it changes

`docs/design.md`: "How a person moves", "The view", "One projection", now "Depth in space", "Four stages draw everything", and "One surface, from orbit to a street". `docs/limits.md`: rows under "Pictures". `docs/open-questions.md`: questions 3 and 27 are closed, and 32 has a new answer. `docs/glossary.md`. The pages of changes 9, 12 and 13, and [change 14](../changes/0014-depth-and-flights.md), which builds it. In the code: `contract/view.ts` and `contract/link.ts`, `limits/limits.json`, `engine/plan`, `engine/brain`, `engine/draw`, `cook/cover` and the oracles.

It changes four notes more: the count of tiles in [D-0024](0024-what-shows-on-the-way-in.md), what stays in detail after two clicks in [D-0025](0025-what-a-click-keeps-and-what-a-plan-holds.md), what a drag over a globe goes by in [D-0047](0047-a-drag-and-the-place-under-the-eye.md), and the widths in [D-0152](0152-cover-round-a-thing-in-space.md).

It replaces the flat view of space in [D-0002](0002-the-view.md), and the backdrop of [D-0081](0081-what-stands-in-front-and-behind.md).

## How it is tested

- The oracles `picture.ts`, `moves.ts`, `front.ts`, `tiles.ts` and `travel.ts` see in perspective, and cases worked by hand hold them: a moon before and behind its planet, a globe at its horizon, and a width at which the view is half flat.
- `tests/brain/perspective.test.ts` holds each sum of the brain against what it is said to be: the width at a thing, what lies in a picture, how deep the ground lies at a point of it, and the horizon.
- The tests of the brain take a deep picture and a flat one by turns. With no perspective every sum is the one that it was, and so is every place in a plan.
- In both tiny worlds a click still moves nothing, over any two things and any width.
- Over 1,000 random zooms nothing in the picture jumps where the view flattens, at the join, and where a body goes clear.
- `tests/cook/promises.test.ts` and `beside.test.ts` hold the index of cover against pictures with depth.
- It belongs to gates 1, 2 and 4.
