# D-0166: The first picture waits for a globe alone

- Date: 28 December 2026
- Status: accepted. Its numbers come from rides on the owner's MacBook Pro, which is no measure laptop
- Decided by: the agent that watches where Omnia is slow
- Raised by: a ride with every shader built anew, as on somebody's first visit. With stars, galaxies, trees and buildings in the engine, the first picture came after 5.9 s. Later the same day the first picture still waited for five shaders that it does not need, and a link to New York waited for shaders that only a street needs

## Decision

**Before the first picture, only what draws a globe is built:** the ball with its map, the light and the air, the orbits and marks, the sharp finish, and the hills that the ball is shaded with. That is 10 of some 50 shaders.

**All others are built behind the pictures.** First comes what the picture on the screen lacks: the stars, a ground close by, rings, trees. After that come the others, one group after another, whether anybody has asked for them or not. So on the way down all of them are there already.

**A picture waits only for the shaders that it is drawn with.** `engine/draw/asks.ts` says of a plan what it asks for. A town from 1 km up does not ask for the close look of a wall, and a ball under a ground does not ask for the ball that shows through it.

**The ball of the first picture knows only a few looks:** sea, land, ice, a star, and the plain one. All others show as the plain one until the whole ball is there. That is built at once where a picture has such a look, and otherwise after all that a dive to a street needs. In `kit/looks/looks.ts` each look says whether it is one of the first.

**A shader that has a simpler form is drawn in that until its own is there.** The light of a theme, the light on whatever stands on the ground, and the finish that is out of focus are such. The simpler form is right for a globe, and close to right for all else.

**Until a shader is there, its part is missing and nothing waits.** A ground close by shows as the ball. A picture that lacks something says that it is still coarse, and comes again by itself once it lacks nothing.

**What draws samples of matter comes last of all.** It is begun once everything else is built, or when the first page of a sample is held if that is sooner. A software chip always waits for that page, because it takes half a minute for these shaders and draws hardly anything meanwhile. The shaders that only one sample needs are still begun with its page ([D-0119](0119-a-sample-is-drawn-with-no-more-than-it-has.md)).

**A browser is given one shader at a time.** The next one is handed over when the last one has been read, and pictures come in between. A browser reads shaders on the thread that also hands the pictures to the chip, and it reads all that it was given at once in one go. A software chip is given all of them at once, because each of its pictures takes too long for that.

## Why

A chip that has never seen a shader builds it anew, and a machine keeps it after that. So only a first visit pays, and a first visit counts most.

These are rides on the owner's MacBook Pro (M4 Pro, Chrome 159), from pages on the same machine, with every shader told a little differently so that none was kept.

| | Before | Now |
|---|---|---|
| The first picture, a first visit | 5.9 s | 1.2 s. It was 1.6 s and 1.7 s with every look in the first ball |
| Everything in it is sharp | 6.7 s | 2.0 s |
| The first picture, a later visit | 0.26 s | 0.15 s to 0.17 s |

The first picture was timed once more on that machine, in the Claude app's own browser, which is Chrome as well:

| | Before | Now |
|---|---|---|
| From the start of the engine to the first picture of the globe, a first visit | 1.76 s to 1.82 s | not measured as a whole |
| The part of that in which shaders are built | 1.76 s | 1.06 s |
| A link to New York at 1 km: the first picture that has the town | 4.57 s | not measured |

The last shader was built 7.5 s after the page was opened. In all that time no picture was late: the longest gap was 19.3 ms. Right after the first picture there is a pause of 40 to 90 ms, in which nothing new is there to be shown.

**Each look costs time before the first picture.** On the same Mac the ball with every look takes 0.97 s to build, and with the first five 0.55 s. Each of the others adds 0.01 to 0.08 s. Both draw a globe in the same time.

**The groups come one after another and not all at once,** because a browser builds some shaders side by side, and a dozen heavy ones hold up those that the picture lacks.

**Reading is what holds up a picture, and not building.** On the way in to New York the pictures stood for 34 to 49 ms, 30 m above the street, in each of four rides on that Mac. There the first page of a sample came, and six shaders were handed over at once. The browser read them for 49 ms in one piece. What it built from them afterwards took up to 109 ms on other threads, and no picture was late for that. Two of the six hold every look of matter, and each takes a little under half of the time. So a picture can still be late by about 22 ms where one of these is read, and that now happens long before anybody comes close, most often while the view rests. Two rides since then had no gap above 10 ms at 30 m, and the sample was there when they came to it. The ball with all its looks and the walls of a town are of nearly the same length.

## What it gives up

- What draws samples is built for everybody, also for those who never come to one. It takes about 2 MiB on the chip while there is no sample.

- Somebody who dives from the first second on may come to a ground whose shaders are not there yet. Then the ball is drawn there for up to some seconds.
- The stars come in about 0.3 s after the globe.
- The first picture still waits for one large shader, the ball with its map in the first looks. Alone it takes 0.55 s, and beside the others 1.0 s.
- On a first visit by a link to another planet, that planet is plain for about a second.
- In the first seconds of a first visit, a picture in ink and colour may be lit as a camera sees it.

## What it changes

`docs/design.md`: "One engine worker". In the code: `engine/draw/draw.ts`, `engine/draw/asks.ts`, `engine/draw/behind.ts`, `engine/gpu/forms.ts`, `engine/gpu/shaders.ts`, `engine/shared/light.ts`, `engine/shared/finish.ts`, `engine/stages/surface/surface.ts`, `engine/shared/hills.ts`, `kit/looks/looks.ts`.

## How it is tested

- `tests/draw/behind.test.ts`: what a picture lacks is built first, the others one after another, each once, and a fault is told.
- `tests/gpu/shaders.test.ts`: a browser is never given a shader before it has read the last one, and one that is wrong holds up none of the others.
- `tests/draw/first.chip.test.ts`: which shaders are built before the first picture, which plans ask for all looks, and that a picture at each of eight widths waits for what it is drawn with and for nothing else.
- `tests/gpu/forms.test.ts`: a shader is drawn in the first of its forms that is there.
- `tests/run/late-looks.test.ts`: a picture that lacked something comes again, and is settled only then.
- Every test that draws waits for all shaders, so the photographs show the whole picture.
- `npm run ride -- --first` tells of each shader, when it was begun and how long it took. It belongs to gate 9.
