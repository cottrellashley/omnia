# The years of a building on the map

28 December 2026. Part of [change 0015](../changes/0015-the-near-ground.md).

A map maker can now [supply years](../../CONTRIBUTING.md#when-buildings-change) for a building and the parts that stand for it. A hall and its replacement can share a plot. The old building leaves when the new one arrives. No list of scenes or changes to the drawing code are needed.

The tests hold the colours of three roofs on one plot against a change in the satellite picture. Only the roof that stood that year changes. A vanished neighbour leaves today's street and the other buildings alone. The importer also keeps a closed outline closed when the last corner falls at the end of a batch of sums.

The register gives no answer where a building has never been recorded. The other layers of the town still hold one date. Drawing a whole city and checking it against older maps remain open. See [D-0106](../decisions/0106-years-on-the-map.md).
