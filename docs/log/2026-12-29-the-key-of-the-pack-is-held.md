# No change takes all of New York off the page unseen

29 December 2026. For [change 0008](../changes/0008-the-cook.md).

The pack with all five boroughs fits one state of the cook, by its key. A change to how a town is cooked gives another key, and then the page falls back to the middle of the city. Nobody would have noticed before the build said `NO PACK.` The key of the pack that was made last now stands in `content/new-york/town.pack`, and a test fails as soon as a build would ask for another one ([D-0157](../decisions/0157-a-whole-city-comes-in-a-pack.md)). A pack is also one compressed file now, which makes New York an eighth smaller to fetch.
