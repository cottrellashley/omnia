// Shows what the slots of two pools hold, side by side: a column for each slot. The first row is the colour that a slot
// of numbers holds, and the rows under it are the pixels that a slot of pictures holds.

@group(0) @binding(0) var<uniform> held: vec4f;
@group(1) @binding(0) var pictures: texture_2d_array<f32>;

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1, 0, 1);
}

@fragment
fn numbers() -> @location(0) vec4f {
  return held;
}

@fragment
fn picture(@builtin(position) place: vec4f) -> @location(0) vec4f {
  let across = u32(place.x);
  return textureLoad(pictures, vec2u(across % 2, u32(place.y) - 1), across / 2, 0);
}
