// What the looks of natural ground share. Each of them has a file of its own beside this one, with a function `wild` that says
// what a spot of that ground looks like. Each has a size of its own in every picture, from 5 km across down to a hand. As a
// size grows too small for the pixels it goes over into its mean, and the next one is there by then. All of it follows from
// the place alone, and comes again after 6,144 m like all patterns here.
//
// They are made of the prints that `printed.wgsl` in the kit reads. One reading of a print costs little, and working the
// same pattern out for each pixel costs a hundred times as much.

// After so many metres a spot is told again by its place on the ground, and by the finer one.
const WIDE = 6144.0;
const NEAR = 96.0;

// The wind, and whatever flows, goes one way. These are the two axes along that way and across it. They are not as long as
// a metre, but the root of 5 times as short. So their numbers are whole, and a pattern told along them still comes again.
fn along_wind(at: vec2f) -> vec2f {
  return vec2f(2 * at.x + at.y, 2 * at.y - at.x);
}
const WIND_STEP = 2.2360680;

// How much of a pixel lies on a line that runs at a distance of 0, so many metres wide on each side.
fn line_in(far: f32, half: f32, pixel: f32) -> f32 {
  return saturate(0.5 + (half - far) / pixel) * min(1, 2 * half / pixel);
}

// How much of a pixel lies in a disc, so far from its middle and so wide on each side.
fn disc_in(far: f32, half: f32, pixel: f32) -> f32 {
  return saturate(0.5 + (half - far) / pixel);
}

// Three numbers from 0 to 1 for each square of a grid, by chance. After 512 squares they come again.
fn thrown(square: vec2i) -> vec3f {
  return dice_of(textureLoad(plates, (square * vec2i(37, 59)) & vec2i(511), 1, 0).z);
}

// What the wind has cut into something soft: ridges so many metres wide, told by how their print lies.
struct Cut {
  // How steep they are, for each part that they are high of what they are wide.
  leans: vec2f,
  // How high the spot lies on them, from about 0 to 1, and how far they can be seen.
  high: f32,
  seen: f32,
}

fn cut_by_wind(at: vec2f, round: f32, turn: vec2f, pixel: f32) -> Cut {
  let size = round / (12 * length(turn));
  let wide = size / pixel;
  let seen = smoothstep(2, 5, wide) * smoothstep(1500, 500, wide);
  let one = long_ridges(at, round, turn, pixel);
  return Cut(seen * size * one.xy, one.z, seen);
}

// Sand that the wind has laid in waves: each rises slowly with the wind, and falls steeply behind its crest.
struct Dune {
  leans: vec2f,
  // How high the spot lies between the foot and the crest, from 0 to 1. Then how much of it lies on the steep side, and
  // how much on the line of the crest.
  high: f32,
  steep: f32,
  crest: f32,
}

// `strong`: how strong the wave is there, and `rough`: how steep it is behind a crest.
fn dune_at(wave: Crests, strength: f32, rough: f32, pixel: f32) -> Dune {
  let fine = wave.many * pixel;
  let seen = smoothstep(0.35, 0.12, fine);
  // The weaker the wave, the lower is its crest, and the less lies behind it. So each crest runs out in a point.
  let strong = saturate(wave.strong * strength - 0.12);
  let behind = 0.26 * strong;
  let front = 1 - behind;
  let is_sharp = seen * smoothstep(0.0, 0.03 + 0.7 * fine, behind);
  let up = saturate(wave.phase / front);
  let is_behind = band(wave.phase, front, 1, fine) * is_sharp;
  let rises = rough * behind / front * (0.5 + 3 * up * (1 - up));
  let slope = seen * mix(rises, -rough, is_behind);
  let down = saturate((wave.phase - front) / max(behind, 0.001));
  let high = mix(0.4 * up + 0.6 * up * up * (3 - 2 * up), 1 - down, is_behind) * strong;
  // A pen draws the crest, stronger where more falls away behind it.
  let line = band(wave.phase, front - 0.75 * fine, front + 0.55 * fine, fine);
  return Dune(slope * wave.way, mix(0.35, high, seen), is_behind, is_sharp * line * smoothstep(1.5, 5, behind / fine));
}

// One block of a rock that is split into blocks, and how it stands against the next one.
struct Block {
  leans: vec2f,
  // How far up it stands, from 0 to 1.
  high: f32,
  // A number from 0 to 1 that the block has by chance.
  chance: f32,
  // How much of the pixel lies in the split beside it, how far down that goes there, from 0 to 1, and how much of the pixel
  // lies on the line of its edge.
  split: f32,
  deep: f32,
  line: f32,
}
const NO_BLOCK = Block(vec2f(0), 0.5, 0.5, 0, 0, 0);

// `size`: how many metres a block is across. `steep`: how far its top leans at most. `apart`: how wide the splits are at
// most, in metres.
fn block_of(plate: Plate, size: f32, steep: f32, apart: f32, pixel: f32) -> Block {
  let seen = smoothstep(0.3, 0.1, pixel / size);
  let dice = dice_of(plate.own);
  // The higher block breaks off to the lower one, over a strip that is as wide as the step is high.
  let step_up = plate.own - plate.next;
  let much = smoothstep(0.05, 0.4, abs(step_up));
  let worn = size * (0.012 + 0.07 * abs(step_up));
  let near = much * smoothstep(worn, 0.4 * worn, plate.edge);
  let top = steep * (2 * dice.xy - 1);
  let falls = plate.way * select(0.35, -1.2, step_up > 0);
  // Some splits stand open, and most are shut.
  let half = 0.5 * apart * smoothstep(0.55, 1.3, plate.own + plate.next);
  let split = seen * line_in(plate.edge, half, pixel);
  let deep = saturate(1 - plate.edge / max(half, 0.001));
  // A small block gets no line, or the ground would be all lines.
  let is_open = step(1.5 * pixel, half);
  let line = saturate(1.2 - abs(plate.edge - is_open * half) / pixel) * max(much, is_open) * smoothstep(0.13, 0.04, pixel / size);
  let leans = mix(seen * mix(top, falls, near), -1.8 * plate.way, split);
  return Block(leans, mix(0.5, plate.own, seen), mix(0.5, dice.z, seen), split, deep, line);
}
