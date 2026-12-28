# A late tile comes out softly

28 December 2026. For [change 0013](../changes/0013-system-and-first-crossings.md).

`npm run prove -- content/cosmos` drew the real Earth from its mark to its globe. Nothing jumped, except where tiles came late: then the coasts leapt by up to 1.5 pixels.

A tile that a picture has had to do without now comes out over what was drawn in its place, evenly, in 0.4 s ([D-0036](../decisions/0036-a-late-tile-comes-out-softly.md)). The coasts of the Earth then move by 0.24 pixel from one picture to the next at the most, where 0.25 is allowed. The picture of the land from above comes out in the same way. What was loaded ahead is drawn at once, as before, and a settled picture is the same as before to the last pixel.

The proof looks at no more than 48 of the dates on which a picture changes, spread over all of the time. On Jupiter there are 1,450, and each takes a second.
