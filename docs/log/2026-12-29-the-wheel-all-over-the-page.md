**The wheel zooms all over the page** ([D-0091](../decisions/0091-how-moving-feels.md)).

The wheel did nothing while the pointer was over the title, the buttons of time, the line of time or the ruler. In a small window these cover much of the picture. It now zooms there as it does everywhere else. Only a list that goes on beyond what is seen of it scrolls instead, such as what the search has found. Proved in the pinned Chrome, in `tests/omnia/omnia.chip.test.ts`.
