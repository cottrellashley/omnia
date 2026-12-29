# Snow has a soft and pale shade

29 December 2026.

**What changed.** In ink and colour the snow of the Alps and of Norway had blots of strong violet-blue for shade, with hard edges, and everything else on it was the pure white of the screen. Greenland and Everest had no shape at all. Snow and ice now go softly from one slope to the next, their shade is pale, and their lightest place stays a little under white (`like_snow` in `kit/shaders/drawn.wgsl`). A wash counts as snow when it is light and a little blue, or lighter than any stone.

Snow no longer needs to be made darker beforehand, so the darkening in `engine/stages/surface/dated.wgsl` is gone.

![The Alps in January, 200 km wide, before and after](../pictures/snow-in-the-alps.jpg)

**What was proved.** `tests/kit/drawn.chip.test.ts` asks the chip: snow has no steps of light, its shade is cool and light, and it never reaches the white of the screen. Pale stone keeps its three steps. The rule that all shade is strongly blue holds for all that is darker than snow.

**What is still missing.** The software chip alone has drawn it. Everest is still soft from 60 km down, because its picture holds no finer ground there.
