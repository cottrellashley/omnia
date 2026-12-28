// Patterns that no source knows and that look like nature. They follow from the place alone, so the same place shows the
// same pattern at every visit and on every machine.
//
// A shader that uses them binds the three bricks that `hills.wgsl` works out beforehand, as `brick`, `ranges` and
// `cells`, and `round_again`, a sampler that begins again at the far side of them.
//
// Each function is told how large a pixel is. It reads the copy of a brick whose own pixels are as large as that. So what
// a picture cannot show is not in it, and what it can show comes in softly as the view goes nearer.

// Three shares from 0 to 1 for each point of a grid, which have nothing to do with those of its neighbours.
fn strewn(cell: vec3i) -> vec3f {
  var mixed = bitcast<vec3u>(cell) * 1664525u + 1013904223u;
  mixed.x += mixed.y * mixed.z;
  mixed.y += mixed.z * mixed.x;
  mixed.z += mixed.x * mixed.y;
  mixed ^= mixed >> vec3u(16);
  mixed.x += mixed.y * mixed.z;
  mixed.y += mixed.z * mixed.x;
  mixed.z += mixed.x * mixed.y;
  return vec3f(mixed >> vec3u(8)) / 16777216;
}

// Soft hills and hollows, about one to each step of length 1, with two finer octaves on them. The first three numbers say
// how steep it is along each axis, and the last how high, from about -1 to 1. One reading.
fn hills(at: vec3f, pixel: f32) -> vec4f {
  return textureSampleLevel(brick, round_again, at / 6, log2(16 * pixel)) * vec4f(4, 4, 4, 1);
}

// Mountains with sharp ridges and smooth valleys, about one to each step. The height goes from 0 to about 1. One reading.
fn mountains(at: vec3f, pixel: f32) -> vec4f {
  return textureSampleLevel(ranges, round_again, at / 6, log2(21 * pixel)) * vec4f(8, 8, 8, 0.5) + vec4f(0, 0, 0, 0.5);
}

// Cells like those of dry mud, about one to each step: how far it is to the edge of the cell, how far to its middle, a
// share from 0 to 1 that each cell has for itself, and how far it is to the second nearest edge. One reading.
fn mud(at: vec3f, pixel: f32) -> vec4f {
  return textureSampleLevel(cells, round_again, at / 8, log2(12 * pixel)) * vec4f(1, 1, 0.5, 1) + vec4f(0, 0, 0.5, 0);
}

// From the grid of one reading to that of the next: seven times as fine, and turned, so that no two grids lie on each
// other. Three octaves lie in one reading, so the next begins where they end.
const FINER = mat3x3f(3.448376, 5.548294, -2.514986, -4.455486, 4.267979, 3.306507, 4.154200, -0.028086, 5.633990);
const OFTEN = 7.0;
// The same turn by itself. The rows of a brick show where they lie along the axes of a thing, so cells are asked with it.
const TURNED = mat3x3f(0.492625, 0.792613, -0.359284, -0.636498, 0.609711, 0.472358, 0.593457, -0.004012, 0.804856);

// Hills upon hills. Each reading adds three octaves, finer than those before and `weaker` times as high. No more is read
// than the pixels can show.
fn hills_on_hills(at: vec3f, pixel: f32, most: u32, weaker: f32) -> vec4f {
  var sum = vec4f(0);
  var grid = mat3x3f(1, 0, 0, 0, 1, 0, 0, 0, 1);
  var moved = vec3f(0);
  var strength = 1.0;
  var size = pixel;
  for (var octave = 0u; octave < most; octave += 1) {
    if size > SMALLEST { break; }
    let one = hills(grid * at + moved, size);
    sum += strength * vec4f(one.xyz * grid, one.w);
    grid = FINER * grid;
    moved += vec3f(17.3, 5.1, 31.7);
    size *= OFTEN;
    strength *= weaker;
  }
  return sum;
}
// Where a pixel is as long as this many steps, a brick is one even grey.
const SMALLEST = 1.5;
