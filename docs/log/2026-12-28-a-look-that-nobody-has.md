# A look that nobody has is refused

28 December 2026. For [change 0012](../changes/0012-surface-far.md).

A recipe names a look for each phase of a ball and for each layer of a map. A look that the kit does not have showed as plain grey ground, and nobody was told. Now `npm run check` and `npm run cook` refuse it. They say in which file and on which line it stands, which look may have been meant, and which there are. The names lie in `kit/looks/names.ts`, because the cook cannot read a shader, and a test holds them against the looks themselves. The contract knows nothing of the kit, so the cook brings this check along when it reads the recipes. The first tiny world named two looks that do not exist. Its young sun is a star like the other now, where it was a black ball. Its borders have the plain look until there is one for borders. The looks of lines, clouds, swarms, walls and roofs are not checked yet.
