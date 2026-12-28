// One triangle that covers the whole picture, for a pass that works on every pixel.

struct Everywhere {
  @builtin(position) corner: vec4f,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> Everywhere {
  return Everywhere(corner_of_all(corner));
}

fn corner_of_all(corner: u32) -> vec4f {
  return vec4f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1, 0, 1);
}
