# Up to 120 pictures a second

28 December 2026.

The owner's MacBook Pro shows 120 pictures a second, and Omnia gave it 60. Now it gets up to 120 while something moves, as [D-0092](../decisions/0092-as-sharp-and-as-smooth-as-the-screen.md) asks for, as long as the chip needs no more than 6.75 ms for one picture. When it needs more, or pictures come late, it is 60 again, and nothing else changes. A chip that is too slow for 60 still gives up pixels after that.

The wait after a step up that proved wrong was meant to grow up to 64 s, and it never got past 10. That is mended.

`npm run ride` now also says what each step of a picture costs, by the clock of the chip itself. So the dearest one can be found.
