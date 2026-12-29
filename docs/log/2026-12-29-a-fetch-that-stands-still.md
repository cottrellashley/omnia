# Git gives up on a fetch that stands still

29 December 2026.

Two of the last 221 shares on GitHub took 947 and 993 seconds only to fetch the repository. The others took about ten. The connection stood still, and Git waits for that without an end of its own. A share is stopped after 20 minutes, so both ended as "cancelled" though no test had failed. Both were on `main`, so `main` had no full green run after the globe was made lighter.

In both workflows Git now gives up when fewer than 1,000 bytes a second have come for a minute. The step that fetches the repository then tries again by itself.

It was proved with a server on one machine that takes a request and never answers. With a wait of 5 seconds Git gave up after 5. Without one it still waited after 20, when it was stopped. A connection that stands still on GitHub itself cannot be made, so that is not proved.

[The handover page about `main` and the public page](../handoff/main-and-the-site.md) tells of it. It also tells how pull requests go in as a chain, and of one more fault that is known: from 21,700 BC on, for some thousand years, New York lies under ice as seen from 20 km up, and beside a lake as seen from 2 km.
