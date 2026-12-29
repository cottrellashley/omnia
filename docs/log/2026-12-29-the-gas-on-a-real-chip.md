# The gas of the web on a real chip

29 December 2026. The gas between the galaxies did not show on a MacBook Pro with an M4 Pro where the picture is about 2.5 billion light-years wide, nor in the universe seen whole. Only the galaxies were there, as bare points. The software chip drew the gas at both widths, and the console of the Mac held no fault.

**The cause.** The shader of the gas asks for `tanh` of how long a step is, against how thick a thread is. In a wide picture that comes to 47 and more. On Apple's chips `tanh(x)` is 1 up to 43, 0 at 44, and no number at all from 45 on. Every negative number gives -1, as it should. One such step makes the light of a whole pixel no number, and that is drawn black. The thread that has the Mac found this by running the function by itself on it.

**The cure.** `part_below` in `engine/stages/space/gas.wgsl` holds the number down to 10. From there on `tanh` is 1 to the last digit, so no picture of the software chip changes.

**So that nobody meets it again.** The check `chips` now refuses `tanh`, `sinh` and `cosh` in every shader, unless a `clamp` is all that goes into them. Two tests hold it to that.

Proved: the drawn tests of deep space pass, and the check finds a planted fault. Not proved here: that the gas shows on the Mac. That is looked at as soon as this is online.
