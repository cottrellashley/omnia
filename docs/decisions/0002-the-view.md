# D-0002: What a view holds, and the frame its angles are measured in

- Date: 28 December 2026
- Status: accepted. One part is assumed until the owner confirms it (see D-0013, question 4). [D-0090](0090-space-is-seen-in-perspective.md) replaces the flat view of space, and [D-0091](0091-how-moving-feels.md) what a click does. [D-0040](0040-what-is-in-front-and-what-stands-in.md) restates the first three rules of the frames. [D-0041](0041-the-middle-of-the-picture.md) adds a tenth thing to the view: what a click left over. [D-0047](0047-a-drag-and-the-place-under-the-eye.md) says which plate carries a place, how far a drag goes, and when a thing is let go
- Decided by: the designer
- Raised by: review, blocking fix 1 (all three reviewers)

## Decision

**A view holds nine things.**

| Field | Holds |
|---|---|
| The release | Which release of the block the view was made in |
| What is chosen | The id of one thing in the tree |
| What the pin follows | A body, a place, or a traced piece of matter. For a place, the frame it is fixed in. And which substance on the line of sight the pin lands on: by default the first that hides what is behind it |
| The angles | One pair for each frame on the path: the stars, the ground of a body, a sample. The pair of the frame in front steers the picture. The others are kept |
| The width | The length of the short side of the picture, in metres, measured across the line of sight at the pin |
| The date | An exact date (D-0003) |
| The pace | How much of the block's time passes in one second of watching. Zero for a still |
| The layers | Which sets of data and filters are shown |
| The marks | Which things are marked, and in which named style |

A **link** is a view with the pace at zero. A **window** is the size of the picture in pixels, the quality in force, and the phase of the beat that specimens move on. A **picture** follows from a view and a window, and from nothing else. It is promised only when it is settled. A live picture may be coarser than a settled one, and never shows another date.

**Three frames.** Deep space and System are drawn in a frame fixed to the stars. A Surface is drawn in a frame fixed to the ground of its body. A Specimen is drawn in the frame of the sample. Each centre's recipe says whether its frame turns, about which axis and how fast, and which way is up.

**Five rules join them.**

1. One frame is in front. Which one follows from what is chosen and the width. Its pair of angles sets the eye.
2. Zooming across a join converts. As the width passes the stated width of a crossing, the pair of the frame that comes in front is set from the eye as it stands, so the picture does not jump. Between the stars and the ground the conversion depends on the date.
3. The join between the stars and the ground lies where the body's disc is 32 pixels across (a proposal). Inside that width the ground holds still, and the sky and the light move. Outside it the stars hold still and the body turns.
4. A return without a zoom restores. Coming out of a sample returns to the place that was kept. A chosen thing that exists again, after the date left its life, gets its kept pair back.
5. A locked angle is freed by the width alone. The tilt turns between two stated widths. The free turn of a sample counts for nothing at the join and for everything one stated step inside. Going out retraces coming in.

**The projection is parallel in all four stages** for the first thread. A lens with depth for deep space is a later decision (assumed, question 3).

**A click chooses and moves nothing.** The date, the width and the middle of the picture stay, and the chosen thing is marked. Zooming in then heads for it: the middle slides to the pin by the width alone. A chosen thing that is slid out of the picture on the ground is let go, and its body becomes the chosen thing (assumed, question 5).

**A place rides its rock** through deep time, unless the person asks for latitude and longitude (assumed, question 4).

## Why

The design said "a view is five things". Its own later sections made the picture depend on the pace, the layers, the marks, the substance under the pin and whether loading had finished. It never said what the two angles are measured against. Round a planet they must hold the ground still, or a 54 m view at the equator is crossed in 0.12 s of the block's time. Among the planets they must hold the stars still, or the whole system swings round once a day. No rule that is smooth in both width and date can join the two, so the angles are converted at a stated width. A sample had no address either: nothing recorded which wall a person came through, so a link could not lead back out.

Links, photographs, saved plans, the stops of a story, the rig's journeys and the test of three routes are all values of this one type. It has to be right before change 3 builds it.

## What it gives up

Zooming in from far away arrives over whatever part of a body faces the eye at that date, unless a thing on the body was chosen. Two free zooms at different dates therefore end in different views. The test of three routes compares routes that end in the same stated view.

At the join between the stars and the ground, what moves changes when time runs: outside the body turns, inside the sky turns. The picture is the same at the instant of the join. Whether that change is seen at a fast pace is judged on the first crossing, in milestone 1a.

## What it changes

`docs/design.md`: "How a person moves", "The view", "Four stages draw everything", "Crossings", promises 1 and 2. `contract/` in change 3.

## How it is tested

Gates 1 and 2 in `docs/gates.md`. Three tests are new: go from orbit into a stone, change the date, come out, and be at the same spot on the same wall; go from a street out to the system while a day passes each second, and record the rate of turning on both sides of the join; reach each of 1,000 random settled views by three routes and get equal plans.
