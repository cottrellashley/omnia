// Works out the flat patterns that the looks of natural ground are made of: soft hills, sharp ridges, waves and plates. It
// runs once, before the first picture that shows such ground. Each pattern begins again at the far side of its print, so a
// print can be laid beside itself without end.
//
// A brick holds a pattern through all three axes. Ground is flat, so a print needs two, and one reading of it costs half as
// much. `hills.wgsl` stands before this and brings the hills and the ridges.

@group(0) @binding(0) var print: texture_storage_2d<rgba8snorm, write>;
@group(0) @binding(1) var larger_print: texture_2d<f32>;
@group(0) @binding(2) var plate: texture_storage_2d<rgba16float, write>;

const PRINT_SIDE = 512.0;

// Soft hills, a few to a print and many to a print: how steep they are along both axes, a quarter as much as it is, and how
// high. The last number is the height of other hills, which have nothing to do with the first ones.
@compute @workgroup_size(8, 8)
fn print_few_hills(@builtin(global_invocation_id) pixel: vec3u) {
  textureStore(print, pixel.xy, soft_hills(on_print(pixel), 6));
}

@compute @workgroup_size(8, 8)
fn print_many_hills(@builtin(global_invocation_id) pixel: vec3u) {
  textureStore(print, pixel.xy, soft_hills(on_print(pixel), 24));
}

fn on_print(pixel: vec3u) -> vec2f {
  return (vec2f(pixel.xy) + 0.5) / PRINT_SIDE;
}

fn soft_hills(at: vec2f, round: u32) -> vec4f {
  var sum = vec4f(0);
  for (var octave = 0u; octave < 3; octave += 1) {
    let often = f32(1u << octave);
    let grid = often * (at * f32(round) + vec2f(0.31, 0.67) * f32(octave));
    let one = hills(vec3f(grid, 0.37 + f32(octave)), round << octave);
    let other = hills(vec3f(grid.yx, 3.41 + f32(octave)), round << octave);
    sum += vec4f(one.xy, one.w / often, other.w / often);
  }
  return vec4f(sum.xy / 4, sum.zw);
}

// Sharp ridges that branch, over smooth hollows. How steep they are is laid down as an eighth of it.
@compute @workgroup_size(8, 8)
fn print_ridges(@builtin(global_invocation_id) pixel: vec3u) {
  const ROUND = 12u;
  let at = on_print(pixel) * f32(ROUND);
  let near = 0.012;
  let right = crest(at + vec2f(near, 0), ROUND) - crest(at - vec2f(near, 0), ROUND);
  let up = crest(at + vec2f(0, near), ROUND) - crest(at - vec2f(0, near), ROUND);
  let other = hills(vec3f(at, 5.23), ROUND).w;
  textureStore(print, pixel.xy, vec4f(vec2f(right, up) / (2 * near) / 8, crest(at, ROUND) * 2 - 1, other));
}

fn crest(at: vec2f, round: u32) -> f32 {
  return ridges(vec3f(at, 0.61), round);
}

// Waves that go nearly the same way, added up. The sum is one wave whose crests bend, fork and end, as those of sand do.
// Tricard and others call it phasor noise. The first two numbers turn once round for each wave, and are as long as the wave
// is strong. The last two tell which way it goes there and how close its crests are, half as much as it is.
@compute @workgroup_size(8, 8)
fn print_few_waves(@builtin(global_invocation_id) pixel: vec3u) {
  textureStore(print, pixel.xy, waves(on_print(pixel), 18, 102));
}

@compute @workgroup_size(8, 8)
fn print_many_waves(@builtin(global_invocation_id) pixel: vec3u) {
  textureStore(print, pixel.xy, waves(on_print(pixel), 72, 103));
}

const WAVES_ADDED = 24u;

fn waves(at: vec2f, many: f32, sort: u32) -> vec4f {
  var sum = vec2f(0);
  var right = vec2f(0);
  var up = vec2f(0);
  for (var nth = 0u; nth < WAVES_ADDED; nth += 1) {
    let dice = strewn(vec3u(nth, sort, 91));
    let turned = WAVES_GO + 0.42 * (2 * dice.x - 1);
    // Whole numbers of them fit on the print, or it would not close.
    let steps = round(many * (0.82 + 0.36 * dice.y) * vec2f(cos(turned), sin(turned)));
    let phase = 6.2831853 * (fract(dot(steps, at)) + dice.z);
    let wave = vec2f(cos(phase), sin(phase));
    sum += wave;
    right += steps.x * vec2f(-wave.y, wave.x);
    up += steps.y * vec2f(-wave.y, wave.x);
  }
  let strong = max(dot(sum, sum), 0.01);
  let steep = vec2f(sum.x * right.y - sum.y * right.x, sum.x * up.y - sum.y * up.x) / (strong * many);
  return vec4f(sum / 9, clamp(steep / 2, vec2f(-1), vec2f(1)));
}

// The way that the waves go on their print, in radians from its first axis.
const WAVES_GO = -0.4636476;

// Plates, as rock, clear ice and dry mud have them. Each pixel tells of the plate that it lies in, in lengths of a plate:
// how far it is to the closest edge, and which way that is, and the number of the plate beyond it.
@compute @workgroup_size(8, 8)
fn print_plates(@builtin(global_invocation_id) pixel: vec3u) {
  let one = plate_under(on_print(pixel));
  textureStore(plate, pixel.xy, vec4f(one.edge, one.way, one.next));
}

// The same plates: which way the middle lies and how far, a number from 0 to 1 that the plate has by chance, and how much room
// there is round its middle. A thing that reaches no further than that from the middle lies on its own plate with all of it.
@compute @workgroup_size(8, 8)
fn print_middles(@builtin(global_invocation_id) pixel: vec3u) {
  let one = plate_under(on_print(pixel));
  textureStore(plate, pixel.xy, vec4f(one.middle, one.own, one.room));
}

struct PlateUnder {
  edge: f32,
  way: vec2f,
  middle: vec2f,
  own: f32,
  next: f32,
  room: f32,
}

const PLATES_ROUND = 16u;

fn plate_under(place: vec2f) -> PlateUnder {
  let at = place * f32(PLATES_ROUND);
  let cell = floor(at);
  var nearest = 9.0;
  var under = PlateUnder(9, vec2f(1, 0), vec2f(0), 0, 0, 9);
  for (var nth = 0u; nth < 9; nth += 1) {
    let one = plate_in(cell + vec2f(vec2u(nth % 3, nth / 3)) - 1);
    let way = one.xy - at;
    if dot(way, way) >= nearest { continue; }
    nearest = dot(way, way);
    under.middle = way;
    under.own = one.z;
  }
  // Halfway between the middles of two plates runs the edge between them.
  for (var nth = 0u; nth < 25; nth += 1) {
    let one = plate_in(cell + vec2f(vec2u(nth % 5, nth / 5)) - 2);
    let way = one.xy - at;
    let apart = way - under.middle;
    if dot(apart, apart) < 0.0001 { continue; }
    under.room = min(under.room, 0.5 * length(apart));
    let edge = dot(0.5 * (under.middle + way), normalize(apart));
    if edge >= under.edge { continue; }
    under.edge = edge;
    under.way = normalize(apart);
    under.next = one.z;
  }
  return under;
}

// Where the middle of a plate lies, and its number.
fn plate_in(cell: vec2f) -> vec3f {
  let dice = strewn(vec3u(vec2u(cell + f32(PLATES_ROUND)) % PLATES_ROUND, 7));
  return vec3f(cell + 0.12 + 0.76 * dice.xy, dice.z);
}

// Half as large: each pixel is the middle of the four that it stands for.
@compute @workgroup_size(8, 8)
fn halve_print(@builtin(global_invocation_id) pixel: vec3u) {
  if any(2 * pixel.xy >= textureDimensions(larger_print)) { return; }
  var sum = vec4f(0);
  for (var corner = 0u; corner < 4; corner += 1) {
    sum += textureLoad(larger_print, 2 * pixel.xy + (vec2u(corner, corner >> 1) & vec2u(1)), 0);
  }
  textureStore(print, pixel.xy, sum / 4);
}
