# The checks on GitHub run side by side

28 December 2026.

The one command took five to six and a half minutes on GitHub, and ran twice for each push to a pull request. It now runs there in five shares, each on a machine of its own, once for each pull request and once for each commit on `main`. A new push to a pull request stops the checks of the one before it. On your own machine `npm run verify` still does all of it, and `npm run verify brain` does one share. Nothing is checked less: a test holds the shares against the list of checks and against every file of tests. The check at the public link now opens the plain page on both tiny worlds. Decision note [D-0014](../decisions/0014-the-one-command.md) says how the command is built.
