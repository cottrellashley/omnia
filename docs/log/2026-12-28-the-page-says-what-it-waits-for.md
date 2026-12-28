# The page says what it waits for

28 December 2026. For [change 0011](../changes/0011-actions-and-page.md), by [D-0056](../decisions/0056-the-page-says-what-it-waits-for.md).

The plain page now always says why there is no picture: that its script did not start, that there is no chip to draw with, what it still waits for after 4 s, or that nothing comes over the line. There is a new notice for the line. A click on something whose page has not come no longer holds up what is done after it, and an engine whose script could not be loaded is started again by itself. All of this was found by a search for faults, and each fault has a test that failed before.

Still missing: a sign that a click was heard while its thing is on the way. The three workers that fetch are not started again where they cannot be loaded.
