# D-0173: Close by, each pixel of a wall works out what stands out of it

- Date: 28 December 2026
- Status: accepted. The look is the owner's, who chose ink and colour on 28 December 2026. No laptop has measured what it takes. [D-0193](0193-a-theme-ends-slowly-before-a-wall.md) replaces the widths at which the drawing ends
- Decided by: the agent that draws today's Earth
- Raised by: the owner's words "I want all of new yourk so I can zoom in ALL the way from EARTH level", and [D-0170](0170-who-draws-what-on-the-way-down.md), which asks for a close form of every part

## Decision

**A wall stays the one flat face that it is from afar.** Nothing is loaded and no shape is made as somebody comes close. From where a pixel is smaller than 7 cm, each pixel of the wall works out what the eye meets first on its way to that spot: the front of a sill, its upper side, its end, the niche of a window, the frame in it, one of the two sashes, a pane, or a brick.

**The way to the lamp is followed in the same manner.** So a hood throws its shade over the window under it, and an air unit throws one on the sill.

**Everything stands where it stood from afar.** The close form reads the same numbers for bays, floors, windows and chance. Between pixels of 7 and 3 cm the one form goes over into the other.

**Bricks come in by themselves.** Their rows show once a pixel is smaller than half of a row, then the tone of each brick. Close by, each brick has a worn outline, a face that stands 5 mm before the mortar, a side that shows, pores and grains of sand. One row in six shows the short ends. Which brick lies where follows from the house and the place in the wall, so it is the same at every visit. The wall keeps its mean colour as they come.

**Shops, iron stairs and level roofs are worked out in the same way.** None of them has a shape or a byte of its own.

- **A shop** takes about two and a half bays. It has panes between two pillars, goods or figures behind them on a floor of their own, a door that lies 85 cm back at one end, and a sign over it. Every second letter on a sign is a vowel, so a word sounds like a name and means nothing. In about one shop of four a blind of cloth comes 1.15 m out over the street. It hides much of its shop, so it has one form from afar and close by.
- **Iron stairs** stand on two of three houses of four to eight floors. They have a platform under the windows of each floor, a rail round it, a flight up to the next, and a ladder at either end. Somebody looks through iron, so each pixel works out how much of its way is covered. From afar each piece covers what it does in the mean.
- **A level roof is a wall that lies on its back.** Pipes, vents, windows over a stair, hatches and boxes with fans stand on it as blocks. A place is 3.7 by 3.2 m large, and six of ten have one of these.

**There are two pipelines, and a city uses the plain one.** The close one is taken for a whole picture, where its pixels are smaller than 7 cm.

**The light has two as well.** One is for pictures in which something stands on a ground, and the other for globes alone. So a globe takes no work for walls, for their shadows or for the shares of the sky that they leave. In the views of [D-0071](0071-the-speed-that-was-liked.md) it takes 3 to 7% less work than before there was a close form.

**The shared picture keeps what a wall's own shapes leave of the lamp.** That share takes 8 of the 16 bits that held the share of the sky, and the sky keeps the other 8. Both the washes and natural light use it.

**From 45 to 10 cm the drawing goes back into natural light.** The number `drawn` does that, as [D-0170](0170-who-draws-what-on-the-way-down.md) says. In natural light a shade between walls also gets some light from the walls and streets round it, about a quarter of what the lamp gives. That number is chosen by eye.

**The depth of a picture reaches as far as its highest house.** Somebody who looks at a brick 12 m over the street has the rest of the house hundreds of widths before the middle of the picture. The span of depth used to end at 16 widths.

## Why

- **It takes no bytes and no triangles.** A front with 12 windows would need several thousand triangles for its frames, sills and hoods, and tens of thousands for its bricks.
- **Nothing flickers.** The share of a pixel that each piece covers is worked out from rectangles, and not from points. So a thin bar goes softly, and never by jumps.
- **It works for every wall on Earth at once.** What a sort of wall has on it is a few lines in the kit.

## What it gives up

- What stands out of a wall ends at the edge of that wall. A sill never shows past the corner of its house, and no hood throws a shade on the house next door. A blind of cloth ends at the corner too, and a box that stands within 60 cm of the far edge of its roof loses its top there.
- No shade of a blind or of iron stairs falls on the street.
- Only shapes with square corners, slanted cloth and thin bars. A round arch or a carved head needs a way of its own.
- Roofs that slope have nothing on them yet, and no chimneys.
- Each pixel of the close form takes more work than one of the plain form. How much, no laptop has measured.

## What it changes

`kit/looks/bricks.wgsl`, `walls-close.wgsl`, `shops.wgsl`, `stairs.wgsl` and `roofs-close.wgsl` are new, and the other files of walls and roofs choose between the two forms. `kit/shaders/filled.wgsl` packs the two shares with `sky_and_lamp`. `engine/shared/light.wgsl` reads them, and has a switch for pictures of globes alone. `engine/stages/ground/buildings.ts` has the two pipelines, and `engine/plan/eye.ts` the span of depth. [look.md](../look.md), [design.md](../design.md) and [D-0170](0170-who-draws-what-on-the-way-down.md) say that it is there.

## How it is tested

`tests/kit/walls.chip.test.ts` asks the chip for numbers and holds them against [a slow way](../../tests/oracles/blocks.ts) that follows one straight line at a time.

- A block hides what a line to the eye says, and throws the shade that a line to the lamp says. An opening shows its back, its floor and one side in the same way. A blind of cloth hangs where [a line followed in small steps](../../tests/oracles/cloth.ts) meets it.
- On the way from pixels of 10 cm to 1.5 mm, in 36 steps, no step changes the mean colour of a square by more than 0.02. That holds before windows, pillars, boards, iron stairs, the panes of a shop, its door and its sign, and on a roof.
- The two pipelines give the same picture where the one takes over from the other.
- The same brick lies at a spot from every distance, the wall keeps its colour as its bricks come in, and no two stretches of clay are alike.

`tests/draw/eye.test.ts` holds the span of depth and the way back into natural light. A photograph comes once the eye leans in the engine.
