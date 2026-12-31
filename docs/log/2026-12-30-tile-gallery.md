# Give the Tile readable type and room to browse

The owner asked for more comfortable proportions and a consistent finish inside the Tile. [R98](../requirements.md) and [the explorer notes](../handoff/explorer.md) describe the scope.

Home uses system type, aligned controls and level, equally spaced images. The current subject opens a page. Its width and date open separate instruments. A preview replaces the readout with one proposed destination and its scale or date. The white outline stays with the current scale. Time keeps the precise time of day in the preview and accessible name.

The compact Tile scrolls sideways. Expanding it reveals additional rows of the same destinations. The up and down keys follow the visible columns. The reader, tab index, settings and control pages use the same type and graphite surface. The mobile switch stays within its own bounds when more tabs open.

The twelve illustrations in `apps/omnia/places.webp` were generated for navigation. They are artistic interpretations of subjects, independent of the rendered world. Home matches by ID and draws its existing miniatures until the sheet loads or whenever the subject has no matching image. No changes to world data, renderer, lessons or reference photographs.

The browser checks exercise a narrow toolbar with several open tabs and keyboard travel between rows without changing the view. The small landscape check caught an overlong ruler. The ruler now reserves space for the heading. Manual checks included touch scrolling, both scale switches, previewing a stop and opening several pages.

The broader browser run caught an unscoped theme selector that made the separate Journey menu intercept clicks. Scoping the Tile rule to its options panel restored all six Journey checks. The brightness check for the second test world timed out and passed on a separate run after removing the backdrop filter from the minimised Tile. This check has also varied between earlier runs. No threshold changed.
