// Asks how the ground of a body goes on where a map of it ends, at spots that lie three pixels apart. The answers are numbers.

struct Asked {
  look: u32,
  // How large a pixel of the map is, and one of the picture, in radii of the body.
  mapped: f32,
  pixel: f32,
}

@group(0) @binding(0) var<uniform> asked: Asked;
@group(0) @binding(1) var<storage, read_write> answers: array<vec4f>;
@group(0) @binding(2) var round_again: sampler;
@group(0) @binding(3) var brick: texture_3d<f32>;
@group(0) @binding(4) var ranges: texture_3d<f32>;
@group(0) @binding(5) var cells: texture_3d<f32>;
// Some looks read the climate. A grain never does, so this page gives none.
@group(0) @binding(6) var climates: texture_2d_array<f32>;

// So many spots lie side by side, and as many over each other.
override SIDE: u32;

@compute @workgroup_size(8, 8)
fn ask(@builtin(global_invocation_id) which: vec3u) {
  let aside = 3 * asked.pixel * vec2f(which.xy);
  let at = normalize(vec3f(1, 0.3 + aside.x, 0.2 + aside.y));
  let answer = which.y * SIDE + which.x;
  // Without a map, it asks for the capes of a coast.
  if asked.mapped == 0 {
    answers[answer] = capes_at(at, asked.pixel);
    return;
  }
  let spot = Spot(at, at.z, asked.pixel, 1, ClimateMaps(), 1);
  answers[answer] = grain_of(asked.look, spot, asked.mapped, WHOLE_FACE);
}
