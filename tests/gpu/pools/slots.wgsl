// Shows what the slots of four pools hold. At the top there is a column for each slot of the first two: a row with the
// colour that a slot of numbers holds, and under it the pixels that a slot of pictures holds. Below them there is a row
// for each brick, and then one for each sheet, with their pixels side by side.

@group(0) @binding(0) var<uniform> held: vec4f;
@group(1) @binding(0) var pictures: texture_2d_array<f32>;
@group(2) @binding(0) var bricks: texture_3d<f32>;
@group(3) @binding(0) var sheets: texture_2d_array<f32>;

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

override FIRST_BRICK: u32;
override SIDE: u32;

// The place of something in a pile, where the pile has so many along its two sides.
fn in_pile(which: u32, across: u32, down: u32) -> vec3u {
  return vec3u(which % across, (which / across) % down, which / (across * down));
}

@fragment
fn brick(@builtin(position) place: vec4f) -> @location(0) vec4f {
  let pixel = u32(place.x);
  if pixel >= SIDE * SIDE * SIDE { return vec4f(0, 0, 0, 1); }
  let pile = textureDimensions(bricks) / SIDE;
  let corner = in_pile(u32(place.y) - FIRST_BRICK, pile.x, pile.y) * SIDE;
  return textureLoad(bricks, corner + in_pile(pixel, SIDE, SIDE), 0);
}

override FIRST_SHEET: u32;
override ACROSS: u32;

@fragment
fn sheet(@builtin(position) place: vec4f) -> @location(0) vec4f {
  let size = textureDimensions(sheets) / ACROSS;
  let pixel = u32(place.x);
  if pixel >= size.x * size.y { return vec4f(0, 0, 0, 1); }
  let slot = in_pile(u32(place.y) - FIRST_SHEET, ACROSS, ACROSS);
  return textureLoad(sheets, slot.xy * size + vec2u(pixel % size.x, pixel / size.x), slot.z, 0);
}
