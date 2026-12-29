# No pile of pictures on a slow chip

29 December 2026. For what gives way on a slow chip ([D-0215](../decisions/0215-a-few-pixels-before-the-pictures.md)), and for `npm run film`.

**A film with `--software` almost stood still in New York.** It said "150 of 266" after eight minutes, and nothing more in the hour after that. While a view becomes whole, the engine asks for sixty pictures a second. On the software chip one of a town takes half a second and more, and two of three came whatever waited. So hundreds of them stood in line before the one that the film waited for.

**The engine bounds that now.** Where the first picture that waits was handed over more than 250 ms ago, none comes until it is done. So a page on a laptop that is far too slow answers late by a moment, and not later and later. A quick chip never comes near that: on the owner's Mac at most five waited, for 44 ms.

**A film draws one picture after the other** (`drawInTurn` in `tools/film/screen.ts`), because on a software chip even a quarter of a second is a pile of ten. It also says how far it has come at least once a minute, with the width that it has reached and the time that a picture takes.

**What stays slow** is the first view of a town on a software chip. It builds each shader when it first draws with it, and that takes a minute or two for all that stands on the ground.

Two tests in `tests/run/ease.test.ts` hold the bound, and three in `tests/film/screen.test.ts` the film. No photograph changed.
