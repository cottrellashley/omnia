// Reads the flat patterns that `prints.wgsl` has worked out. A shader that uses them binds the prints as `prints`, those of
// the plates as `plates`, and `round_again`, a sampler that begins again at the far side of them.
//
// Each is told a place in metres, after how many metres the ground begins again there, and how the print lies on it. `turn`
// says how often the print fits into that length, along its first side and across. Both are whole numbers, so the pattern
// closes where the ground begins again. A pair such as 4 and 1 lays it down a little turned, so that two prints on one
// ground never lie the same way. `pixel` is how wide a pixel is, in metres.

const FEW_HILLS = 0;
const MANY_HILLS = 1;
const RIDGES = 2;
const FEW_WAVES = 3;
const MANY_WAVES = 4;

const PRINT_WIDE = 512.0;
// Where a pixel of a print is wider than this many pixels of the picture, as a power of 2, it is no longer the chip that
// works out what lies between two of them. It tells only 256 places there, and each would show as a step.
const TOO_WIDE = -4.0;

fn print_at(which: i32, at: vec2f, fine: f32) -> vec4f {
  if fine > TOO_WIDE { return textureSampleLevel(prints, round_again, at, which, fine); }
  let place = at * PRINT_WIDE - 0.5;
  let first = floor(place);
  let within = place - first;
  let low = vec2i(first) & vec2i(511);
  let high = (low + 1) & vec2i(511);
  let below = mix(textureLoad(prints, low, which, 0), textureLoad(prints, vec2i(high.x, low.y), which, 0), within.x);
  let above = mix(textureLoad(prints, vec2i(low.x, high.y), which, 0), textureLoad(prints, high, which, 0), within.x);
  return mix(below, above, within.y);
}

fn turned_to(at: vec2f, turn: vec2f) -> vec2f {
  return vec2f(turn.x * at.x - turn.y * at.y, turn.y * at.x + turn.x * at.y);
}

fn turned_back(way: vec2f, turn: vec2f) -> vec2f {
  return vec2f(turn.x * way.x + turn.y * way.y, turn.x * way.y - turn.y * way.x);
}

// Soft hills: how steep they are along the two axes of the ground for each metre that they are high, how high they are, from
// about -1 to 1, and how high other hills are there. There are 6 of them to a print, and 24.
fn few_hills(at: vec2f, round: f32, turn: vec2f, pixel: f32) -> vec4f {
  return hills_at(FEW_HILLS, 6, at, round, turn, pixel);
}

fn many_hills(at: vec2f, round: f32, turn: vec2f, pixel: f32) -> vec4f {
  return hills_at(MANY_HILLS, 24, at, round, turn, pixel);
}

fn hills_at(which: i32, many: f32, at: vec2f, round: f32, turn: vec2f, pixel: f32) -> vec4f {
  return hills_of(print_at(which, turned_to(at, turn) / round, log2(pixel * (PRINT_WIDE / round * length(turn)))), many, round, turn);
}

// The hills that such a place of the print holds.
fn hills_of(one: vec4f, many: f32, round: f32, turn: vec2f) -> vec4f {
  return vec4f(turned_back(one.xy, turn) * (4 * many / round), one.zw);
}

// Ridges that branch and run every way, 12 to a print. Steep, how high they are, from 0 to about 1, and how high other hills
// are there. Turned upside down they are ravines.
fn few_ridges(at: vec2f, round: f32, turn: vec2f, pixel: f32) -> vec4f {
  return ridges_of(print_at(RIDGES, turned_to(at, turn) / round, log2(pixel * (PRINT_WIDE / round * length(turn)))), round, turn);
}

fn ridges_of(one: vec4f, round: f32, turn: vec2f) -> vec4f {
  return vec4f(turned_back(one.xy, turn) * (8 * 12 / round), 0.5 + 0.5 * one.z, one.w);
}

// The same ridges, but four times as long as they are wide. They run along `turn`, whose numbers four divides.
fn long_ridges(at: vec2f, round: f32, turn: vec2f, pixel: f32) -> vec4f {
  let grid = vec2f(dot(turn, at) / 4, turn.x * at.y - turn.y * at.x) / round;
  let one = print_at(RIDGES, grid, log2(pixel * (PRINT_WIDE / round * length(turn))));
  let steep = one.x / 4 * turn + one.y * vec2f(-turn.y, turn.x);
  return vec4f(steep * (8 * 12 / round), 0.5 + 0.5 * one.z, one.w);
}

// One wave, whose crests bend, fork and end.
struct Crests {
  // Where the spot lies between the last crest and the next, from 0 to 1.
  phase: f32,
  // How strong the wave is there. It is about 1 where it is whole, and 0 where a crest ends or none can be seen.
  strong: f32,
  // The way that the wave goes there, and how much of a wave there is to a metre.
  way: vec2f,
  many: f32,
}

// There are 18 crests to a print, and 72.
fn few_waves(at: vec2f, round: f32, turn: vec2f, pixel: f32) -> Crests {
  return waves_at(FEW_WAVES, 18, at, round, turn, pixel);
}

fn many_waves(at: vec2f, round: f32, turn: vec2f, pixel: f32) -> Crests {
  return waves_at(MANY_WAVES, 72, at, round, turn, pixel);
}

fn waves_at(which: i32, many: f32, at: vec2f, round: f32, turn: vec2f, pixel: f32) -> Crests {
  return waves_of(print_at(which, turned_to(at, turn) / round, log2(pixel * (PRINT_WIDE / round * length(turn)))), many, round, turn);
}

// The wave that such a place of the print holds.
fn waves_of(one: vec4f, many: f32, round: f32, turn: vec2f) -> Crests {
  let way = turned_back(one.zw, turn);
  let long = max(length(way), 1e-4);
  return Crests(atan2(one.y, one.x) * 0.15915494 + 0.5, 1.84 * length(one.xy), way / long, 2 * many / round * long);
}

// One plate of a ground that is broken into plates, such as clear ice, dry mud and bare rock. There are 16 to a print.
struct Plate {
  // How far it is to the closest edge of the plate, in metres, and which way that lies.
  edge: f32,
  way: vec2f,
  // A number from 0 to 1 that the plate has by chance, and that of the plate beyond the edge.
  own: f32,
  next: f32,
  // Which way the middle of the plate lies and how far, in metres.
  middle: vec2f,
}

// A pixel of the print holds the line of its closest edge. So the edge is sharp and straight however near the eye is.
fn plate_at(at: vec2f, round: f32, turn: vec2f) -> Plate {
  return plate_of(plate_on(turned_to(at, turn) * (PRINT_WIDE / round)), round, turn);
}

// A plate of the print as it lies on the ground.
fn plate_of(one: Plate, round: f32, turn: vec2f) -> Plate {
  let wide = round / (16 * length(turn));
  return Plate(one.edge * wide, turned_back(one.way, turn) / length(turn), one.own, one.next, turned_back(one.middle, turn) * (wide / length(turn)));
}

// Plates that are twice as long as they are wide. They lie along `turn`, whose numbers two divides.
fn long_plate_at(at: vec2f, round: f32, turn: vec2f) -> Plate {
  let one = plate_on(vec2f(dot(turn, at) / 2, turn.x * at.y - turn.y * at.x) * (PRINT_WIDE / round));
  let steep = one.way.x / 2 * turn + one.way.y * vec2f(-turn.y, turn.x);
  let long = length(steep);
  let middle = (2 * one.middle.x * turn + one.middle.y * vec2f(-turn.y, turn.x)) * (round / (16 * dot(turn, turn)));
  return Plate(one.edge * round / (16 * long), steep / long, one.own, one.next, middle);
}

fn plate_on(place: vec2f) -> Plate {
  let pixel = floor(place);
  let within = place - pixel - 0.5;
  let which = vec2i(pixel) & vec2i(511);
  let lies = textureLoad(plates, which, 0, 0);
  let mine = textureLoad(plates, which, 1, 0);
  let edge = lies.x - dot(lies.yz, within) * (16 / PRINT_WIDE);
  // The spot may lie a little beyond the line, and then it is in the next plate. Nobody knows the middle of that one here, but
  // so close to an edge nothing stands on a plate.
  let middle = mine.xy - within * (16 / PRINT_WIDE);
  if edge < 0 { return Plate(-edge, -lies.yz, lies.w, mine.z, middle); }
  return Plate(edge, lies.yz, mine.z, lies.w, middle);
}

// The same plate as `plate_at` tells, for one that fills much of the picture. A pixel of the print holds one edge, so where
// two edges of a plate are as close, `plate_at` changes from one to the other in steps. This weighs the edges that the four
// pixels round the spot hold, and takes the closest. It reads more, so it does that only where one would see the steps.
fn whole_plate_at(at: vec2f, round: f32, turn: vec2f, pixel: f32) -> Plate {
  let place = turned_to(at, turn) * (PRINT_WIDE / round);
  var one = plate_on(place);
  if pixel * length(turn) * (PRINT_WIDE / round) < 0.4 {
    let first = floor(place - 0.5);
    for (var nth = 0; nth < 4; nth++) {
      let pixel_of = first + vec2f(f32(nth & 1), f32(nth >> 1));
      let which = vec2i(pixel_of) & vec2i(511);
      let lies = textureLoad(plates, which, 0, 0);
      let own = textureLoad(plates, which, 1, 0).z;
      let edge = lies.x - dot(lies.yz, place - pixel_of - 0.5) * (16 / PRINT_WIDE);
      let is_beyond = edge < 0;
      // Only what is told of the same plate counts.
      if select(own, lies.w, is_beyond) == one.own && abs(edge) < one.edge {
        one = Plate(abs(edge), select(lies.yz, -lies.yz, is_beyond), one.own, select(lies.w, own, is_beyond), one.middle);
      }
    }
  }
  return plate_of(one, round, turn);
}

// Small plates, such as grains, of which the eye sees many prints at once. `many` says how often the print fits into 96 m
// along each side, and is a power of 2. Each lay of the print gives its plates other numbers. So nobody sees it come again.
fn grain_at(at: vec2f, many: f32) -> Plate {
  let place = at * (PRINT_WIDE * many / 96);
  let one = plate_on(place);
  // The whole plate belongs to the lay that holds its middle.
  let pixel = floor(place);
  let middle = pixel + 0.5 + textureLoad(plates, vec2i(pixel) & vec2i(511), 1, 0).xy * (PRINT_WIDE / 16);
  let lay = vec2i(floor(middle / PRINT_WIDE)) & vec2i(i32(many) - 1);
  let other = textureLoad(plates, (lay * vec2i(37, 59) + vec2i(11, 5)) & vec2i(511), 1, 0).z;
  return Plate(one.edge * (6 / many), one.way, fract(one.own + other), one.next, one.middle * (6 / many));
}

// Which way the middle of a plate lies from here and how far, in metres. Then the number of the plate, and how much room there
// is round its middle, in metres. Whatever reaches no further than that from the middle is never cut by the next plate.
fn middle_at(at: vec2f, round: f32, turn: vec2f) -> vec4f {
  return middle_from(turned_to(at, turn) * (PRINT_WIDE / round), round, turn);
}

// The same for a place that is told in pixels of the print.
fn middle_from(place: vec2f, round: f32, turn: vec2f) -> vec4f {
  let pixel = floor(place);
  let one = textureLoad(plates, vec2i(pixel) & vec2i(511), 1, 0);
  let way = one.xy - (place - pixel - 0.5) * (16 / PRINT_WIDE);
  return vec4f(turned_back(way, turn) * (round / (16 * dot(turn, turn))), one.z, one.w * (round / (16 * length(turn))));
}

// More numbers of a plate, out of its first.
fn dice_of(own: f32) -> vec3f {
  return fract(own * vec3f(7.3, 37.7, 91.3));
}
