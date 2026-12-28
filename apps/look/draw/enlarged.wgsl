// Lays a small picture over the whole screen.

@group(0) @binding(0) var small: texture_2d<f32>;
@group(0) @binding(1) var smooth_out: sampler;

struct Sheet {
  @builtin(position) place: vec4f,
  @location(0) uv: vec2f,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> Sheet {
  let at = vec2f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1);
  return Sheet(vec4f(at, 0, 1), vec2f(at.x, -at.y) * 0.5 + 0.5);
}

@fragment
fn shown(sheet: Sheet) -> @location(0) vec4f {
  return textureSampleLevel(small, smooth_out, sheet.uv, 0);
}
