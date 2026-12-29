// What the looks of natural ground share. Each of them has a file of its own beside this one, with a function `wild` that says
// what a spot of that ground looks like. Each has a size of its own in every picture, from 5 km across down to a hand. As a
// size grows too small for the pixels it goes over into its mean, and the next one is there by then. All of it follows from
// the place alone. Small things come again after 6,144 m like all patterns here, and the widest after 98,304 m.
//
// They are made of the prints that `printed.wgsl` in the kit reads. One reading of a print costs little, and working the
// same pattern out for each pixel costs a hundred times as much.

// After so many metres a spot is told again by its place on the ground, and by the finer one.
const WIDE = 6144.0;
const NEAR = 96.0;
const FAR = 98304.0;

// The wind, and whatever flows, goes one way. These are the two axes along that way and across it. They are not as long as
// a metre, but the root of 5 times as short. So their numbers are whole, and a pattern told along them still comes again.
fn along_wind(at: vec2f) -> vec2f {
  return vec2f(2 * at.x + at.y, 2 * at.y - at.x);
}
const WIND_STEP = 2.2360680;

// Hills a kilometre across, for whatever is wide enough to be known again: where water stands, where sand lies deep, and
// where a wood is dense. If they came again after 6,144 m, a picture from high up would show the same pond twice.
fn vast_hills(spot: Spot, aside: vec2f) -> vec4f {
  let turn = vec2f(15, 6);
  return hills_of(far_print(FEW_HILLS, spot, aside, turn), 6, FAR, turn);
}

// Ridges of 360 m that branch and run every way.
fn vast_ridges(spot: Spot, aside: vec2f) -> vec4f {
  let turn = vec2f(20, 11);
  return ridges_of(far_print(RIDGES, spot, aside, turn), FAR, turn);
}

// Waves of 340 m that go with the wind, or a little across it.
fn vast_waves(spot: Spot, aside: vec2f) -> Crests {
  let turn = vec2f(16, -3);
  return waves_of(far_print(FEW_WAVES, spot, aside, turn), 18, FAR, turn);
}

fn far_print(which: i32, spot: Spot, aside: vec2f, turn: vec2f) -> vec4f {
  return print_at(which, far_on_print(spot, aside, turn), log2(spot.pixel * (PRINT_WIDE / FAR * length(turn))));
}

// Where to read a print for a place that lies so many metres aside of the spot. `turn` says how often the print fits into
// 98,304 m, and the ground has 16 squares of 6,144 m along that. The numbers of the chip hold so far a place to a centimetre
// only. So the place within the square and the square are told apart, and a sixteenth is a number that the chip holds as it is.
fn far_on_print(spot: Spot, aside: vec2f, turn: vec2f) -> vec2f {
  let square = round((spot.far - spot.at) / WIDE);
  return turned_to(spot.at + aside, turn) / FAR + fract(turned_to(square, turn) / 16);
}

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

// One cake of a crust that has dried and cracked, such as mud and bare earth.
struct Cake {
  // How much of the pixel lies in the crack beside it, how far down that goes there, from 0 to 1, and how the cake leans.
  crack: f32,
  deep: f32,
  leans: vec2f,
  // How close to its rim the spot lies, from 0 to 1, and numbers by chance.
  rim: f32,
  dice: vec3f,
  line: f32,
}

// `size`: how many metres a cake is across. `crack`: how wide the crack beside it is at most, in metres. `curls`: how steeply it has
// curled up along its rim.
fn cake_on(plate: Plate, size: f32, crack: f32, curls: f32, pixel: f32) -> Cake {
  let seen = smoothstep(0.35, 0.12, pixel / size);
  let half = 0.5 * crack * (0.5 + 0.5 * fract(7 * (plate.own + plate.next)));
  let from_rim = plate.edge - half;
  let wide = 0.24 * size;
  let rim = smoothstep(wide, 0, from_rim);
  return Cake(
    seen * line_in(plate.edge, half, pixel),
    saturate(1 - plate.edge / max(half, 1e-4)),
    seen * curls * rim * plate.way,
    seen * rim,
    dice_of(plate.own),
    seen * band(from_rim, 0, 1.2 * pixel, pixel) * smoothstep(10, 60, size / pixel),
  );
}

// What lies on a spot so far: its colour, how it leans, and its ink.
struct Bed {
  colour: vec3f,
  leans: vec2f,
  ink: f32,
}

// Lays something over it that covers so much of the pixel. `hides`: how much of the light it keeps from what lies beside it.
fn laid_on(under: Bed, colour: vec3f, leans: vec2f, much: f32, hides: f32, line: f32) -> Bed {
  return Bed(
    mix(under.colour * (1 - 0.55 * hides), colour, much),
    mix(under.leans, leans, much),
    max(under.ink * (1 - much), line),
  );
}

// Something hard that stands on a plate of its own, with a gap round it: a stone, or a block of ice.
struct Lump {
  // How much of the pixel it covers, and how it leans.
  much: f32,
  leans: vec2f,
  // How high the spot lies on it, from 0 at its rim to 1.
  high: f32,
  // Three numbers from 0 to 1 that it has by chance.
  dice: vec3f,
  // How much of the pixel lies on the line round it, and how much of the light it keeps from the ground close beside it.
  line: f32,
  hides: f32,
}

// `size`: how wide a plate is, in metres. `share`: on how many of them something stands, from 0 to 1. `steep`: how steep its
// sides are. `soft`: how far its sides reach in, as a part of its size. From far off a share of the ground is covered.
fn lump_on(plate: Plate, size: f32, share: f32, steep: f32, soft: f32, pixel: f32) -> Lump {
  let seen = smoothstep(0.42, 0.16, pixel / size);
  let dice = dice_of(plate.own);
  // The share may change a little within one plate. So what is about to be left out gets smaller first, and is never cut in two. A
  // share that changes much from one end of a plate to the other would leave thin points of it. Then tell that of the middle.
  let short = saturate(10 * (fract(plate.own * 17.3 + 0.13) - share) + 1);
  let is_there = step(short, 0.98);
  let from_rim = plate.edge - size * (0.03 + 0.17 * dice.x + 0.45 * short);
  let up = saturate(from_rim / (soft * size));
  let much = is_there * saturate(0.5 + from_rim / pixel);
  let line = is_there * band(from_rim, -0.4 * pixel, 0.9 * pixel, pixel) * smoothstep(9, 26, size / pixel);
  let hides = is_there * smoothstep(-0.16 * size, 0, from_rim);
  let leans = -steep * (1 - up) * plate.way;
  return Lump(mix(0.58 * saturate(share), much, seen), seen * leans, mix(0.7, up * (2 - up), seen), dice, line, seen * hides);
}

// Something soft that grows in cushions, close beside each other: moss, lichen, a tussock.
struct Cushion {
  leans: vec2f,
  // How high the spot lies on it, from 0 where two meet to 1, and three numbers from 0 to 1 that it has by chance.
  high: f32,
  dice: vec3f,
}

// `turn`: how often a print of 16 cushions fits into 96 m. `steep`: how steep it is at its rim.
fn cushion_at(at: vec2f, turn: vec2f, steep: f32, pixel: f32) -> Cushion {
  let size = 6 / length(turn);
  let seen = smoothstep(0.45, 0.15, pixel / size);
  let one = middle_at(at, NEAR, turn);
  let inward = one.xy / (0.66 * size);
  let far = min(dot(inward, inward), 1);
  return Cushion(seen * steep * inward * (0.5 + 0.5 * far), mix(0.55, 1 - far, seen), mix(vec3f(0.5), dice_of(one.z), seen));
}

// Leaves, twigs and trunks: long things that lie every way, each on a plate of its own.
struct Strewn {
  // Where the spot lies on it: along it from -1 to 1, and across it, in metres.
  along: f32,
  across: f32,
  // Which way it points and which way lies across it, and three numbers from 0 to 1 that it has by chance.
  way: vec2f,
  aside: vec2f,
  dice: vec3f,
  // How far it is to the edge of its plate, in metres. What reaches further lies under its neighbour there.
  edge: f32,
  // How long it is on each side of its middle, in metres.
  long: f32,
}

// `half`: how long it is on each side of its middle, in metres.
fn strewn_at(at: vec2f, round: f32, turn: vec2f, half: f32) -> Strewn {
  let plate = plate_at(at, round, turn);
  let middle = middle_at(at, round, turn);
  let angle = 6.2832 * fract(middle.z * 53.1);
  let way = vec2f(cos(angle), sin(angle));
  let aside = vec2f(-way.y, way.x);
  return Strewn(-dot(middle.xy, way) / half, -dot(middle.xy, aside), way, aside, dice_of(middle.z), plate.edge, half);
}

// The same for a thing that is no longer than its plate has room for. So it is never cut, and it costs one reading.
fn lying_at(at: vec2f, round: f32, turn: vec2f, half: f32) -> Strewn {
  let middle = middle_at(at, round, turn);
  let long = min(half, middle.w);
  let angle = 6.2832 * fract(middle.z * 53.1);
  let way = vec2f(cos(angle), sin(angle));
  let aside = vec2f(-way.y, way.x);
  return Strewn(-dot(middle.xy, way) / long, -dot(middle.xy, aside), way, aside, dice_of(middle.z), 1e3, long);
}

// Long thin strands, sixteen times as long as they are wide, along `turn`, whose numbers sixteen divides. How they lean, and
// how high they are.
fn strands(at: vec2f, turn: vec2f, pixel: f32) -> vec3f {
  let grid = vec2f(dot(turn, at) / 16, turn.x * at.y - turn.y * at.x) / NEAR;
  let one = print_at(RIDGES, grid, log2(pixel * (PRINT_WIDE / NEAR * length(turn))));
  return vec3f(one.y * vec2f(-turn.y, turn.x) / length(turn), 0.5 + 0.5 * one.z);
}

struct Tuft {
  much: f32,
  leans: vec2f,
  // How far out the spot lies, from 0 in the middle to 1 at the tip of the blade, and numbers by chance.
  out: f32,
  dice: vec3f,
  blade: f32,
  hides: f32,
}

// A tuft from above: blades that go out from its middle every way and bend over.
fn tuft_at(at: vec2f, turn: vec2f, widest: f32, many: f32, share: f32, pixel: f32) -> Tuft {
  let one = middle_at(at, NEAR, turn);
  let dice = dice_of(one.z);
  let is_there = step(dice.x, share);
  let half = min(widest, 1.15 * one.w);
  let away = -one.xy;
  let far = max(length(away), 1e-4);
  // The wind has bent them a little one way.
  let around = atan2(away.y, away.x) * 0.15915494 * many + 0.6 * far / half + 9 * dice.y;
  let nth = floor(around);
  let own = fract(0.618034 * nth + dice.z);
  let long = half * (0.45 + 0.55 * own);
  let out = far / long;
  // Each blade gets thinner towards its tip.
  let aside = abs(around - nth - 0.5) * 6.2832 / many * far;
  let wide = 3.1416 / many * long * 0.62 * out * (1 - out) * 2.2 + 0.0004;
  let seen = smoothstep(1.2, 0.5, pixel * many / (6.2832 * 0.5 * half));
  let one_blade = saturate(0.5 + (wide - aside) / pixel) * step(out, 1);
  // Where nobody can tell the blades apart, a spot has what they have there on average. They hide all that lies near the middle,
  // and less and less of it towards their tips. So a tuft is a soft dark bush there. With a sharp edge, light tips and the way
  // that blades rise from the middle it would look like a small crater.
  let mean = min(far / (0.725 * half), 1);
  let much = is_there * mix(1.36 * (1 - mean), max(one_blade, smoothstep(0.42, 0.2, out)), seen);
  let leans = away / far * mix(-0.8 * mean, 0.5 - 1.3 * out, seen);
  let hides = is_there * smoothstep(1.25 * half, 0.4 * half, far) * mix(0.3, 1, seen);
  return Tuft(saturate(much), leans, mix(0.6 * mean, saturate(out), seen), dice, mix(0.5, own, seen), hides);
}
