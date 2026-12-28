# Of two pull requests that clash, the larger goes first

28 December 2026.

Large pull requests were overtaken by small ones, and had to be joined with `main` again and again. Now `npm run merge -- <number> --wait` merges a pull request when its turn has come. It says what stands in the way: a clash, a check that runs or has failed, or a larger pull request that would clash. It reads the types of the pull request and `main` together first, so that two sound halves that do not fit are found before they are in `main`. The order and the joining are tested. What GitHub answers is not. Decision note [D-0058](../decisions/0058-the-larger-one-goes-first.md).
