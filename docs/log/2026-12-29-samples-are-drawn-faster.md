# Samples are drawn faster

A piece of [change 0016](../changes/0016-into-matter.md), on 29 December 2026.

**The steps with thousands of flat sides were far too slow.** One picture of the wall of a wood cell took the software chip 17 seconds.

**Three things made them faster.** Each sample has shaders that know its own looks and no others. Solids with flat sides are drawn as triangles, which are worked out on the visitor's machine, so nothing more comes over the line. And a thin thread is held by a narrow piece of the picture instead of a large square.

**On the software chip** the patterns of the wood take 36 times less, and the shadows between 5 and 28 times less. The pictures are the same.

**What is still missing.** No laptop has timed it.

Decision note: [0119](../decisions/0119-a-sample-is-drawn-with-no-more-than-it-has.md).
