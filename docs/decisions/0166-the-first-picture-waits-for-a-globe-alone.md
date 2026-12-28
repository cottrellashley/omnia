# D-0166: The first picture waits for a globe alone

- Date: 28 December 2026
- Status: accepted. Its numbers come from rides on the owner's MacBook Pro, which is no measure laptop
- Decided by: the agent that watches where Omnia is slow
- Raised by: a ride with every shader built anew, as on somebody's first visit. With stars, galaxies, trees and buildings in the engine, the first picture came after 5.9 s

## Decision

**Before the first picture, only what draws a globe is built:** the ball with its map, the light and the air, the orbits and marks, the ink, and the hills that the ball is shaded with. That is 15 of some 50 shaders.

**All others are built behind the pictures.** First comes what the picture on the screen lacks: the stars, a ground close by, rings, trees. After that come the others, one group after another, whether anybody has asked for them or not. So on the way down all of them are there already.

**Until a shader is there, its part is missing and nothing waits.** A ground close by shows as the ball. A picture that lacks something says that it is still coarse, and comes again by itself once it lacks nothing.

**Samples of matter stay as they were.** What draws them is begun when the first page of a sample is held.

## Why

A chip that has never seen a shader builds it anew, and a machine keeps it after that. So only a first visit pays, and a first visit counts most.

These are rides on the owner's MacBook Pro (M4 Pro, Chrome 159), from pages on the same machine, with every shader told a little differently so that none was kept.

| | Before | Now |
|---|---|---|
| The first picture, a first visit | 5.9 s | 1.6 s and 1.7 s |
| Everything in it is sharp | 6.7 s | 2.4 s and 2.5 s |
| The first picture, a later visit | 0.26 s | 0.15 s to 0.17 s |

The last shader was built 7.5 s after the page was opened. In all that time no picture was late: the longest gap was 19.3 ms, but for one of 62 ms right after the first picture.

**The groups come one after another and not all at once,** because a browser builds some shaders side by side, and a dozen heavy ones hold up those that the picture lacks.

## What it gives up

- Somebody who dives from the first second on may come to a ground whose shaders are not there yet. Then the ball is drawn there for up to some seconds.
- The stars come in about 0.3 s after the globe.
- The first picture still waits 1.5 s for one shader, the ball with its map.

## What it changes

`docs/design.md`: "One engine worker". In the code: `engine/draw/draw.ts`, `engine/draw/behind.ts`, `engine/stages/surface/surface.ts`, `engine/shared/hills.ts`.

## How it is tested

- `tests/draw/behind.test.ts`: what a picture lacks is built first, the others one after another, each once, and a fault is told.
- `tests/run/late-looks.test.ts`: a picture that lacked something comes again, and is settled only then.
- Every test that draws waits for all shaders, so the photographs show the whole picture.
- `npm run ride -- --first` tells of each shader, when it was begun and how long it took. It belongs to gate 9.
