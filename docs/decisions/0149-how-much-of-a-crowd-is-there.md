# D-0149: How much of a crowd is there, by date

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds a field to the crowds of [D-0135](0135-what-is-there-by-the-many.md), and uses a byte that [D-0136](0136-whoever-goes-along-a-line.md) left free
- Decided by: the agent that builds change 0019
- Raised by: the work on the past of a place. In New York the first cars came around 1900, and fifty years later the streets were full. A crowd could only be there as a whole or not at all, so all its cars came in one night

## Decision

**A crowd may say how much of it is there on some dates.** So may a group of it, which then does not go by its crowd. The share goes evenly from each date to the next. It is the word that swarms and clouds have already.

```yaml
crowds:
  - name: cars
    look: car
    there:
      - { date: 1900, share: 0 }
      - { date: 1925, share: 0.3 }
      - { date: 1955, share: 1 }
    groups:
      - { along: [[0, 0], [240, 12]], aside: [2, -2], apart: 14, speed: 9 }
```

The recipe tells of all who are ever there, and `there` says how many of them are. So the lines, the places of the trees and how far apart the cars go are those of the fullest date.

**It comes in quarters.** A stay never changes, so more and more of a crowd is told in several stays, one after another. Each grove and each line gets a first, a second, a third and a fourth quarter, and each of these comes on the date on which the share has gone past it. By a number that it has by chance, every line and every grove has other dates for its quarters. So no street fills in one night, and over a whole town the share is the one that the recipe gives, on every date.

**Whoever is there stays in its place while others come.**

- Which quarter a tree belongs to follows from its place. The trees of a quarter are a grove of their own.
- In a file, one of every four belongs to each quarter. The second of the five bytes that a stay leaves to whoever draws it says which of the four are not there, as four bits. The chip passes over those. The quarters come in the order of the first, the third, the second and the fourth of the four, so two of four lie evenly. In each file another one is the first of the four.
- When a share goes down, those who came last go first.

**A quarter comes at midnight** where the way from one share to the next takes longer than 1,000 days. A page then has one more date and no odd hour with it. On a shorter way it comes on the nanosecond, so a square can fill within an hour.

## Why

**The cook does it, and not the chip.** The chip could work out a share from two dates. But then all of a crowd would lie on every page of its place, on every date. As stays, what is there in 1920 is loaded in 1920, by the rules that hold for houses ([D-0131](0131-who-is-drawn-and-when.md)).

**Quarters, and not single cars.** Each step more is one more stay for each stretch of each line. Four of them cannot be told from an even rise, once a picture holds a few lines.

**One byte for a file, and not four files.** With files of their own, the quarters would lie on a line each by itself, and chance could put one car into another.

These were left alone:

- **Another share by night than by day.** It belongs to the hour and not to the date. It would need a stay for each evening.
- **A share by place**, such as fewer cars at the edge of a town. A recipe gives the groups there shares of their own.

## What it gives up

- A single line has 0, 1, 2, 3 or 4 quarters of its crowd, and nothing between.
- A stretch of a line that fills once has up to four stays in place of one, and as many more for each time that it empties and fills again.
- The dates of the quarters are drawn. Nobody knows on which day the second car came to a street, and nothing on a page says so.

## What it changes

`contract/ground-crowds.ts` has `there`, and `contract/fit/counts.ts` refuses a share on a date on which nobody could see it. `cook/ground/quarters.ts` is new and says when each quarter comes. `cook/ground/crowds.ts` makes the stays. `engine/stages/ground/who.wgsl` reads the byte. "Close-by ground" in [design.md](../design.md) and the word "crowd" in [the glossary](../glossary.md) say it too. A crowd without `there` has the same bytes as before, so no page has another name.

## How it is tested

- `tests/cook/quarters.test.ts` holds 3,000 lists of shares against an oracle, 20 dates each. As many quarters are there as the share has gone past, and over 4,096 lines the share is that of the recipe to within half a hundredth.
- `tests/cook/crowds-by-date.test.ts` cooks a park of 2,400 trees and 160 streets, and reads them back from the pages in twelve different years. The trees and the cars are as many as the share says. No tree moves or goes while the park grows. Every stretch of a line leaves out the same of every four.
- `tests/draw/who.chip.test.ts` asks the chip who is there with some of every four left out, against the oracle. Whoever is there stays in its place while the others come between.
- `tests/contract/bad/grounds.yaml` has an example for each refusal.
