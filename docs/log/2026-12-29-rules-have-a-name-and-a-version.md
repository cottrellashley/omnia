# Rules have a name and a version

29 December 2026. Part of [change 0019](../changes/0019-what-a-recipe-could-not-say.md).

A source in a recipe can now say that rules worked it out: what they are called, which version of them it was, and which facts they worked with. The check refuses to call such a fact measured, and refuses rules that work with what they gave themselves. The list of sources on the page tells it in words. Decision note [D-0240](../decisions/0240-rules-have-a-name-and-a-version.md).

The rules in `tools/past`, which work out the past of a town, are version 1. A test holds what that version gives for a small made-up region. Whoever changes it has to raise the number.
