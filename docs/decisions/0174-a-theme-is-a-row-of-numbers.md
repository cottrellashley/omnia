# D-0174: A theme is a row of numbers, and one program draws them all

- Date: 28 December 2026
- Status: accepted. The five themes are proposals until the owner has seen them in the engine. No laptop has timed any of it
- Decided by: the agent that draws today's Earth
- Raised by: the owner's wish for themes that draw the whole view (R52), and question 34

## Decision

**The engine draws the whole view in one theme at a time.** There are five. Ink and colour opens first, because the owner chose it (R54). The others are Survey, Sunbeam, Diorama and Nocturne. [look.md](../look.md), "Themes", shows them.

**A theme is one row of numbers.** They say what its ink, its paper, its washes, its shade, its night, its lamps, its water and its glass are like. `kit/looks/themes.ts` holds a row for each, and the one program in `kit/shaders/drawn.wgsl` reads it. A new theme is a new row, and no new shader.

**A change of theme shows in the next picture.** It writes 272 bytes to the chip. No page is fetched, no shape is made and no shader is built for it.

**A theme says how things look, and never what is there.** The place, the date, what is chosen, every shape and every shadow stay the same.

**A palette moves the hue of a colour, and leaves how light it is.** It takes plants, what is warm, what is blue, what is grey and the streets a part of the way to a colour of the theme. So whatever can be told apart in one theme can be told apart in all.

**Survey is what a camera sees, down to the last brick.** The number `drawn` of [D-0070](0070-the-picture-that-every-stage-fills.md) stays at 0 in it, at every width.

**Ink and colour and Survey leave space alone. The other three paint it.** From the planets up Omnia is to feel like Cosmoscope (R37), so the theme that opens first keeps the light of a camera there. In Sunbeam, Diorama and Nocturne the light and the shade of space stay as they fall. Its colours go to the palette, its dark gets a colour, and a body gets a thin outline. That is the answer that [question 34](../open-questions.md) had taken as assumed.

**The theme is no part of a view.** Two people who share a view may each see it in a theme of their own. The page writes the theme behind the link of the view, as the word `style`. A link that names one opens in it, and leaves alone what the visitor has chosen before. The browser keeps that choice under the name that the local journey uses, so it counts in both.

**A theme without a palette is spared the work for one.** The pass of light and the last pass each have a pipeline with that work and one without. All of them are built before the first picture, so no change of theme waits.

**At night every street has lamps, by rule.** No source says where they stand. So they stand 24 m apart on both sides in turn, 6 m high. From afar a street is one even band of light. The theme says what colour the light has.

## Why

- **The engine knows what each pixel is.** The themes of the local journey ([D-0108](0108-one-view-several-looks.md)) work on a finished picture, and guess from its colours what is water and what is a street. Here every stage says it.
- **Five programs would drift apart.** Whoever mends the light of a wall would have to mend it five times.
- **Nothing on the path of a picture may wait,** and a shader that is built on the way is a wait.

## What it gives up

- A theme can do only what the numbers say. Rows of hatching or the marks of a dry brush would need a step of their own in the one program, and every theme would then have it.
- The names of the themes stand in the contract. So nobody can bring along a theme of their own yet, as with other looks (question 13).
- Names and marks have no numbers in a theme yet. They come with the names.
- The outline of a coast that comes with a picture from above is dark in every theme, also where the ink of the theme is gold.

## What it changes

`contract/theme.ts` names the themes, and `kit/looks/themes.ts` holds their numbers. `kit/shaders/drawn.wgsl` takes them. `engine/shared` hands them to the passes, `engine/draw` and `engine/run` carry the choice, and `engine/act` has the action `paint`. `apps/omnia` has the setting. In the pages: [look.md](../look.md), [design.md](../design.md), [vision.md](../vision.md), [open-questions.md](../open-questions.md), [CONTRIBUTING.md](../../CONTRIBUTING.md), [D-0140](0140-ink-and-colour-on-the-ground.md) and [D-0108](0108-one-view-several-looks.md).

## How it is tested

- `tests/kit/drawn.chip.test.ts` asks the program about every theme. A palette never turns round which of two things is the lighter. More light never makes a side darker. Night is darker than full light. Water is never black. Space is left alone, or its dark is lifted and the order of its light kept.
- `tests/act/engine.test.ts` and `tests/run/run.test.ts` change the theme while the engine runs, and after its chip was lost. The view stays, and nothing is asked of the line.
- `tests/omnia` holds the link that names a theme, and the choice that a browser keeps.
- Whether a theme is beautiful is for the owner's eye.
