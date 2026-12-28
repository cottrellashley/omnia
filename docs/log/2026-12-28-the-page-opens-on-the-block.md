# The page opens on the block, as soon as there is one

On 28 December 2026, for the way from the Big Bang to the satellite view.

The build cooks our own universe out of `content/cosmos` as soon as there are recipes in it, publishes it beside the two tiny worlds, and the plain page opens on it. The tiny worlds stay at `?world=one` and `?world=two`. A link opens the world that it was made in, without a name beside it.

A world that is missing or cannot be cooked does not keep the others from the site. The build says why, and the page says that another world stands in its place. A pull request with a world of the block that cannot be cooked is refused by the one command, so this should never be seen. `tests/cook/offered.test.ts` holds both.

Still missing: how long the block takes to cook on the host, which nobody knows before it is there. A visitor still fetches every page again at each visit ([D-0020](../decisions/0020-where-the-pages-are-published.md)).
