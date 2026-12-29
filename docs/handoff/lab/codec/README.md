# Buildings in four to eight bytes

A way to write building outlines that takes 4.3 bytes a building at steps of 0.5 m, 5.2 at 0.25 m and 6.4 at 0.1 m. That is the mean over 96 random pieces of the world's map (Overture 2026-12-16.0, 3,234,161 buildings). The same rows take 11.2 bytes as differences with brotli at 0.1 m.

How it works, in the order in which it is written:

1. Each outline becomes a turned box, a shape of right angles, or a free polygon: the cheapest one whose edge lies near enough to the true edge (`fit.py`).
2. The places of a tile are written as counts. A square is halved again and again, and each time the number in one half is written. The order of the buildings then costs nothing, which saves about log2(n) bits each.
3. Direction, sides and shape are foretold from the two nearest buildings that are known already, and only the difference is written (`boxes.py`).
4. All of it goes through a coder that learns how likely each answer is (`rc.py`). It can start with chances learned elsewhere, which saves another 2%.

`tiles.py` holds `encode` and `decode`. Every tile was decoded again and compared in the first test (`try` on three places, no wrong tile).

What it does not hold: windows, roofs and heights that nobody knows. Those come from rules.

a file of results that is not kept here has the numbers for each of the 96 places, `show.py` prints the table, `ny.py` packs one parquet file.
