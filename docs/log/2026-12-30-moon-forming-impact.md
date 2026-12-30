# Following rock into the Moon

The [original release](../../content/cosmos/solar-system.yaml) already put the impact on Earth's clock and gave the Moon its own birth, changing orbital period and spin. It also kept the earlier collisions, dates and ancestry. Its two bodies were still about 380 km apart at the stated instant of contact. The old meeting test allowed that gap. No stream showed where the Moon came from.

The separate Continuum model illustrated the return of some material and the collection of an outer arm. Its six-hour birth belongs to a different chronology. This example keeps the release dates and uses that separation of paths. See [D-0291](../decisions/0291-impact-and-transfer.md).

Try 1 June −4519000000 at 11:22. With the Earth chosen, look from 173.217°, 66.561° at 36,000 km across the short side. The line of centres spans 9,760 km. Turn to −110.93549°, −6.05097° to see the same encounter edge on. After twenty minutes the inner spray is falling round the planet. After two hours the streams separate. Pull back to 72,000 km to see the arm at six hours. The Moon begins at 02:00 on 2 June and gathers material over eight hours. At thirty hours its ordinary tidal orbit continues alone. Rewind across the last minute of Theia at noon, then back through contact.

The final three days of [Theia's path](../../content/cosmos/birth.yaml) come from a relative two-body calculation with an assumed speed at infinity of 4.2 km/s. The model meets at about 10 km/s and 45°. After contact the centres meet over 38 minutes on a damped path. The flattened end shape has the volume of the original sphere. The true path and exact dates are unknown. The [generator](../handoff/time/solar-system/theia.ts.txt) gives the keyed orbit and fixed directions to replace if the starting conditions change.

The [transfer](../../engine/brain/ejecta.ts) divides an illustrative 1.05 × 10²³ kg into returning rock (27%), escaping material (3%) and the future Moon (70%). The luminous tracers add no extra mass. The arm follows the first circular orbit. Its leading edge stays within three metres of the receding lunar centre over the eight hours sampled in the [test](../../tests/content/ejecta.test.ts). Only the free return and escape arcs conserve their two-body energy and angular momentum individually. The incoming orbit holds Earth's path fixed. There is no recoil calculation. The energy dissipated by capture and the corresponding transfer of angular momentum to the mantle, spin, escape and heat reservoirs are unresolved. A hydrodynamic simulation could supply better paths.

## Scale of the missing physics

The [generator](../handoff/time/solar-system/theia.ts.txt) also prints an order-of-magnitude audit. Adopt 4.04 × 10¹⁴ m³/s² for the incoming pair, 6.6743 × 10⁻¹¹ in SI for the gravitational constant and the prototype's illustrative impactor mass of 0.107 times the final Earth mass. Subtract the escaped material and Moon first to obtain that Earth mass. Compare the relative orbit at contact with the initial circular lunar orbit at its full collected mass. These estimates use two different pairs.

| Quantity | Incoming pair | Earth and Moon |
| --- | ---: | ---: |
| Momentum of either body in its pair's centre-of-mass frame, kg m/s | 5.73 × 10²⁷ | 2.97 × 10²⁶ |
| Magnitude of orbital angular momentum, kg m²/s | 3.96 × 10³⁴ | 7.13 × 10³³ |
| Orbital energy including mutual attraction, J | 5.04 × 10³⁰ | −6.13 × 10²⁹ |

The contact kinetic energy is 2.87 × 10³¹ J. About 5.66 × 10³⁰ J leaves these two orbital accounts. How much heats the rock is unknown. The spin, shape, escaping material and internal binding energies are missing. The orbital planes also differ, so subtracting the magnitudes would give an incomplete angular momentum balance. The fixed-target path omits roughly 1,030 km of offset and 1.06 km/s of motion of the target relative to the incoming pair's centre of mass at contact. The fit tests constrain the relative encounter. A barycentric solution still needs to move both bodies and carry the escaping momentum.
