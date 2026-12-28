# A city gathered square by square

28 December 2026.

`tools/gather` now works on one square of a place after another, on all processors at once, and writes a file for each. So a whole city takes no more memory than its fullest squares. The middle 13 by 13 km of New York comes out with the same 125,711 buildings as before. Crowds are still laid out for the whole place at once, in a file of their own. [CONTRIBUTING.md](../../CONTRIBUTING.md#a-real-place-out-of-open-map-data) says how to run it.

The map that a wide picture of a ground is drawn from is a little coarser on a ground wider than 13 km. With that, no tile of all five boroughs is too heavy any more. Decision note [D-0200](../decisions/0200-the-cover-as-lines.md).

A second cook of a city from which nothing has changed takes half as long as it did, because what the cook has worked out once it hands to the proof.
