# A green pull request waits for no checks but its own

29 December 2026.

`npm run merge` held a green pull request back while the checks of a larger one still ran, which took an hour in a long line. Now a larger one only goes first while it is green itself, and for 10 minutes ([D-0058](../decisions/0058-the-larger-one-goes-first.md)).
