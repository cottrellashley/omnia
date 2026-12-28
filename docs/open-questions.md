# Questions for the owner

Seven things are needed from the owner and cannot be assumed. Thirty-one more choices have an answer that the design has taken as assumed. Any of them can be changed by a word from the owner.

**The build goes on with the assumed answers, and does not wait** ([D-0052](decisions/0052-the-build-waits-for-nobody.md)). The column "Built in by" names the change or the part that first builds on an answer. Until then another answer changes a few pages. After that, what stands under "If the owner answers differently" is built again. The agent who is the first to build on an answer says so in the pull request, in plain words.

Last updated: 28 December 2026.

## Needed from the owner

| No. | Needed | Why | Blocks |
|---|---|---|---|
| N1 | **The exact Windows laptop that is the measure.** Its maker and model, processor, graphics, how its memory is fitted, and how many times a second its screen refreshes. It must have an Intel or AMD processor and no separate graphics chip | Every limit is set and tested on the two measure laptops, at 60 pictures a second. Chrome on Windows with an ARM chip still keeps WebGPU behind a flag | The exit of milestone 0 |
| N2 | **Somebody to run the rig on both laptops.** Open https://omnia-zeta-six.vercel.app/rig/ on each, press Start, wait about seven minutes, and send back the file it makes. [measurements/README.md](measurements/README.md) gives the steps | An agent has no graphics chip, so no agent can measure speed | The exit of milestone 0, and of every part after it |
| N3 | **The owner's eye on the look.** Three stills on paper, then two short films on a measure laptop: a town, and the cloud of the Sun | Beauty is the owner's to judge, and the limits are written from the films | The exit of milestone 0 |
| N4 | **The licences.** One for the code and one for the content. Whether data that must be shared alike is welcome. Whether Omnia will ever charge or carry advertising | Until a licence file is added, nobody else may lawfully reuse the code. Some sources forbid commercial use | The first outside data in milestone 2, and inviting strangers in milestone 6 |
| N5 | **Where large files live, and what that may cost each month.** Name two or three candidate hosts | The block outgrows a repository. A test reads from each candidate before one is chosen | Milestone 2 |
| N6 | **Who agrees to changes of the contract** once version 1 is frozen | One person holds the shared words | The exit of milestone 1 |
| N7 | **Whether your own papers go into this repository:** the Astra report, the second design, and the notes of the earlier repository | You asked that the research is kept in full (R30). Anybody can read this repository, so the papers were left out. What was taken from them is copied in, and [sources.md](sources.md) names them | Nothing |

Until N1 to N3 are done, an agent can still build and test everything that needs no laptop. It cannot claim the exit of a milestone, and every limit stays a proposal.

## Answers taken as assumed

Questions 1 to 8 shape the blocking fixes of the review, and each was shown to the owner with this answer on 27 December 2026. Questions 9 to 20 came from the reviews as well. Questions 21 to 24 are recommendations of the first design that the owner has not yet confirmed. Question 25 came from change 0002, question 26 from change 0003, questions 27 to 29 and 31 from a search for faults, and question 30 from the first run of the rig on a real chip.

| No. | Question | Answer taken | Where it lands | If the owner answers differently | Built in by |
|---|---|---|---|---|---|
| 1 | Where nothing is known of a place, may Omnia show typical ground and typical things, marked as typical? | Yes | Design, "The middle of the zoom". D-0009 | Such views show a plain "nothing is known at this scale". D-0009 is withdrawn, and promise 3 is reworded | Part 1b |
| 2 | Is a designed look for "time too fast" enough, in place of a true average? | Yes | Design, "When time runs too fast to show". D-0004 | True averages are prepared for the fixed view near the ground, with a stated error where the view can turn. The cook grows | Part 1c. Tried in a film of change 6 |
| 3 | May space be drawn with a flat, parallel view, at least at first? | Yes, for the first thread. Judged on the still of the sky | Design, "The view". D-0002 | Deep space and System get a lens with depth. Width is then exact only at the pin, and each crossing must match two scales | Change 9 |
| 4 | Through deep time, does a place follow its rock, or its latitude and longitude? | Its rock, with the other on offer | Design, "The view" | The default of what the pin follows is the other one | Change 9 |
| 5 | On a click on a far thing, does the picture centre on it at once? | No. The picture keeps what lies round the thing until the person zooms in | Design, "How a person moves" | The click action also moves the middle of the picture | Change 9 |
| 6 | Must an old link show the same picture for ever, or the same view drawn by today's engine? | The same view, drawn by today's engine, with a note where something was corrected or withdrawn | Design, "The engine knows kinds, and never things". Promise 21 | Every build of the engine and every release is kept and served for ever | Change 11. The note of what was corrected: milestone 2 |
| 7 | If the weaker laptop cannot keep up, what gives way first? | Sharpness, and then a named mode at 30 pictures a second. In that mode the picture answers the hand up to a sixtieth of a second later | `docs/limits.md` | The order in `docs/limits.md` changes | Change 13 |
| 8 | Is 1280 x 720, enlarged, acceptable if ink and names are drawn at the screen's own size? | Yes | Design, "The look". D-0008 | The inner size rises, and the limit for one picture is set again from the moving town | Change 6 |
| 9 | May the pace of time follow what there is to see, until a person sets one? | The site may offer a pace. It never sets one. A pace that a person set stays | Design, "How a person moves" | The first pace of a view follows the subject | Milestone 2 |
| 10 | When the date stands still, do water and people move? | A gentle loop, marked as one, on the beat of the window | Design, "The view" | Everything is frozen at a still date | Part 1b |
| 11 | When two bodies merge, what becomes of the chosen one? | It stays chosen, so running the date back finds it again. After its end the view shows what the recipe says it became. The picture goes over to that at once, however far off it lies. With no such answer, the view stays at its place and shows what lies round it | Design, "Crossings". D-0040 | What it became is chosen from then on, and running the date back stays with that | Change 9 |
| 12 | One heading everywhere, and which? | One heading for each region, written in its recipe, with a stated rule near the poles | Design, "One surface, from orbit to a street" | North is up everywhere, with a rule near the poles | Part 1b |
| 13 | May contributors bring shader code? | No. They bring numbers and patterns for looks that the builders wrote, until looks are opened through review | Plan, "The author's side" | Looks are open to strangers, in a sealed form, with caps | Milestone 6 |
| 14 | One account of the past for each release, or rival accounts side by side? | One at first. Every record carries the name of its account, so that more can be held later | Design, "Things, happenings and templates" | A view also names its account, from milestone 2 | Every record names its account already. A choice between accounts: milestone 2 |
| 15 | May the old Earth-Moon collision and the old look bench be reused? | Yes, as content and as a target for the look. None of the old code is used | Plan, milestones 1 and 3 | The collision is made again from its sources | Part 1c |
| 16 | Which town and which material come first? | A town whose buildings have records with years, and a stone | Plan, milestones 1 and 4 | The plan names the owner's choice | The stone: part 1b. The town: milestone 4 |
| 17 | Is a town dark at night? | It is lit by a stated convention: a dimmer, cooler light, and lamps where a recipe gives them | Design, "One surface, from orbit to a street" | Night is dark, with the Moon and lamps only | Change 12 |
| 18 | The young galaxy stands in for the first star that becomes our black hole. Is that right? | Yes. Such a star can be shown as a marked example | Design, "The picture, with six refinements" | A first star is made a thing that can be chosen, marked as an example | Milestone 3 |
| 19 | Are the reading pages and the world of the mind wholly on top? | Yes. They reach the engine through notices and actions | Design, "What sits on top" | The engine gains a part for them, by a decision note | Milestone 2 |
| 20 | May the rig send its numbers home from a visitor's machine? | No. Only the owner's laptops write files of numbers | Plan, "How the work is done" | The rig gains a way to send numbers, with the visitor's consent | Built in already, by change 5 |
| 21 | What is the view near the ground? | Parallel, at 45°. Judged on the moving town | Design, "One surface, from orbit to a street" | The tilt is data in a recipe already. Another fixed angle changes what the cook prepares for every prop | Change 6 |
| 22 | Where is the top of the ruler? | Fixed at the width of today's observable universe, at every date | Design, "Into matter, and why the zoom never ends" | The top follows the size of our part of the universe at the date | Change 9 |
| 23 | How is speed drawn in the inked look? | A soft smear with strokes along the motion, and a mark for a passed happening. Judged on the cloud of the Sun | Design, "When time runs too fast to show" | The rules of the ink in `docs/look.md` change | Change 6 |
| 24 | Where does the Spotlight sit? | One panel at the side, with one cue at a time. It is on top, so the engine does not care | Design, "On top: the Spotlight and lenses" | Only the site changes | Milestone 2 |
| 25 | How does the site word a date for a visitor? | As people say it: 9 March 120, 44 BC, 300 million years ago. The exact form, such as 0120-03-09 14:30, is for recipes and for typing a date | D-0015 | Only the site changes | Milestone 2 |
| 26 | When somebody zooms in on a planet that leans, does the picture turn until the planet's north is at the top? | Yes, gently on the way in, so that north is at the top before the map can be read. A click alone turns nothing | Design, "The view", the sixth rule of the frames. D-0017 | The planet keeps its lean in the picture, and north is at the top only on the ground | Change 9 |
| 27 | After a click on something that moves, what keeps its place in the picture while time runs? | The thing that was clicked. What was chosen before it moves away | Design, "How a person moves". D-0041 | What was chosen before keeps its place until the person zooms | Change 9 |
| 28 | What does somebody see who opens a link that asks for what is not there: a date after the present, a width off the ruler, or a thing that Omnia does not have? | The first view, with a line that says in plain words what was wrong with the link | Design, "The view". D-0043 | The nearest view that can be shown opens instead, with the same line | Change 11 |
| 29 | How far does a drag turn the picture? | Close to the ground, as far as the hand goes, so the ground stays under the finger. Round a whole globe and among the stars, half a turn while the hand goes one width of the picture | Design, "How a person moves". D-0047 | Another number stands in `docs/limits.md` | Change 9 |
| 30 | On a screen that can show 120 pictures a second, does Omnia draw 60 or 120? | 60 | `docs/limits.md`. D-0064 | It draws 120 while something moves and the laptop has room, and goes back to 60 before anything else gives way. That takes up to twice the work | Built in already, by D-0064 |
| 31 | Where something is, and nobody has made the picture of it yet, may Omnia say "not made yet"? | Yes, in those words. "Nothing here" is only for a place where nothing is. The cook counts each one as a debt | Design, "Into matter, and why the zoom never ends". D-0052 | The cook stops until every material has all its samples, which milestone 5 makes. Until then no world but the tiny ones can be shown | Change 8 |

## How an answer is recorded

When the owner answers, the agent in the session writes a decision note, moves the row out of this page, and updates the section named in the row in the same change.
