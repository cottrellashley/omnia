# A late tile comes out softly

28 December 2026. For [change 0013](../changes/0013-system-and-first-crossings.md).

`npm run prove -- content/cosmos` drew the real Earth from its mark to its globe. Nothing jumped, except where tiles came late: then the lands leapt by up to 4.3 pixels.

A tile that a picture has had to do without now comes out over what was drawn in its place, evenly, in half a second ([D-0036](../decisions/0036-a-late-tile-comes-out-softly.md)). From one picture to the next nothing on the Earth then jumps by more than 0.23 pixel, where 0.25 is allowed. What was loaded ahead is drawn at once, as before, and a settled picture is the same as before to the last pixel.

The proof looks at no more than 48 of the dates on which a picture changes, spread over all of the time. On Jupiter there are 1,450, and each takes a second.
