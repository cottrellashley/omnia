// Copies what the chip has found out about whoever goes along a line into a list that a test can read.

@group(0) @binding(0) var<uniform> moment: array<vec4u, MOMENT_ROWS>;
@group(0) @binding(1) var<storage, read> draws: array<vec4u, DRAW_ROWS>;
@group(0) @binding(2) var<storage, read> goers: array<vec4u>;
@group(0) @binding(3) var<storage, read_write> told: array<vec4u>;

const MOMENT_ROWS = 18u;
const DRAW_ROWS = 128u;

@compute @workgroup_size(64)
fn tell(@builtin(global_invocation_id) at: vec3u) {
  let row = at.x;
  if row < MOMENT_ROWS {
    told[row] = moment[row];
  } else if row < MOMENT_ROWS + DRAW_ROWS {
    told[row] = draws[row - MOMENT_ROWS];
  } else if row < arrayLength(&told) {
    told[row] = goers[row - MOMENT_ROWS - DRAW_ROWS];
  }
}
