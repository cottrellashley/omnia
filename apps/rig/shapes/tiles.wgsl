// A wall of tiles, so that what was sent to the chip is seen.

@group(0) @binding(0) var tiles: texture_2d_array<f32>;

override ACROSS: u32;

struct Seen {
  @builtin(position) place: vec4f,
  @location(0) at: vec2f,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> Seen {
  let at = vec2f(f32(corner & 1) * 2, f32(corner >> 1) * 2);
  return Seen(vec4f(at.x * 2 - 1, 1 - at.y * 2, 0, 1), at);
}

@fragment
fn shown(seen: Seen) -> @location(0) vec4f {
  let place = clamp(seen.at, vec2f(0), vec2f(0.99999)) * f32(ACROSS);
  let layer = (u32(place.y) * ACROSS + u32(place.x)) % textureNumLayers(tiles);
  return vec4f(textureLoad(tiles, vec2u(fract(place) * vec2f(textureDimensions(tiles))), layer, 0).rgb, 1);
}
