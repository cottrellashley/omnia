// Fills a picture with a number for each pixel, which says where the pixel is and which picture this was.

@group(0) @binding(0) var<uniform> picture: u32;

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1, 0, 1);
}

@fragment
fn numbered(@builtin(position) place: vec4f) -> @location(0) u32 {
  return (picture << 22) | (u32(place.y) << 11) | u32(place.x);
}
