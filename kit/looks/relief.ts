/*
 * Hills are told steeper than they are, as every relief map does. From far above true slopes would not show: the wider a
 * pixel is, the gentler is the ground in it.
 */

/** A view so many metres wide shows the slopes of a picture as they are. They grow with the root of the width. */
const AS_THEY_ARE = 1800;
/** What a camera sees has light and shade of its own, so there they are told less steeply than in ink and colour. */
const SEEN = 0.55;

/**
 * How many times as steep as they are slopes are told, in a view so many metres wide. `drawn` is how far the picture has
 * gone to ink and colour. `hills` is how much of this the look of the body asks for. Beside a small body its hills are
 * high, and no air veils them, so there they are told nearly as they are.
 */
export function steeperAt(width: number, drawn: number, hills: number): number {
  return Math.max(1, hills * Math.sqrt(width / AS_THEY_ARE) * (SEEN + (1 - SEEN) * drawn));
}
