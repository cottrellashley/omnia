# Places on the ground are exact down to the street

28 December 2026. Part of [change 0012](../changes/0012-surface-far.md).

The ground of a globe holds still now, from a view 640 km across down to one of less than a metre. So far it was told from the middle of the globe, and in the small numbers of the chip that puts the ground 4 pixels beside its place in a picture 640 m across, and hundreds in one of a few metres. Now the engine works out where the middle of the picture lies on the tiles, and the chip adds only the little way from there to each pixel. Held against numbers of more than 80 digits, the ground is right within a hundredth of a pixel, and within a tenth where a map ends early and a pixel of it covers a million of the picture. It takes over long before the old way fails, and the picture on both sides of that is the same.

It was drawn on the software chip. There each pixel of a coast was held against sums in 64 bits, down to a picture 60 cm across on a globe like the Earth, and none was wrong. Decision note [D-0055](../decisions/0055-the-ground-is-told-round-the-middle-of-the-picture.md).
