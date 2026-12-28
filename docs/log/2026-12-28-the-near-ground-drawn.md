# The near ground, drawn

The first piece of [change 0020](../changes/0020-the-near-ground-drawn.md), on 28 December 2026.

**The engine draws a town from its pages.** Hills rise as a net over the heights. Streets, parks and water are drawn from their own lines, so their edges are sharp at every width. Every building has its walls, its windows and its roof, made on the visitor's machine out of some 45 bytes. The brightest lamp throws shadows, and one pen draws the lines round things. All of it goes by the date, as before.

It was tried on real New York. The middle of Lower Manhattan, with 4,780 buildings, all its streets and its bare ground, takes 1.4 MB. The recipe is not in this repository, because nobody has decided on the licence of its data.

**What was proved.** At thousands of places in both tiny worlds the pages hold just the cover that the recipe gives, at every date on which something changes. Whatever a picture shows of the ground lies on one tile of the net, as high as the recipe says, for an eye that looks straight down and one that leans back. The picture of the lamp holds all that may throw a shadow into the view. The tests found two faults, and both are mended: a page that ends too early held the engine up for ever, and shadows would have crept as the view goes over hills.

**What is still missing.** The eye does not lean back yet. That comes in a change of its own. A test that reads the drawn ground back from a picture, and a photograph of a town, come next. So do the way from the satellite picture into the drawn city, simple forms for wide views, and the ink along the shore. All of it has been drawn on a software chip only, so no speed is known.

Decision notes: [0200](../decisions/0200-the-cover-as-lines.md), [0201](../decisions/0201-the-land-is-a-net.md), [0202](../decisions/0202-a-worker-makes-the-faces.md) and [0203](../decisions/0203-shadows-ink-and-edges.md).
