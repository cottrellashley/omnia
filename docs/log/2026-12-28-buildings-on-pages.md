# Buildings lie on pages

28 December 2026. The third part of [change 0015](../changes/0015-the-near-ground.md).

The buildings of a recipe now lie on the pages of what stands on the ground, each with its exact years. A page holds the facts of a building and which of its sides the one angle ever sees. The walls, the windows and the roof are made out of that on the visitor's machine. Decision note [D-0105](../decisions/0105-buildings-on-pages.md) says how.

It was tried on 125,711 real buildings of one city. They take 5.7 MB on 653 pages, so 45 bytes for each. On the machine that runs the agents, the whole of it took two minutes.

The names for walls and roofs are now lists in `kit/looks`, and `tools/gather` writes those names. It also writes a recipe for every material that it uses.

Still missing: one city has not been cooked with its cover and its heights as well, and nothing is drawn.
