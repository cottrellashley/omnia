# D-0190: At speed a view keeps one hour of the day and one day of the year

- Date: 28 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise. It narrows [D-0004](0004-fast-time.md) in two places: day and night no longer become an even light, and what goes round is drawn by its own rule long before 18 rounds a second. No measure laptop has tried it
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: films of time that runs. At ten days a second day and night went over the globe ten times a second, and at a month a second thirty times

## Decision

**What a view is about stands still at speed. What goes round beside it becomes a ring.** Both follow from how many times a thing goes round in one second of watching. The numbers are proposals and stand in [limits.md](../limits.md), "Fast time, and flashing".

**1. The ground under the eye keeps one hour.** Day and night go over it as they do, up to one round a second. By 1.5 rounds the lamp has come to a stand, 40 degrees past noon over the place under the eye. That is an afternoon. The ground stays where it is, and all that is seen in space is turned about the axis of that ground.

**2. What the view is about keeps one day of the year,** and so does all that this lies in. The same two numbers hold for its way round. It stands where the middle of its circle is over its own equator, so neither of its poles is turned away from the light.

**3. Whatever goes round beside it becomes an even ring** between 3 and 9 rounds a second. The thing itself is no longer drawn then, and the ring gives as much light in all as the trail did. Something is beside the way as far as the middle of the picture has not come to it. So in a view of the whole Solar System a chosen planet becomes a ring like the others.

**4. Nothing jumps on the way there.** While the pace grows from the first number to the second, a thing lingers more and more at the place where it comes to stand, and hurries through the far side. From half of the way on it only swings to and fro.

**5. Time stops at a date that looks the same.** Each picture at speed has a landing: the nearest date at which a picture at rest shows the same hour, and the same day of the year. Whoever stops time comes to that date, and sees nothing move. It lies less than one round away of the slowest thing that stands still. The pause is as long as the speed needs to go down evenly to nothing right on that date, from 0.3 up to some 2 seconds. A shorter one would have to jump there, and a longer one would let the light swing round while time comes to rest.

**6. Time slows down into its two ends.** They are the present and the first instant. Within the last 2 seconds of watching the speed goes down evenly, and time stops right on the end. What stood still goes over in the same seconds to where it is on that date: the hour, the day of the year, and all that had become a ring. So the last picture at speed is the one at rest. The light goes to its last hour over longitude 0 and never over 180, whatever lies under the eye. So nothing jumps where a ground has only partly come in front. Whoever stops time in these seconds comes to rest on the end. Where a flow slows down toward an end by itself, this begins once the flow would need no more than a second to get there.

A recipe may name a look of its own for speed (`fast look`). The engine does not draw one yet, and does by the rules above whatever it says.

All of this follows from the date, the pace and the width. The line of time always tells the true date. The same view gives the same picture, whichever way a person came to it.

## Why

**An afternoon and not an even light.** The mean of a day has no shade. A globe in it is a flat disc and a hill cannot be seen, so a picture at speed would look like nothing that a person has seen at rest. It was drawn that way for the clouds of a real sky ([D-0073](0073-clouds-of-a-real-sky.md)), and taken out again. People know pictures that are taken at the same hour of every day. The lamp of an afternoon still models the ground and throws one set of shadows.

**1 and 1.5 rounds, and not 2 and 3.** While the lamp comes to a stand it swings, and can pass its brightest twice in a round. Twice 1.5 is 3, and more than three flashes a second are never allowed (gate 18). One day a second and one year a second are still seen as they are.

**40 degrees past noon.** The light comes from the side, so the ground shows its form. The view of New York at which the two halves of Omnia meet has the Sun as high.

**What it did.** Both columns are films on the software chip of our own block as it stands in `content/cosmos`, 320 x 200 pixels large and 60 pictures a second. A step is the mean change of a pixel from one picture to the next, of 255.

| Time runs over | Step before | Step now | Flashed more than 3 times a second before | Now |
|---|---|---|---|---|
| The Earth, 1 day a second | 0.67 | 0.67 | 0% of the picture | 0% |
| The Earth, 10 days a second | 4.19 | 0.05 | 5.9% | 0% |
| The Earth, 1 month a second | 10.34 | 0.16 | 5.5% | 0% |
| The Earth and the Moon, 1 year a second | 0.40 | 0.11 | 0.3% | 0.1% |
| The whole Solar System, 10,000 years a second | 0.66 | 0.00 | 0.4% | 0% |

## What it gives up

- At speed nobody sees how long a day is, or a night that lasts all winter. A pace of an hour a second shows the one, and a day a second the other.
- While a thing stands still, its place on its ring is not that of the date. The line of time tells the date, and a stop goes to a date at which both agree.
- An eclipse is shown only at a pace at which a person can follow the bodies.
- Over some places the light takes the longer way round to its last hour, because it never goes over longitude 180. That is up to three quarters of a round in 2 seconds.
- What grows and falls with the year, such as leaves and snow, is not told here. It takes the summary of its kind, by D-0004.

## What it changes

- `docs/design.md`: "When time runs too fast to show". `docs/limits.md`: three rows under "Fast time, and flashing". `docs/look.md`: "When time runs". `docs/vision.md`: "Time at every scale".
- In the code: `engine/brain/rounds.ts` says where on its round something is drawn, `engine/brain/racing.ts` holds the hour and the landing, and `engine/brain/stopping.ts` brings time to rest there. The even ring is in `engine/stages/system`.

## How it is tested

- `tests/brain/racing.test.ts`, on both tiny worlds. It is the same hour at any speed. No light rises and falls more than three times a second, at any pace, on or back. Nothing jumps as the pace grows, or where a ground comes in front. What has become a ring is the same at every date. A stop at the landing moves nothing.
- `tests/brain/stopping.test.ts`: a pause ends right on a landing, on both tiny worlds, and its speed never jumps on the way. The same holds where time runs into an end of the release, at any pace and by the flow.
- `tests/brain/racing.test.ts` also follows the last 2 seconds before each end picture by picture. No light jumps there, and the last picture is that of the date at rest.
- `tests/run/going.test.ts`: the end is found also where pictures come late, many of them at once.
- `tests/brain/landing.test.ts`: the hour is right as well over a planet like Mercury, whose lamp goes unevenly over the ground and even back for a while.
- `tests/draw/system.test.ts`: an even ring gives as much light in all as the trail.
- Gate 12 and gate 18.
