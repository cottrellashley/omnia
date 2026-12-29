# D-0215: A few pixels give way before the pictures above 60 a second

- Date: 28 December 2026
- Status: accepted. Two steps are a proposal, and no laptop has measured them
- Decided by: the agent that watches where Omnia is slow. The owner asked that each acts as it sees fit, and that all of it is smooth
- Raised by: a whole ride on the owner's MacBook Pro, on a screen of 120. Of the way in through New York 4 pictures in 100 came at 120 a second, and of the way back out 8 in 100. The chip had room for most of them

## Decision

**While something moves, up to two steps of pixels give way before the pictures above 60 a second do.** A step is a fifth of the pixels. So a picture that moves has at least 64 in 100 of them, which is 80 in 100 along each side.

**If two steps are not enough, 60 pictures a second come with all their pixels.** They have twice the time.

**With room to spare the pixels come back** after 2 s, as at 60 a second. A view that has stood for 0.3 s has all of them, as before.

**Above 60 a second a picture may take the chip as long as it stands,** which is 8.33 ms at 120. It was 6.75 ms, half of what a picture may take at 60. A chip with room to spare slows itself down to save power, until a picture takes it nearly so long. So a shorter limit cannot tell a chip that rests from one that is too slow.

**The try for 120 goes by the same.** It begins with as many pixels as the chip has room for, and with 64 in 100 of them at the fewest. The first try comes 0.5 s after something began to move.

**Pictures that come late cost pixels first, where the chip is nearly full.** That is so where the middle one takes 0.85 of the limit or more. Where the chip has room, late pictures have another reason, and 60 a second come at once.

**Where two pictures still wait on the chip, the next one is left out.** Each picture is seen later by all that lies before it, and such a pile does not go by itself: the screen takes one picture at each refresh, and one more is handed over just as often. One that is left out is a step of 17 ms, once. After it at least eight come, whatever waits, because a browser may be late to say that a picture is done. Where four or more wait, only two come after it. Where more than two are left out within half a second and the middle picture has hardly any room, the chip does not keep up, and a step of pixels goes.

**Where the first one that waits was handed over more than 250 ms ago, none comes until it is done.** A chip that is far too slow got two of three pictures, whatever waited. So while a view became whole, each was seen later than the one before, and there was no end to it. A software chip had 235 of them in line after four seconds. One still comes every 2 s, for a browser that never says that a picture is done. This was added on 29 December. No slow laptop has shown it yet, so both numbers are proposals.

**Where a picture stands for two refreshes, one that waits is enough.** That is so at 60 pictures a second on a screen of 120. The picture that is due then comes one refresh later, which is 8 ms. On a screen of 60 one that waits is simply on its way.

**At 60 a second a slow picture says little.** A chip that saves power runs there at as little as half of its speed. So at 60 the middle picture alone says whether to try 120, or how many pixels come back. One in four may take up to twice as long as the limit.

**A slow picture now and then is the work of something else, where the middle one has room.** Another program that draws takes the chip a few times a second. Fewer pixels do not help against that. So where the middle picture takes 0.8 of the limit or less, only more than six slow ones out of the last 16 make anything give way, or more than four late ones. At 120 a second a picture that comes a refresh late stands no longer than each one does at 60. Out of the last 40 more than four are enough where the middle one takes more than that, or where they take twice the limit.

**Four slow pictures in a row decide at once.** Another program makes two or three of them slow each time, and never four. The middle one of five decided before, and three slow ones of five were enough for that.

**The pictures at rest say nothing of the pace, and neither does the first one of a move.** The chip has slowed down by then, and takes two to three times as long for them.

**A try that failed says nothing once the way is easier.** The engine keeps in mind what the middle one of the first 40 pictures took after the 120 went. Once the middle one of the last 40 takes 0.85 times that or less, it tries anew after 0.5 s, and no longer after 2, 4 or 8. The slow ones among them do not count, for beside another program there are some all along. The same holds where 120 were right for a long time and then became too hard, as on the way out of a wall.

**A try at 120 that failed holds no pixels back.** More pixels and more pictures each have a wait of their own. A chip that has no room for 120 a second may have plenty for all pixels at 60.

**At 60 with one or two steps fewer pixels it goes straight on to 120,** where the chip has room for them. It does not wait first until all pixels are back.

**A view at rest gets 60 pictures a second where 120 are held with fewer pixels.** It has all of its pixels at once, and the chip has no time for those at 120. It also gets 60 once two of its pictures wait on the chip, until something moves again. That is so right after a jump, while new land comes in softly and the chip has just rested. Nobody sees whether a view at rest comes at 60 or at 120, but whoever moves it then sees the first pictures late by the whole pile.

## Why

[D-0092](0092-as-sharp-and-as-smooth-as-the-screen.md) let the smoothness go first, because a picture that is suddenly less sharp is seen at once. It was written for space, where the chip has room to spare. On the way in to a town that rule did harm:

- The ground of New York takes 8 to 9 ms of the chip between 11 and 5 km, and 4 to 6 below that. At 6.75 ms the 120 end. The way from 12 km to a wall takes 4 s at the pace of the wheel, and the wait for the next try takes 2, 4 or 8 of them.
- At first the limit stayed at 6.75 ms. The way in to 1 m had 120 for 90 in 100 pictures then, and the way back out for 86. Nearly every fall that was left came where nothing in the picture had become dearer. The chip took 4.8, 5.4, 6.5, 7.1 and 7.7 ms for pictures that were nearly alike, and then 5.4 again. An Apple chip does so when it has little to do.
- With 8.33 ms and none of the rules for pictures at rest and for a pile, a whole ride had 120 pictures a second for 96 to 100% of each leg, with all pixels and no gap over 17.8 ms. But near 5 km, where a picture takes the chip just as long as it stands, up to five pictures piled up. The last of them was done 44 ms after it was handed over, and it was 13 before.
- In 11 falls from 120 to 60, four to six of the last forty pictures were over the limit, and most of them by less than 1 ms. A few pixels are enough for that.
- The rule was ridden once without the two last parts of this note. Of the way out through space 87 pictures in 100 came at 120 a second, and it was 30 before. Of the way back it was 95 and 52, and of the way in to 1 m 65 and 4. But of the way back out of New York it was 21 and 8. Three tries had failed close to the ground, and the wait after them lasted until space, though a picture took only 2.6 to 6.4 ms from 20 km on. Right after a jump the chip drew all pixels 120 times a second. Each took 7.9 to 9.4 ms, so they piled up for 0.65 s.
- At first a pile cost a step of pixels, once three pictures in a row had found it. On the way in to a town that did not end it. In a trace three pictures were behind each other for 0.36 s, and two steps of pixels went for nothing. The chip needed 5.7 ms for each, and still each was done just 8.1 ms after the one before. Only when the 120 fell to 60 was the pile gone, at once.
- Going from 120 to 60 and back is seen as well, because all that moves begins to stutter. And what moves by a fifth of its size in each tenth of a second hides a step of pixels.

- In one of two rides the way back out of a wall stayed at 60 all the way to 22,000 km, and with 11 to 28 in 100 of the pixels of the whole window. In the other it had its 120 at once. In the first the chip took 3.4 ms for most pictures of a street, and 7.2 for each fourth, and those few forbade the try for 120. Over the town it took 13 ms with a quarter of the pixels, where it took 6.5 for all of them at 120 a second. One picture always waited there, so each was seen after 25 to 35 ms.

- One later ride had 60 pictures a second nearly all the way, and 26 in 100 of the pixels at the fewest. Meanwhile the window of another program took the chip some twelve times a second, for 4 to 10 ms each time. At 120 a second that is one slow picture in ten, and the rule allowed for just that many. At 60 it is one in five, and so each try for 120 was over at once, and the wait for the next one doubled. In a model of that way 60 pictures a second come for 4 of its 35 s now, and it was 28.

- In the next two rides that program took 250 to 370 ms of each second. The way in through space had 119 pictures a second then, and the ride before 71. But in one of the two the whole way back from the atoms to 22,000 km stayed at 60, and above the street with a third of the pixels, though the chip needed 3 to 5 ms for its pictures. Three tries at 120 had each ended after 0.2 to 0.5 s, because three slow pictures of five were enough for that. The wait after them was 8 s, and the pixels that the wall had taken waited just as long. In a finer model of such rides, 60 a second now come for 0.5 to 2 s of the way out, and it was 2.5 to 7.4.

## What it gives up

- Beside another program that draws, up to three pictures in eight come late at 120 a second. At 60 fewer would be late, but each stands twice as long.
- On a fast screen a picture that moves may be a little less sharp than it could be at 60. When it comes to rest, it gets sharper a third of a second later.
- Each new size makes the pictures inside the chip anew. The rule for the wait keeps that rare: a step up that is taken back within 5 s doubles the wait.
- A chip that really needs 8 ms for a picture has nothing to spare at 120. When a harder picture comes, it is late once or twice before pixels give way. That is a gap of 17 ms, as between any two pictures at 60.
- On a chip where most of the work does not go by the pixels, the tries for 120 fail. There are five or so in two minutes, and each lasts for a few pictures.

## What it changes

`docs/limits.md`: "What gives way, and in what order", and the row of the fast screen, with `limits/limits.json`. `docs/design.md`: "One engine worker". [D-0092](0092-as-sharp-and-as-smooth-as-the-screen.md), for the order. In the code: `engine/run/ease.ts` and `engine/run/loop.ts`.

## How it is tested

`tests/run/ease.test.ts` plays made-up chips. Those that need 6 to 10.5 ms for a whole picture hold 120 a second with no fewer than 64 in 100 of the pixels, and go nowhere else in a minute. One that needs 13.5 ms draws all its pixels at 60. One that slows down to save power, and then takes up to 8 ms for each picture, keeps its 120 and all its pixels. So does one that takes just the times that the owner's Mac took in a ride. Where the middle picture just fits and many do not, no more than 2 in 100 pictures are done later than 20 ms after they were handed over. One slow picture on a quick chip leaves no pile behind it, and costs no pixels. A browser that is late to say that a picture is done loses one in nine at the most. The way back out that stayed at 60 is played with the times that the chip gave in that ride. It has 120 a second for more than 3.5 of its 5.5 s, and never fewer than 60 in 100 of the pixels. Four stretches of sixteen pictures beside another program, with the times that the chip gave in the later rides, cost neither pictures nor pixels. After three failed tries and a wall that takes the pixels, 60 in 100 of them are back within 1 s above the street, and the 120 within 2. Beside another program that takes the chip twelve times a second for up to 11 ms, 95 in 100 pictures come at 120 a second, with 60 in 100 of the pixels at the fewest. A hard stretch of 0.4 s on the way in costs some pixels for two seconds, and no picture. Hard and easy stretches in quick turns change nothing but the size, and that at most 12 times in a minute. After three tries that failed, a way that gets easier has its 120 within 1.2 s. It belongs to gate 16, on the two measure laptops. A street, then a wall that costs twice as much, and the street again: the 120 are back within 1.3 s of the wall.
