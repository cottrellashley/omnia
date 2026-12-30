# The numbers from the laptops

This folder holds the files of numbers that the rig writes on the two measure laptops. They are the only source of any claim of speed in this repository.

[Module scale](2026-12-30-modules.md) counts cooked pages and dependencies in synthetic worlds. It makes no claim of speed. **There are no laptop timing files yet.** The measuring page is ready, and neither measure laptop has run it.

## For the owner: how to run the measuring page

The page is at **https://omnia-zeta-six.vercel.app/rig/**. A run takes about eleven minutes, and nothing has to be installed. Do this on the M1 MacBook Air, and in the same way on the Windows laptop once you have named it.

1. Plug the laptop in. Unplug any other screen. Close every other program.
2. Open the link in Chrome, and close every other tab.
3. The page says what it sees of the laptop. Where it says in red that something is wrong, do what it says there and open the page again.
4. Write which laptop this is, such as "MacBook Air, M1, 8 GB", and press Start. The page fills the screen.
5. Leave the laptop alone until the page says "It has finished". For about the first minute the screen stays dark but for one line of words. After that you see plain shapes for about six minutes, and then two short films in the look of Omnia: a town, which is played twice, and the cloud of the Sun. After each film the page times the chip for about ten seconds more. The picture then stands still, or jumps from one place to another. That is meant to be so.
6. Press "Save the file". Give the file to the agent, in the chat.

Later, whenever it suits you, run it once more in the other browsers: Safari on the MacBook Air, Edge on the Windows laptop, and Firefox on both. That shows whether one of them behaves differently. Nothing waits for it.

If the page says that the numbers do not count, it gives the reason. Mend what it names, open the page again and press Start.

Nothing is sent anywhere by the page. The file stays on the laptop until you hand it over. It holds the name that you gave the laptop, the browser and its version, the graphics chip, the size of the screen, and the times that were read. The agent then puts it into this folder, which anybody can read.

## What goes here

| File | Holds |
|---|---|
| One file for each run of the rig that counts | The laptop, the browser, the chip and its limits, the date, the commit of the engine, and every number that the run read |
| A table of the hosting test | A cold range, a neighbouring range and a warm repeat on each candidate host |

A file is never edited by hand. A number is never copied from memory into another page: a page that states a measured number names the file it came from.

## For an agent

1. Put the file here unchanged, under the name that the page gave it. That is the day and the minute that the run began, by the clock of Greenwich, then the laptop and the browser.
2. Run `npm run numbers -- docs/measurements/<the file>`. It says which limits the run holds and which it misses, with the chip driven from a worker and from the page. It fails where one is missed from a worker. A test reads every file in this folder, and refuses one from a run that does not count.
3. Before you say what a number means, read "What it gives up" in [D-0019](../decisions/0019-the-rig.md). It lists what a run cannot tell.
4. If a limit is now measured, write a decision note that marks it as measured and names the file. If a limit is missed, say so in [../status.md](../status.md), and do not change the limit on your own.

Two words after the address of the page help when you build on it. `?size=tiny` makes everything small and short, and measures nothing. `?only=gas,journey` runs those steps alone. The steps are `filling`, `copies`, `gas`, `heights`, `sending`, `shaders`, `pixel`, `unpacking`, `ground`, `held`, `first`, `journey`, `town`, `town-enlarged`, `cloud` and `lost`.
