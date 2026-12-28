// How deep the picture lies under a pixel of the glow, which covers four of its pixels: as deep as the deepest of them. It
// is 0 where any of them shows no surface.
fn nothing_behind(spot: vec2u, depths: texture_depth_2d, eye: Eye) -> f32 {
  var deepest = 1.0;
  for (var one = 0u; one < 4; one += 1) {
    let at = min(2 * spot + vec2u(one & 1, one >> 1), vec2u(eye.pixels) - 1);
    deepest = min(deepest, textureLoad(depths, at, 0));
  }
  return deepest;
}
