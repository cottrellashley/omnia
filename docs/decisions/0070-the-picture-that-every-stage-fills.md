# D-0070: The picture that every stage fills, and the way from a camera's light to ink

- Date: 28 December 2026
- Status: accepted for the form of the picture. What a globe looks like is the owner's, who chose light as a camera has it from space, and ink and colour on the ground. The two widths are proposals, and no laptop has timed any of it
- Decided by: the agent that built change 0012
- Raised by: change 0012, which draws the first real globe. The trial of [D-0026](0026-the-rules-of-the-ink.md) had a picture for ink alone, with its light already in it

## Decision

**A stage says of each pixel what is there, and nothing of how it looks in the end.** Light, air, tone and ink are worked out from that once, the same for every stage.

| What | Its form | Bytes |
|---|---|---|
| Which thing it is, by its number in the plan. 0 is nothing | `r32uint` | 4 |
| Where on the thing it lies, as two shares | 2 x 16 bits | 4 |
| Which way it faces, and how much of the pixel it covers | 2 x 12 bits, and 8 | 4 |
| How much of red, green and blue light it throws back, and how smooth it is | 4 x 8 bits. The colours are kept as their roots | 4 |
| The light that it gives by itself | 3 x 9 bits, and 5 for one power of 2 | 4 |
| How deep it lies | `depth32float` | 4 |

The four in the middle lie in one picture of `rgba32uint`. WebGPU counts 20 of its 32 bytes for one pass. The light that comes of it has a picture of its own, `rgba16float`. Together that is 32 bytes of memory for a pixel.

**The numbers are packed by hand.** The functions of WGSL for it are lost on Apple's chips, where a pass writes what they give into a picture of whole numbers. The check `chips` refuses them.

**Depth counts from the middle of the picture.** It is `(a + b * toward) / (1 - perspective * toward)`, so one formula serves the flat view and the one with perspective, and flat things need it at their corners alone. What is nearer has the greater depth. What lies 32 widths behind the middle or more still shows, and hides nothing that lies further still.

**One number says how far a picture has gone from what a camera sees to ink and colour.** It is called `drawn`, and every shader has it beside the perspective. It is 0 while the view is wider than 0.3 radii of the ball in the middle, and 1 from 0.1 radii down. It goes by doublings, and starts and stops gently. So the globe flattens and becomes a drawing in one movement ([D-0090](0090-space-is-seen-in-perspective.md)).

- The light of a camera goes by `1 - drawn`: the shine of water, the air, and what a film makes of bright light.
- The washes of `kit/shaders/drawn.wgsl` come by `drawn`. What they give is what the screen shows.
- Water is what is smoother than 0.5. In a wash its smoothness says how light it is: 0.9 is deep, and 0.55 the lightest. So the look of the water can lay strokes on it.
- Level ground is equally light at every hour of the day. For hills the lamp stands no higher than half of the way up.

## Why

**The light has to come last.** A stage that works out its own light can take no shadow of a moon, no air and no lamp that another stage draws. The trial kept the finished wash, which leaves nothing for a camera's light to start from.

**One picture for both looks costs nothing more.** What a thing throws back and how it leans is what a wash needs as well.

**The change lies where the view flattens,** because there the ground fills the picture and no edge of the globe is left to give it away. Stills at six widths show it as one movement. It has not been seen in motion on a real chip.

## What it gives up

- The picture takes 32 bytes a pixel, and the trial took 24 with its light. In 96 MiB there is room for 3.1 million pixels. A larger window is drawn with fewer pixels than it has.
- Four kinds of numbers lie in one picture, so the chip cannot smooth them. Where two things meet, a pixel holds one of the two and says how much of the pixel that covers.
- A thing that is water and rough cannot be told from land.

## What it changes

[design.md](../design.md), "The look". The table of the picture in D-0026. `kit/shaders/filled.wgsl`, `kit/shaders/eye.wgsl`, `engine/plan/eye.ts` and `engine/shared`.

## How it is tested

`tests/draw/eye.test.ts` holds the numbers of the eye against the formulas here, and `drawn` against its two widths. The check `chips` has a planted fault.
