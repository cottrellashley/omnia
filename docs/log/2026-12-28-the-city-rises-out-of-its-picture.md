# The city rises out of its picture from above

A piece of [change 0020](../changes/0020-the-near-ground-drawn.md), on 28 December 2026.

**A town now comes out of the picture that a satellite has of it.** Between a width of 12 and of 6 km its streets and parks turn opaque over that picture, and its hills and buildings grow out of the ground. A building begins flat, in the colours that lie there already, and takes on its own as it rises. In wider pictures nothing of the town is drawn or fetched.

**What was proved.** On the software chip the picture just inside 12 km is the same as the one just outside. So are the last picture of the rise and the first one of the risen town. Four faults came to light on the way, and all are mended. Flat roofs shaded themselves in stripes. Water near a town took its light from the slope of the ground under it. Each pixel of the ground was read half a pixel too far to the right, which blurred all of it a little. And beside the town, where nothing covers the ground, the picture jumped as the rise ended.

**What is still missing.** The middle of a picture lies on the ball at sea level, so a hill slides in the picture as it rises. That is next. Between 12 and 3 km many low houses are still too small to come out, and nothing stands for them yet.

The new tests draw a town for giants, whose hills and buildings are so large that a small picture shows them from 12 km up. It is in `tests/draw/giants`.

Decision note: [0204](../decisions/0204-the-ground-rises-out-of-the-picture.md).
