# D-0280. A dated observation must survive a change of scale

- Date: 29 December 2026
- Status: accepted for implementation. Visual review on hardware remains open.
- Decided by: the team implementing R86
- Raised by: a different town appearing at bird height and an entire skyline arriving on the survey date

## Decision

Give each observation a property, a scope and a date. A building may constrain just one plot. A radius constrains the extent of a town. A label has its own life. Filling a gap between observations may use a rule. Sampling exactly on an observation returns its supplied value. Adding one observation changes only the intervals it divides for a fixed rule. No visit needs to replay its predecessors.

[Numeric tracks](../../contract/tracks.ts) offer linear interpolation, a cut, or a procedural function corrected by the residuals at both ends. For a continuous function r and adjacent values a and b, take its errors a − r(left) and b − r(right). Add their smoothstep interpolation to r(t). This preserves the rule's slope at a join when the rule is differentiable. A discontinuous or bounded property needs an appropriate rule. This operation alone gives no monotonicity or range guarantee. A cut holds the old value until the new observation. Outside the observed span the fitted sampler returns no answer. Town reach explicitly starts at zero and keeps the last reach. Use straight segments there so the inverse used to lay out plots agrees exactly.

An observed building can have a start alone. Mark a known construction with `construction: rise`. Without that instruction an open observation still gives a complete building. Use `construction: cut` to keep a building at its recorded size right up to an abrupt loss. These choices use the existing packed animation flag. Height, shadow and picking stay together. A contributor can still give a hand-built life or replace a whole survey.

On the ground the town plan and date drive both views. Keep the orientation, centre, bank and material family as the image resolves into roofs. For an authored shore where the distant picture still shows water, give the local cover priority as the buildings arrive. Rendering, travel speed and evidence are separate decisions.

## Why

[Courrèges' independent analysis of GTA V](https://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study/) shows how dithered coverage can conceal a transition. [Unity's LOD controls](https://docs.unity.com/en-us/engine/6000.0/manual/analysis/graphics-performance-profiling/simplifying-distant-meshes-with-level-of-detail-lod/class-lodgroup) expose a range over which representations can trade coverage. Those techniques still reveal a displacement if the streets disagree. Fixed projection lets us align both at the same ground point. [Project Zomboid](https://projectzomboid.com/blog/news/2023/02/play-your-cardz-right/) illustrates why fixed viewpoints still need depth. Omnia retains its own depth and occlusion path. No game code or assets are used.

[Procedural Interpolation of Historical City Maps](https://vci.rwth-aachen.de/publication/037/) describes reasoning between sparse observations using dependencies. One present survey cannot recover past cities uniquely. The [New York recipe](../../content/new-york/README.md) states which starts are inferred. Its earlier houses reuse plots and give way to modern structures. The optional full-city pack replaces the survey and supplies its own dates.

## What it gives up

Distant streets suggest a plan. At plot scale individual buildings can still emerge and the shoreline can refine. The fitted numeric API does not solve polygon matching, sediment transport or building archaeology. Street cohorts, the old shoreline, slopes and simplified roofs are reconstructions. A map of a territory cannot locate a historical boundary to street accuracy.

## What it changes

[Landscape](../handoff/landscape.md), [design](../design.md), the time controls, the building contract, the cook and the ground and globe stages. No camera freedoms, gate thresholds or transfer budgets change.

## How it is tested

[Track tests](../../tests/contract/tracks.test.ts) exercise arbitrary seeks, cuts and local edits. [Town tests](../../tests/brain/settlement-tracks.test.ts) insert and withdraw an intermediate observation in both production paths. [Survey tests](../../tests/cook/chronology.test.ts) reject wrong revisions and invalid dates. [Counts by year](../../tests/content/survey-years.test.ts) guard against another city-wide start. [Building tests](../../tests/cook/buildings.test.ts) inspect the packed flags. [Timeline tests](../../tests/omnia/periods.test.ts) check direction, pace and reach. [Terrain tests](../../tests/draw/lines-from-above.chip.test.ts) check ridges and river junctions. [Border tests](../../tests/omnia/borders.chip.test.ts) check the actual overlay transparency.
