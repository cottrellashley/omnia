# The globe on a real chip

The globe was opened on a MacBook Pro with an M4 Pro, the first real graphics chip that it met. Its ground was black there.

**The cause.** The picture that every stage fills keeps the colour of a pixel as four small numbers in one whole number. WGSL has functions that pack them so, such as `pack4x8unorm`. Where a pass writes what they give straight into a picture of whole numbers, Apple's compiler loses it, and says nothing. The software chip gets it right, so no test could see it. Small shaders on the same machine showed which functions are touched: `pack4x8unorm`, `pack4x8snorm`, `pack2x16unorm` and `pack2x16snorm`, in every place of the four numbers but the first.

**The cure.** `kit/shaders/filled.wgsl` rounds and shifts by hand. With that, land, snow, sea and the shine of the sun show on the same machine. A new check, `chips`, refuses the four functions in every shader.

**What else changed.** Clear air has clouds, a pattern that is worked out and stands for no real weather. They clear away while the view goes nearer, between a width of 1.4 and of 0.35 radii. The night side is lighter, and hills have a shape there.
