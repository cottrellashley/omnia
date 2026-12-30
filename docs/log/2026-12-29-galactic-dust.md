# Dust above the Milky Way and along its arms

29 December 2026 · [Deep space](../changes/0017-deep-space.md)

## What changes

Turn the [Milky Way](../../content/cosmos/milky-way.yaml) from face on to edge on. A broad layer of dust extends above thinner, patchier lanes. Wind back through the formation of the arms. The lanes give way to a smooth layer. Previously the dust already traced spiral arms when the young stellar arms were just beginning. The stars, orbits, camera and expansion history remain in use.

## How the layers were chosen

[Guo et al., equation 3 and table 1b](https://arxiv.org/html/2509.14669v1) fit two exponential components. For an illustrative slice near the Sun, at radii 7.7–8.2 kpc, their scale heights are 87.3 and 179.6 pc. Half an exponential column lies within ln(2) times its scale height. This gives the recipe's rounded half heights of 1.9 × 10¹⁸ and 3.8 × 10¹⁸ m. Omnia uses [its own vertical profile](../../contract/laws.ts). The half heights provide a common reference.

Each component's column is proportional to its central density times its scale height. The fitted amplitudes of 0.062 and 0.021 give a thin share of about 59%. As the arms form the recipe moves that share of the reference optical depth into the lanes. The [shader inputs](../../engine/stages/space/matters.ts) use −ln(1 − dims) times the dated share, so a thin share f calls for dims of 1 − 0.45ᶠ. This keeps the original transmission of 0.45 at the half radius before structure redistributes the dust. Individual rays vary. Extending this local fit across the disc and back in time is an example. The lane contrast and the date of the transfer are illustrative.

## Light in the arms

The wider haze softened the hydrogen filaments in an oblique view. The two existing clouds now put more of their light into clumps. The red and blue-green hydrogen lines together take 2.4 × 10³⁶ W and the blue continuum takes 9.4 × 10³⁶ W. Their combined power and dates stay the same. This colour balance is an illustration for visibility. A different spectrum can change the exposure.

## Checks and cost

[The tests](../../tests/content/galactic-dust.test.ts) check the two heights, the optical depth split, the dates and the rotation of the arms. While both layers are present, the [volume pass](../../engine/stages/space/glow.wgsl) evaluates one extra smooth disc per sample. It needs one extra 96-byte matter record and no extra texture, star population or render pass. The thin layer matches the existing hydrogen half height. Five pairs of native sky views ran in pinned Chrome with software WebGPU, including the local star catalogue wherever present. The comparison kept point positions and swarm counts fixed and omitted ground and surface samples. Compare before and after at inclinations 0°, 3°, 44° and 78° at the release present. At 44° the revised hydrogen knots are stronger and the central haze smoother. At 25° in year −10,000,000,000 the false spiral no longer crosses the young disc. These checks say nothing about frame time on a real graphics chip.

The separate Continuum experiment extends the scale beyond its local gravity calculation and gives the Milky Way a procedural volume. This recipe change uses the existing native rendering pass. The two renderers have different pictures. The native rest group passed 4,910 tests in 293 files. Full verification and the two laptop runs remain open.
