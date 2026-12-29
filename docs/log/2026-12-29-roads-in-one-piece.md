# Roads and rivers in one piece

29 December 2026.

Seen from above, a road or a narrow river fell apart into short pieces, with ticks across them. Over New York of 1850, at 2.5 km, Broadway was a row of dashes, and at 40 km all main roads of today looked frayed. A pixel of the picture says how far the nearest road is, and not on which side. The shader guessed the side for each four pixels by themselves. Where a line passes through the middle of them, a level road and an upright one have the same four numbers, so one guess in five was wrong.

Now the shader looks at sixteen pixels. Across a road their distances fall and rise again like the sides of a valley, and the road runs along its bottom. That needs no guess, so a line comes out whole, however close the eye is. Only the few pixels next to a line look at more than four.

A test draws rivers and roads at nine angles, twenty times larger than their picture, and holds each to its place. The old rule fails twelve of those eighteen lines. No laptop has timed it.
