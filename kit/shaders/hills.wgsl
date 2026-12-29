// Works out the three bricks of pattern that the looks are made of. It runs once, before the first picture. Each pattern
// begins again at the far side of its brick, so a brick can be laid beside itself without end.
//
// Working a pattern out for each pixel of each picture costs far too much, and one reading of a brick costs little. So each
// brick holds several octaves at once, and a smaller copy of itself for every halving of its size. A look reads the copy
// that fits the size of a pixel, and what is finer than a pixel is gone there. The bricks take 15 MB, and their copies 2.

@group(0) @binding(0) var brick: texture_storage_3d<rgba8snorm, write>;
@group(0) @binding(1) var larger: texture_3d<f32>;

// How many steps each brick is across, and how many pixels there are to a step. Ridges are sharp and take the most.
const HILLS_ROUND = 6u;
const HILLS_STEP = 16.0;
const RANGES_ROUND = 6u;
const RANGES_STEP = 128.0 / 6;
const CELLS_ROUND = 8u;
const CELLS_STEP = 12.0;

// Soft hills: three octaves, each twice as fine as the one before and half as high. The first three numbers say how steep
// they are, a quarter as much as it is, and the last how high.
@compute @workgroup_size(4, 4, 4)
fn bake_hills(@builtin(global_invocation_id) pixel: vec3u) {
  let at = (vec3f(pixel) + 0.5) / HILLS_STEP;
  var sum = vec4f(0);
  for (var octave = 0u; octave < 3; octave += 1) {
    let often = f32(1u << octave);
    let one = hills(often * at + vec3f(0.31, 0.67, 0.13) * f32(octave), HILLS_ROUND << octave);
    sum += vec4f(one.xyz, one.w / often);
  }
  textureStore(brick, pixel, vec4f(sum.xyz / 4, sum.w));
}

// Mountains: sharp ridges that branch, over smooth valleys. How steep they are is laid down as an eighth of it.
@compute @workgroup_size(4, 4, 4)
fn bake_ranges(@builtin(global_invocation_id) pixel: vec3u) {
  let at = (vec3f(pixel) + 0.5) / RANGES_STEP;
  // Four points round the place tell how steep it is there.
  let a = vec3f(1, -1, -1);
  let b = vec3f(-1, -1, 1);
  let c = vec3f(-1, 1, -1);
  let d = vec3f(1, 1, 1);
  let near = 0.03;
  let heights = vec4f(
    ridges(at + near * a, RANGES_ROUND),
    ridges(at + near * b, RANGES_ROUND),
    ridges(at + near * c, RANGES_ROUND),
    ridges(at + near * d, RANGES_ROUND),
  );
  let steep = (a * heights.x + b * heights.y + c * heights.z + d * heights.w) / (4 * near);
  textureStore(brick, pixel, vec4f(steep / 8, dot(heights, vec4f(0.25)) * 2 - 1));
}

// Ridges stand where hills go over into hollows. The finer ones grow on the higher ground alone, so the valleys stay
// smooth. This is the ridged multifractal of Musgrave ("Texturing and Modeling", 1994). It goes from 0 to about 1.
// Before that the ground is bent by soft hills, because a ridge left to itself runs in smooth loops, which no mountain has.
fn ridges(place: vec3f, round: u32) -> f32 {
  let at = place + 0.2 * hills(place + 0.37, round).xyz + 0.055 * hills(3 * place + 0.11, 3 * round).yzx;
  var sum = 0.0;
  var share = 1.0;
  var strength = 0.62;
  for (var octave = 0u; octave < 3; octave += 1) {
    let often = f32(1u << octave);
    // Each octave takes the axes in another order, so that its grid does not lie on that of the last one.
    let turned = array<vec3f, 3>(at, at.yzx, at.zxy)[octave];
    let one = hills(often * turned + vec3f(0.43, 0.19, 0.71) * f32(octave), round << octave).w;
    // No ridge is sharper than the pixels of the brick can hold. The next reading brings finer ones.
    let blunt = 0.04 * often;
    let ridge = 1 - min(1, 1.9 * (sqrt(one * one + blunt * blunt) - 0.6 * blunt));
    let sharp = ridge * ridge * share;
    sum += strength * sharp;
    share = saturate(1.7 * sharp);
    strength *= 0.52;
  }
  return sum;
}

// Cells, as mud has them when it dries. The four numbers: how far it is to the nearest edge between two cells, how far
// to the middle of the cell, a share that each cell has for itself, and how far it is to where three cells meet.
@compute @workgroup_size(4, 4, 4)
fn bake_cells(@builtin(global_invocation_id) pixel: vec3u) {
  let at = (vec3f(pixel) + 0.5) / CELLS_STEP;
  let cell = floor(at);
  var nearest = 9.0;
  var own = vec3f(0);
  var mark = 0.0;
  for (var near = 0u; near < 27; near += 1) {
    let other = cell + beside(near);
    let dice = strewn(vec3u(other + f32(CELLS_ROUND)) % CELLS_ROUND);
    let way = other + 0.1 + 0.8 * dice - at;
    if dot(way, way) >= nearest { continue; }
    nearest = dot(way, way);
    own = way;
    mark = fract(dice.x * 7.1 + dice.y * 13.7);
  }
  // Halfway between the middles of two cells stands the wall between them, as Quilez works it out in "Voronoi borders".
  var edge = 9.0;
  var second = 9.0;
  for (var near = 0u; near < 125; near += 1) {
    let other = cell + vec3f(vec3u(near % 5, near / 5 % 5, near / 25)) - 2;
    let dice = strewn(vec3u(other + f32(CELLS_ROUND)) % CELLS_ROUND);
    let way = other + 0.1 + 0.8 * dice - at;
    let apart = way - own;
    if dot(apart, apart) < 0.0001 { continue; }
    let wall = dot(0.5 * (own + way), normalize(apart));
    if wall < edge {
      second = edge;
      edge = wall;
    } else {
      second = min(second, wall);
    }
  }
  textureStore(brick, pixel, vec4f(min(edge, 1), min(sqrt(nearest), 1), mark * 2 - 1, min(second, 1)));
}

fn beside(near: u32) -> vec3f {
  return vec3f(vec3u(near % 3, near / 3 % 3, near / 9)) - 1;
}

// Half as large: each pixel is the middle of the eight that it stands for.
@compute @workgroup_size(4, 4, 4)
fn halve(@builtin(global_invocation_id) pixel: vec3u) {
  if any(2 * pixel >= textureDimensions(larger)) { return; }
  var sum = vec4f(0);
  for (var corner = 0u; corner < 8; corner += 1) {
    sum += textureLoad(larger, 2 * pixel + (vec3u(corner, corner >> 1, corner >> 2) & vec3u(1)), 0);
  }
  textureStore(brick, pixel, sum / 8);
}

// Three shares from 0 to 1 for each point of a grid, which have nothing to do with those of its neighbours.
fn strewn(cell: vec3u) -> vec3f {
  var mixed = cell * 1664525u + 1013904223u;
  mixed.x += mixed.y * mixed.z;
  mixed.y += mixed.z * mixed.x;
  mixed.z += mixed.x * mixed.y;
  mixed ^= mixed >> vec3u(16);
  mixed.x += mixed.y * mixed.z;
  mixed.y += mixed.z * mixed.x;
  mixed.z += mixed.x * mixed.y;
  return vec3f(mixed >> vec3u(8)) / 16777216;
}

// Smooth hills and hollows, about one to each step of length 1, which begin again after so many steps. The first three
// numbers say how steep it is along each axis, and the last how high, from about -1 to 1.
fn hills(at: vec3f, round: u32) -> vec4f {
  let cell = floor(at);
  let within = at - cell;
  let ease = within * within * within * (within * (within * 6 - 15) + 10);
  let rise = 30 * within * within * (within * (within - 2) + 1);
  var sum = vec4f(0);
  for (var corner = 0u; corner < 8; corner += 1) {
    let step = vec3f(vec3u(corner, corner >> 1, corner >> 2) & vec3u(1));
    let slope = strewn(vec3u(cell + step + f32(round)) % round + 31 * round) * 2 - 1;
    let height = dot(slope, within - step);
    let near = mix(1 - ease, ease, step);
    let turn = rise * (2 * step - 1);
    let share = near.x * near.y * near.z;
    let steep = vec3f(turn.x * near.y * near.z, turn.y * near.x * near.z, turn.z * near.x * near.y);
    sum += vec4f(slope * share + height * steep, height * share);
  }
  return sum;
}
