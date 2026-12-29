# D-0091: How moving feels: the glide, a click, a flight, and the steps of time

- Date: 28 December 2026
- Status: accepted. The owner's words decide the feel (R37, R39) and that time goes on during a flight (R43), so questions 5, 27, 29 and part of 9 are closed. The numbers are proposals
- Decided by: the owner, for the feel. The agent that studied Cosmoscope and OpenSpace, for how it is reached
- Built: all of it but the straight way, which comes next
- Raised by: "they should feel NO difference at planets scales or hight then this", said of [Cosmoscope](https://www.cosmoscope.space), and of open source tools: "you CAN take the code and behaviour TOO"

The feel comes from Cosmoscope, whose numbers were read off the page on the owner's Mac. The code comes from OpenSpace ([D-0093](0093-what-is-taken-from-openspace.md)).

## Decision

### Zoom and drag

**Everything glides.** What a hand asks for is added to what is still to go. Each picture then goes a part of that: after 0.2 s 63% of it is done, and after 1 s more than 99%. It ends exactly where the hand asked, however many pictures there are a second. So does a drag that is let go in the middle of a move, but for some pixels, because a hand on a ball that goes there by another way ends beside it.

A glide goes on through whatever else a person does. Where another thing is chosen meanwhile, the picture still becomes as many times wider or narrower as was still to go. At an end of the ruler nothing of it is left.

**The wheel changes the width by 4.9% for every 100 pixels** that the browser reports, and a pinch by as much as the fingers go apart. From the whole globe on it goes to where the pointer is ([D-0217](0217-the-wheel-goes-where-the-pointer-is.md)).

**A drag turns the picture by one whole turn while the hand goes one width.** Close to the ground the ground still goes exactly with the hand ([D-0047](0047-a-drag-and-the-place-under-the-eye.md)).

### A click

**A click picks a thing, and changes nothing else.** The thing gets a ring and its name. The view stays about what it was about, also while time runs. The view holds the picked thing in a field of its own, so a link has it too.

**The first step in goes to the picked thing.** It then becomes the chosen one by the rule of [D-0041](0041-the-middle-of-the-picture.md), and comes to the middle as the picture narrows. That is so where it lies no more than 16 times as far from the eye as the middle of the picture. Something further off waits for "Fly here", and the zoom goes on as it was going.

Only a zoom that glides does this, because that is what a hand asks for. A zoom at once, as a test or an agent may ask for one, changes the width and nothing else.

**Where nothing is picked, a zoom into a system ends at the ball in its middle.** It goes over to that right where the ground of the ball comes in front, at 45 of its radii. So whoever zooms into the Solar System comes to the Sun, however many steps the hand takes.

A step out, a drag and the date leave the pick as it is. A click on nothing takes it away. A list, a search and an agent may choose a thing at once, by the action `choose`.

### A flight

**"Fly here" takes the eye to a thing, and a click on the ruler takes it to a width.** Neither is a new way to move. A flight is a zoom and a turn that the engine does for the person, as on a journey, and every picture on the way is an ordinary view.

- **It goes out and in again.** The view widens until the thing that it leaves and the thing that it flies to are both no more than marks in the picture of what lies round them. There it goes over from the one to the other, which nobody can see. That is at 8 times the distance to what lies round them ([D-0223](0223-the-middle-glides-over.md)). Then it narrows to the second. It goes a quarter wider than it has to, so that nothing is left at its end of where it went over.
- **So any two things are as good as any others.** It does not matter how far apart they lie, and no digits are lost. Neither does it matter how fast they go. At a month a second a moon can go round its planet a hundred times before the eye arrives, and nothing in the picture whirls.
- **Over one ground it stays over that ground.** Between two places it goes out only until both are well in the picture, which is then twice as wide as they lie apart. To the body whose ground is in front it only goes out.
- **It leaves and arrives by equal shares.** The width goes through as many doublings in each second, and turns round at the top without a jerk. The whole of it sets off and lands gently.
- **The eye comes round where no ground is in front.** From a ground it goes straight up first, and to a ground it comes straight down.
- **It arrives 5.2 radii from the middle,** where the thing fills 47% of the height. It comes over the lit side, 30 degrees beside the line to the brightest lamp and 12 degrees over it, on the side from which it set off. That is modelled on `computeGoodStepDirection` in OpenSpace. A lamp and a system have no lit side. They are seen from where the eye set off, but from no less than 30 degrees over their level. Where rings go round a ball, it comes 20 degrees over the side of them that the lamp shines on, whichever way the poles point ([D-0097](0097-when-a-ring-makes-room.md)). What is no ball fills 80% of the picture. Over a place on the ground it arrives straight above.
- **It takes 2.6 s, and 1 s more for each 32 doublings of the way, up to 4.5 s.** So does one to a width, which goes there by the straightest way: it only zooms.
- **Time goes on** (R43). The date runs at the pace that was set, as if nobody were flying. The way is worked out anew for each picture, from where both things are at its date, so the eye arrives where the thing then is. Where the date ends one of the two, what stands in for it takes its place, as in any view ([D-0040](0040-what-is-in-front-and-what-stands-in.md)).
- **It says at once where it will end,** so the pages of that view are sent for while the eye is on its way. Every other page that is asked for is one of that view, and the rest are for the pictures on the way. Where time runs so fast that a ground turns round within a picture or two, the end may lie over another side of that ground.
- **A pick and a new pace leave it going.** With another pace it ends at another date.
- **Any other input ends it,** and the person goes on from the very picture that they see. The view is from then on about the thing that the eye was flying to.
- **It waits as a whole for a page that it needs,** and time goes on meanwhile.

**The straight way comes next.** In Cosmoscope the eye first turns to the thing, and then flies forward to it. A flight will do that where both things lie in space and the line from the one to the other turns by less than a quarter of a turn while it lasts. The distance to the first then only grows, and the one to the second only shrinks, by equal shares and never through either of them. The speed is thus always as large as the nearer of the two is far, which is the rule of OpenSpace (`speedAlongPath`). All other flights go on as above.

### The flow of time

**The pace has named steps:** 1 second, minute, hour, day, week, month and year in each second of watching, then 10, 100 and 1,000 years and so on up to 100 million. Each runs backward as well. Slower, faster, pause and now are one press each. A release whose first instants are told in less than a second gets steps below real time.

**A new pace comes in over 1 s, and a pause over half a second.** The date runs along a curve on which its speed never jumps (`interpolate` in OpenSpace's `timemanager.cpp`). At speed a pause takes from 0.3 up to some 2 s, because it ends on a date at which the picture looks as it did at speed ([D-0190](0190-one-hour-and-one-day-at-speed.md)). Where time comes to the present or to the first instant, it slows down over 2 s and stops right there. The page shows the pace that was asked for, from the first instant.

**Each thing can carry its own flow of time** (R41): a short list of dates with a pace at each. Between two of them the pace changes by equal shares. Somebody who starts time at the Bang then sees the first instants slowly, and the ages after them faster and faster. It holds until a person sets a pace. From then on theirs counts, and nothing changes it.

## Why

**What a click did before was no Cosmoscope.** A clicked planet would have stood still in the picture while time ran, and all the others would have swung round it. And in perspective the ruler would have jumped at each click, to the width at the thing that was clicked.

**Why the first step in takes the pick.** R13 asks that a person zooms into what they clicked. In Cosmoscope that takes a second press. Both lead to the same place here.

**Why the way out and in came first.** It serves any two things at any pace, also where a straight way would whirl with them. On the straight way the eye flies forward from the start, as in Cosmoscope, and that is the better one wherever it can be had.

**Why what goes on by itself is a plain function.** A glide, a run of time and a flight each say where a picture stands after so many pictures' time, from where the last one stood. None has a clock. So a session that was written down gives the same views when it is played again, to the last bit.

**Why time goes on.** OpenSpace stops its clock for a flight, "to avoid problem with objects moving" (`src/navigation/pathnavigator.cpp`, line 404). The owner has ruled that out, and rightly: one date holds for everything, a person has set the pace, and nothing here changes a pace for them. OpenSpace works its way out once, before it sets off. Here where a thing is at a date is a plain sum over what the block holds, so the way can be worked out for each picture.

## What it gives up

- With time running, the same flight is never the same way twice, because the things have moved.
- A flight shows nothing of what lies between. An author who wants that writes a journey ([D-0050](0050-what-a-journey-shows-between-two-stops.md)).
- Another body may stand on the way. OpenSpace flies round it. Here it goes clear ([D-0090](0090-space-is-seen-in-perspective.md)).
- With the glide a picture lags the hand by up to a fifth of a second. The first picture after an input already moves.
- For 1 s after a change the pace in force is not the one that the page names. The picture is drawn at the pace in force.
- An eye that goes out and in flies backward for the first half of its way.

## What it changes

`docs/requirements.md`: R37 to R41, and R43. `docs/design.md`: "How a person moves" and "The line of time". `docs/limits.md`: rows under "Pictures". `docs/open-questions.md`. `docs/contract-gaps.md`: the flow of time of a thing. `docs/glossary.md`. The pages of changes 9 and 11, and [change 14](../changes/0014-depth-and-flights.md), which builds what is not built yet. In the code: `contract/view.ts` gains `picked`.

## How it is tested

- The glide, in `tests/brain/glide.test.ts` and `tests/run/going.test.ts`: its end is the same at 24, 60 and 144 pictures and with pictures that come late, and it never goes past.
- A pick, in `tests/brain/step-in.test.ts`: it changes nothing in the picture, and the first step in goes to it.
- A flight, in `tests/brain/flight.test.ts`, over any two things of both tiny worlds, with time at rest, at the named paces, and backward: it starts at the picture that stood and ends at the view that it named, nothing jumps between two pictures, and every view on the way can be opened as a link. The date runs as it would without the flight.
- The pace, in `tests/brain/clock.test.ts`: the date runs on without a jump over every pair of steps, and comes out the same at any number of pictures.
- The names in a picture, in `tests/brain/called.test.ts`: each stands where the oracle draws its thing, and none belongs to what a ball hides.
- All of it as the engine runs, in `tests/run`: a session with glides, flights, picks and paces is played again from its notices, and each picture has the same view to the last bit.
- It belongs to gates 1, 2 and 10.
