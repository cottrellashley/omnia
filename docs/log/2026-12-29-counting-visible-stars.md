# Counting the lights that can be seen

29 December 2026. Part of [deep space](../changes/0017-deep-space.md).

The chip lays out 64 lights together. Each light used to look through all the earlier places to count how many were visible. Now the group shares two words of 32 bits. Each visible light sets its own bit. After the group is ready, it counts the set bits before its own and takes that place. The order stays the same whichever light finishes first. The number of places sent on to the next pass stays the same too.

A test puts lights at both ends of each word, leaves the next group empty, fills the third and ends with one more light. It checks the order, the number before every group and the total. The two measure laptops have yet to tell how much of a picture this saves.
