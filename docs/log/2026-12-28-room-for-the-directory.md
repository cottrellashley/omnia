# Room for the directory of a globe with many maps

28 December 2026. For [change 0010](../changes/0010-the-loader.md), from a review of the brain.

A globe with several maps, each with plates of its own, could need more pages of the directory than the engine had room for. The rest was then never asked for, and the picture stayed coarse for good, without a word. The engine now holds as many of these pages as fit into 40 MiB, and no longer 128 of any weight. Whether one page could serve all the maps of a body was worked out as well. It would save less than a tenth of the wait for them, and the pages could grow past their limit, so each map keeps its own. Decision note [D-0163](../decisions/0163-each-map-has-its-own-pages.md) says why.
