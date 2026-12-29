# New York's rivers from far away

29 December 2026. For [change 0012](../changes/0012-surface-far.md).

**Manhattan is an island at every height now.** Between 60 and 1,200 km the rivers round it are narrower than a pixel of the picture, or hardly wider. So the East River broke off, and from higher up the Hudson did too. Now they are drawn as a map maker draws them: a river that is wider than a third of a pixel is at least 2.2 pixels wide in the picture, and long thin beaches stay as well. Bridges no longer cut the water. This holds for today and for every look of New York since 1625, each with its own shores.

All shores of the wider pictures come from the finest one, which lies 9.5 m a pixel, and no longer from maps of different years. So a shore stays where it is while one zooms.

**Greenland is one white.** Its two satellite pictures met in a line at 72 degrees north, one of them darker than the other.

**Glaciers in mountains follow the valleys.** When it gets colder the ice comes down through the valleys first, and the ridges between them stay dark for longer. Before it came everywhere at the same height.

`tests/content/new-york-from-above.test.ts` sends a ship from the harbour up the Hudson and through the East River into the Sound, on the pictures of five levels and four dates, and looks for a way on dry land from Manhattan to the Bronx and to Brooklyn. There is none.

Still missing: creeks and ponds under a third of a pixel are left out, so they come in while one zooms.
