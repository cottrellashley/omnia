// The glow is worked out whole, or in parts. In parts, each picture gets one pixel out of every block of four or eight, and
// takes the others from the picture before.

struct Parts {
  // Which pixel of each block this picture works out, and how many pixels such a block has across and down. It has one
  // where the picture gets every pixel.
  spot: vec2f,
  block: vec2f,
  // How many pixels this picture works out, across and down.
  size: vec2f,
  // How many pixels the glow had in the picture before, and how far its lines of sight leaned at the edges.
  was: vec2f,
  leaned: vec2f,
  // How near the matter along a line of sight can lie, one over that: the least and the most.
  near: vec2f,
  // The turn from the lines of sight of this picture to those of the one before. The last number of each says how far the
  // eye has moved that way.
  right: vec4f,
  up: vec4f,
  away: vec4f,
  // How near the matter along a line of sight does lie, one over that.
  matter: vec3f,
  // How much brighter the picture draws the same light than the one before.
  brighter: f32,
}
