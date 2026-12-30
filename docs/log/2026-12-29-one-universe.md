# One view of the early universe

29 December 2026 · [Deep space](../changes/0017-deep-space.md) · [D-0284](../decisions/0284-when-the-way-in-opens.md)

## What a visitor can try

Travel back from the Earth to before the Milky Way starts to form. The whole picture follows the size at that date. Try the wheel, turn the whole and bring time forward again. Individual stars in the sky are no longer destinations. The release chooses the date and the kinds of body. Once the first way opens, each later galaxy still has its own date. A stored view of a system stops at the same closest width as an interactive zoom once its central body is known. The engine has no list of stars of its own.

## One expanding region

The [universe recipe](../../content/cosmos/universe.yaml) follows one fixed comoving region. Its radius at age t is 4.4 × 10²⁶ metres times the scale factor at t divided by that at the start of 1 January 2000. The visible horizon of an observer at t would be a different question. From the recipe's chosen start to this midnight there are 5,035,599,077,985 days. The first new sample is at 365,250 days. Later counts in years use the engine's 146,097 days per 400 years.

Invert [CAMB 2.1.0 physical time](https://camb.readthedocs.io/en/latest/results.html#camb.results.CAMBdata.physical_time) with a flat model near the [Planck 2018 parameters](https://arxiv.org/abs/1807.06209). Use H₀ of 67.4 km/s/Mpc, physical baryon and cold dark matter densities of 0.0224 and 0.120, summed neutrino mass of 0.06 eV, optical depth of 0.054, scalar amplitude of 2.10 × 10⁻⁹ and tilt of 0.965. The final scale factor is about 0.9995843515. Divide by it to preserve the release's radius and date.

Between 1,000 Julian years and that midnight, add samples near the largest relative error of log size against log age on a grid of 8,193 ages. Round intermediate counts to three significant figures, then evaluate again at the rounded dates. The 37 resulting samples replace five. Six earlier sizes through one second stay in place. Between one second and the new first sample the interpolation changes. Inflation remains an illustration.

## Evidence and limits

At 4,096 separate logarithmically spaced ages, the worst relative radius error against that calculation fell from 3.034% to 0.081%. This checks interpolation of one model only. The [native regression](../../tests/content/expansion.test.ts) checks eleven whole-day examples, endpoints and reversal. The [growth tests](../../tests/contract/growth.test.ts) also bound the number of dates read. The [ruler](../../engine/brain/whole.ts) keeps extrema with each immutable curve. These results give no frame time or device budget.

Use the [visitor tests](../../tests/run/navigation.test.ts) to check the rule against the release. The separate Continuum browser experiment explores scattering and three-dimensional density fields. Those pictures and the solver are outside this release. A route to an atomic sample of this same region remains open.
