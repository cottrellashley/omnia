# Tiles are unpacked faster

28 December 2026.

On the way out from the ground the picture was still coarse on the owner's MacBook Pro, although the tiles came over the line in time. Unpacking them took too long: a zoom asks for hundreds in a second, and three helpers unpack them one after another.

Most of that time went into undoing the folds of a picture. A fold is undone by four lifts, and each of them went over the whole plane. Now all four go down it together, so a plane is read once and written once. Zeros are looked at four at a time, and a plane that holds nothing else is not unfolded at all.

On the owner's MacBook Pro a tile of the real Earth takes 2.6 ms instead of 4.4 ms after its bytes are unpacked. In the cloud it is 8.6 ms instead of 12.4 ms. Both are the middle of about 200 tiles, and every byte of them came out as before. A test holds the quick way against the obvious one, to the last bit.

A ride on that laptop had this change, the one before it ([D-0165](../decisions/0165-a-zoom-out-that-stays-sharp.md)), and the level of tiles that [limits.md](../limits.md) asks for. On the way out from the ground 2% of the pictures lack a tile, where it was 42%. On the way in it is 22%, where it was 32%. All pictures came in time. The numbers stand on [slowest.md](../slowest.md), with what is slowest now.
