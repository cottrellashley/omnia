# Repairs of the journey

28 December 2026. Part of [change 0015](../changes/0015-the-near-ground.md).

Three faults of the [local journey](../decisions/0107-from-survey-to-material.md) are mended. When the browser takes the graphics chip away, for example after a breakdown, the picture went dark and the page said nothing. Now the page loads again by itself at the same view. It does the same when the browser brings back a journey that was left. When the network fails, a view at rest asks for its missing tiles as soon as the browser says that the network is back. And `npm run visit` takes its copy of the release off the disk when its terminal window is closed, as it did for Ctrl-C.
