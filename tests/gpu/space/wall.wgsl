// A wall right across the picture, so deep. It gives no light.

override DEPTH: f32;

@vertex
fn corner(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, DEPTH, 1);
}

@fragment
fn dark() -> @location(0) vec4f {
  return vec4f(0, 0, 0, 1);
}
