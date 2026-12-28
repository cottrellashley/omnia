// Patterns that come again and again, such as the windows of a wall, the tiles of a roof and the slabs of a pavement.
//
// Each is worked out over the whole width of a pixel, and never at the middle of it alone. Where its pieces are too small
// to be told apart, a pattern goes over into its mean. So nothing flickers while somebody zooms.

// How much of a pixel lies on a stripe that comes again at every whole number. The stripe begins and ends between 0 and 1.
// The pixel lies round a place, and is so wide.
fn stripe(at: f32, begins: f32, ends: f32, pixel: f32) -> f32 {
  let wide = max(ends - begins, 0);
  let left = at - pixel / 2;
  let right = at + pixel / 2;
  let last = clamp(fract(right) - begins, 0, wide);
  let first = clamp(fract(left) - begins, 0, wide);
  let covered = saturate(((floor(right) - floor(left)) * wide + last - first) / pixel);
  return mix(covered, wide, lost(pixel));
}

// How much of a pixel lies on a band that is there once.
fn band(at: f32, begins: f32, ends: f32, pixel: f32) -> f32 {
  return saturate((min(at + pixel / 2, ends) - max(at - pixel / 2, begins)) / pixel);
}

// How far the eye has lost the single pieces of a pattern, from 0 to 1. A piece has the length 1, and a pixel is so wide.
fn lost(pixel: f32) -> f32 {
  return smoothstep(0.3, 0.6, pixel);
}
