# Keeping a ridge while the date changes

A recording from [the winter valley](../handoff/landscape.md#follow-the-land-back-in-time) caught several frames of flat olive ground after starting the clock. Looking at the endpoints missed the fault. A new date could send the colour map back to its parent for a moment and the shader removed the entire contribution of the heights already in memory.

[The ground pass](../../engine/stages/surface/dated.wgsl) now keeps the survey on land through that change. [The ridge test](../../tests/draw/relief.chip.test.ts) removes all detailed colour between two visits. It lost the contrast between the two slopes before this change and passes with it. The browser replay from the winter pin also retained the slopes. Illumination and ice can still change rapidly. This depends on having heights available in the first place.

The change leaves the photographs, limits and gates alone. Laptop performance remains to be checked.
