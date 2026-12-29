// Tells what the chip has of a crown and of somebody who walks, so that a test can hold the same rules in the kit against it.

@group(0) @binding(0) var painted: texture_2d_array<f32>;
@group(0) @binding(1) var<storage, read_write> pixels: array<u32>;

override CROWN: u32 = 0;

// One pixel after the other of the largest picture of a crown, from the top left on.
@compute @workgroup_size(8, 8)
fn crown(@builtin(global_invocation_id) at: vec3u) {
  let side = textureDimensions(painted).x;
  if any(at.xy >= vec2u(side)) { return; }
  let steps = vec4u(round(saturate(textureLoad(painted, at.xy, CROWN, 0)) * 255));
  pixels[at.y * side + at.x] = steps.x | (steps.y << 8) | (steps.z << 16) | (steps.w << 24);
}

@group(0) @binding(0) var<storage, read> grown: array<u32>;
@group(0) @binding(1) var<storage, read_write> strips: array<u32>;

override FIRST: u32 = 0;

// The wood of one crown after the other, word by word, from this word on.
@compute @workgroup_size(64)
fn wood(@builtin(global_invocation_id) at: vec3u) {
  if at.x < arrayLength(&strips) { strips[at.x] = grown[FIRST + at.x]; }
}

struct Walks {
  // How far somebody has come on its line, how fast it goes, and how many times as high as its shape it is.
  behind: f32,
  speed: f32,
  high: f32,
  // The row of the first face of that shape.
  first: u32,
}

@group(0) @binding(0) var<uniform> walks: Walks;
@group(0) @binding(1) var<storage, read_write> corners: array<vec4f>;
@group(0) @binding(2) var<storage, read> models: array<vec4u>;
// The shaders that draw them read these two as well. Nobody asks for them here.
@group(0) @binding(3) var<storage, read> goers: array<Goer>;
@group(0) @binding(4) var<uniform> moment: Moment;

// The four corners of one face after the other.
@compute @workgroup_size(64)
fn pose(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&corners) { return; }
  var goer: Goer;
  goer.behind = walks.behind;
  goer.speed = walks.speed;
  let kind = Kind(walks.first, 0, vec3f(0), walks.high);
  corners[at.x] = vec4f(corner_of_goer(goer, kind, walks.first + ROWS_A_FACE * (at.x / 4), at.x % 4), 0);
}
