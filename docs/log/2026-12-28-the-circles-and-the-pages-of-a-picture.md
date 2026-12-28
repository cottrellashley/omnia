# What lies outside a circle is not asked for

28 December 2026. For [change 0009](../changes/0009-the-brain.md).

The outside of a map gives a circle round all that each plate carries, and the brain now uses it. It no longer looks for tiles of a plate where that plate has nothing. The picture stays the same. On a globe of 15 plates, one plan took 0.8 ms in the middle case and 2.1 ms for 95 of 100 pictures, where it took 2.2 and 7.7 ms. The order of loading is still too slow on such a globe. These are times on a machine in the cloud, and no laptop has measured them. The limit of 20 pages of the directory for one picture now says what it counts: one level of tiles, along one set of axes. A whole picture mixes two levels and can show several plates, and the most that was counted is 50. So there is a new limit of 64 for that, which is a proposal. Decision note [D-0162](../decisions/0162-the-circles-and-the-pages-of-a-picture.md).
