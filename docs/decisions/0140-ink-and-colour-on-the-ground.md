# D-0140: Ink and colour on the ground

- Date: 28 December 2026
- Status: the look is the owner's choice. Its numbers are proposals. No laptop has timed any of it, and it has not been seen in motion on a real chip
- Decided by: the owner (R54). The agent that draws today's Earth wrote down what follows
- Raised by: R44, which asks for an Earth of today that looks real down to its buildings, and R40, which asks for a look of our own. The rules of [D-0026](0026-the-rules-of-the-ink.md) are older than both

## Decision

The owner was shown the same streets of New York twice, once with real materials and light and once in ink and colour, and chose ink and colour. **So everything on the ground has its real place, its real size and its real colour, and it is drawn.** From space a globe stays as a camera sees it. [look.md](../look.md) holds the rules, with pictures.

**Washes cover everything.** The colour of a thing is laid flat, a little fuller than it is. No paper is left bare, and nothing is hatched.

**All shade is one cool wash.** The lamp stands where the real Sun stands at that date and hour, so shade falls where it fell.

**A line lies where a thing ends, and where it turns.** Every line is as thick as every other, on every screen. It is dark by day and by night.

**Lines are found in the picture, and are no longer prepared.** What every stage fills in already says how deep a pixel lies and which way it faces ([D-0070](0070-the-picture-that-every-stage-fills.md)). A line lies where the depth jumps, on the nearer of the two, and where the way of facing turns. On a coast, along a road and round a brick there is no jump. There the map or the material says how far off the edge is, and a line lies within half the width of the pen.

**One file holds the look:** `kit/shaders/drawn.wgsl`. Whatever draws on the ground takes its washes, its light, its water and its lines from there.

**A theme is another last step.** A visitor can choose one (R52, [D-0108](0108-one-view-several-looks.md)). It gets what every stage has filled in, as ink and colour does, and changes nothing of what stands where. Ink and colour is the one that the engine draws with, and it is an animated illustration, which is what the owner prefers. The five themes of the local journey work on a finished picture. None of them is this look yet.

### What becomes of the rules before

| Rule of [D-0008](0008-the-look.md) and [D-0026](0026-the-rules-of-the-ink.md) | Now |
|---|---|
| Strokes live on things, and the cook prepares them | It holds in what it was for: no line may slide over its thing. But nobody prepares a line on the ground |
| No line is looked for in a finished picture | Turned round, for the ground. The reason against it was that a line found anew in each picture may move a little in each. That is what gate 20 has to measure |
| Paper is left free, and shade is drawn in rows | Gone |
| A drawing changes only at a band, and a band grows out of the one before | Gone for lines. What stands on the ground comes as it grows large enough to be seen, and the ink of things grows with it ([D-0170](0170-who-draws-what-on-the-way-down.md)) |
| Ink is drawn at the size of the screen | It stays the aim. A pen of one pixel in a picture that is enlarged afterwards is soft (question 8) |
| The four marks | They stay. None of them has been drawn in the new look yet |

## Why

- **The owner's words.** Today's Earth "should look like building and stuff realistically" (R44), and "When we make something look exactly LIKe reality we loose peple as it TRIES and can never get there" (R40). Real buildings that are drawn answer both.
- **A guess reads as drawing, and not as a mistake.** Of the buildings on open maps, only about 8 in 100 have a known height, and hardly any has a known colour. In a picture that passes for a photograph each wrong window shows.
- **The past can be drawn in the same way** without passing for a photograph of what no camera saw.
- **The choice can be changed later.** Both pictures came from the same facts, the same shapes and the same rules. Only the last step differed.
- **Lines cost no bytes.** The strokes of one tile of a dense town took up to 146 KiB, and the line has room for about 24 KB with all layers together. How to send them was an open question, and it falls away.
- **A line that is found lies on its thing by itself.** The view is parallel, so the edge of a thing moves across the screen as the thing does.

## What it gives up

- **The look changes on the way down.** A globe as a camera sees it goes over into a drawing, where real materials would have been one look all the way.
- **A line that is found can shimmer** where the things are hardly larger than the pen. So the ink of things fades as the view widens ([D-0170](0170-who-draws-what-on-the-way-down.md)).
- **It takes reads for every pixel, and not only where ink lies.** Eight neighbours are asked how deep they lie, and four which way they face. With what the pixel itself holds that is 14 reads. The trial "Filling pixels" of the rig stands for 11.
- **Without its washes the drawing cannot be read.** Before, the ink alone was to say what a thing is.
- The hatched town, its paper and its hours are gone from the ground. Its film still runs in the rig, as a heavy load. At the end of milestone 0 the owner was to judge that film. In its place the owner judges the way down in ink and colour.

## What it changes

[look.md](../look.md) is written anew, with its pictures. [requirements.md](../requirements.md): R54. [design.md](../design.md): "The look", "Four stages draw everything" and "One surface, from orbit to a street". The status of D-0008 and D-0026. [open-questions.md](../open-questions.md): N3 and question 8. [gates.md](../gates.md): how gate 20 is measured, and what the owner judges. [plan.md](../plan.md): milestone 0. [glossary.md](../glossary.md), [limits.md](../limits.md), [status.md](../status.md). In the code: `kit/shaders/drawn.wgsl`.

## How it is tested

- `tests/kit/drawn.chip.test.ts` asks the functions of `drawn.wgsl` on the software chip: a wash keeps its hue, shade is never black and never grey, night is darker than day, and a line comes with the jump and never goes with a greater one.
- Gate 20. The view is parallel, so the picture of one moment can be laid exactly over the picture of the next. What is left over is what the lines have moved.
- Whether it is beautiful is for the owner, who has seen it in stills.
