// What ground looks like close by that nobody has built on: ice, sand and rock. Each look has a size of its own in every
// picture, from 5 km across down to a hand. As a size grows too small for the pixels it goes over into its mean, and the
// next one is there by then. All of it follows from the place alone, and comes again after 6,144 m like all patterns here.

fn wild_at(look: u32, spot: Spot) -> Ground {
  switch look {
    case ICE: { return glacier(spot); }
    case DUNES: { return dunes(spot); }
    case BARE_ROCK: { return bare_rock(spot); }
    default: { return level(GROUND_COLOURS[look], 0, 1); }
  }
}

// The wind, and whatever flows, goes one way. These are the two axes along that way and across it. They are not as long as
// a metre, but the root of 5 times as short. So their numbers are whole, and a pattern told along them still comes again.
fn along_wind(at: vec2f) -> vec2f {
  return vec2f(2 * at.x + at.y, 2 * at.y - at.x);
}
const WIND_STEP = 2.2360680;

// How steep something is along the axes of the ground that is so steep along those of the wind.
fn off_wind(steep: vec2f) -> vec2f {
  return vec2f(2 * steep.x - steep.y, steep.x + 2 * steep.y);
}

// Hills so many metres across: how steep they are along both axes for each metre that they are high, and how high they are.
fn knolls(at: vec2f, size: f32, sort: f32, pixel: f32) -> vec3f {
  let one = hills(vec3f(at / size, 1.37 * sort + 0.21), pixel / size);
  return vec3f(one.xy / size, one.w);
}

// Ridges that the wind has cut, so many metres across and four times as long. The same three numbers.
fn wind_ridges(at: vec2f, size: f32, sort: f32, pixel: f32) -> vec3f {
  let grid = along_wind(at) / vec2f(4 * size, size);
  let one = mountains(vec3f(grid, 1.37 * sort + 0.21), pixel / size);
  return vec3f(off_wind(one.xy / vec2f(4 * size, size)), one.w);
}

// How far it is to where a field of hills is level with their middle, in metres. So a line can be drawn there.
fn to_line(field: vec3f) -> f32 {
  return field.z / max(length(field.xy), 1e-6);
}

// One plate of a ground that is broken into plates, such as clear ice, dry mud and bare rock.
struct Plate {
  // How far it is to the closest edge of the plate, in metres, and which way that lies.
  edge: f32,
  way: vec2f,
  // Which way the middle of the plate lies, and how far, in metres.
  middle: vec2f,
  // Three numbers from 0 to 1 that the plate has by chance, and those of the plate beyond that edge.
  dice: vec3f,
  next: vec3f,
}

// The plate at a place, where they are about so many metres across. That has to divide 6,144. It is worked out anew for each
// pixel, so its edges are sharp however near the eye is. It costs far more than a reading, so it is for close by alone.
fn plate_at(at: vec2f, size: f32, sort: i32) -> Plate {
  return plate_of(at, size, sort, 6144);
}

// The same for a pattern that comes again after so many metres.
fn plate_of(at: vec2f, size: f32, sort: i32, again: f32) -> Plate {
  let grid = at / size;
  let cell = floor(grid);
  let within = grid - cell;
  let round = again / size;
  var nearest = 9.0;
  var second = 9.0;
  var beyond = vec2f(1, 0);
  var plate = Plate(0, vec2f(0), vec2f(0), vec3f(0), vec3f(0));
  for (var nth = 0; nth < 9; nth += 1) {
    let step = vec2f(f32(nth % 3), f32(nth / 3)) - 1;
    let dice = in_plate(cell + step, round, sort);
    let way = step + 0.12 + 0.76 * dice.xy - within;
    let far = dot(way, way);
    if far < nearest {
      second = nearest;
      beyond = plate.middle;
      plate.next = plate.dice;
      nearest = far;
      plate.middle = way;
      plate.dice = dice;
    } else if far < second {
      second = far;
      beyond = way;
      plate.next = dice;
    }
  }
  // Halfway between the middles of two plates runs the edge between them.
  let apart = beyond - plate.middle;
  plate.way = apart / max(length(apart), 1e-4);
  plate.edge = 0.5 * dot(plate.middle + beyond, plate.way) * size;
  plate.middle *= size;
  return plate;
}

// Plates that are twice as long as they are wide, along a way that is told in whole steps.
fn long_plate_of(at: vec2f, way: vec2f, size: f32, sort: i32, again: f32) -> Plate {
  let along = way / length(way);
  let across = vec2f(-along.y, along.x);
  var plate = plate_of(vec2f(dot(way, at) / 2, dot(vec2f(-way.y, way.x), at)), size, sort, again / 2);
  // Back from that grid to metres.
  let stretch = length(way) * vec2f(0.5, 1);
  let steep = plate.way * stretch;
  let one = max(length(steep), 1e-4);
  plate.edge /= one;
  plate.way = (steep.x * along + steep.y * across) / one;
  plate.middle = plate.middle.x / stretch.x * along + plate.middle.y / stretch.y * across;
  return plate;
}

fn in_plate(cell: vec2f, round: f32, sort: i32) -> vec3f {
  return strewn(vec3i(vec2i(cell - round * floor(cell / round)), sort));
}

// What somebody sees in a gap that goes straight down, such as a crack in ice or in rock.
struct Gap {
  // How much of the pixel lies in it.
  much: f32,
  // How deep it is there, in metres, as the eye looks in at a slant.
  deep: f32,
  // How the wall leans that the eye comes to.
  leans: vec2f,
  // How much of the pixel lies on the line along its rim.
  rim: f32,
}

// Cracks that lie beside each other along the wind, each pointed at both ends. `apart` and `long` are told in steps of the
// wind and divide 6,144. `wide`: how wide the widest is, in metres. `open`: how far they are open there, from 0 to 1.
fn crevasses(at: vec2f, apart: f32, long: f32, wide: f32, open: f32, sort: i32, spot: Spot) -> Gap {
  let grid = along_wind(at) / vec2f(long, apart);
  let row = floor(grid.y);
  let rows = 6144 / apart;
  let shift = strewn(vec3i(i32(row - rows * floor(row / rows)), sort, 5)).xy;
  let along = grid.x + shift.x;
  let nth = floor(along);
  let many = 6144 / long;
  let dice = strewn(vec3i(i32(row - rows * floor(row / rows)), i32(nth - many * floor(nth / many)), sort));
  let within = 2 * (along - nth) - 1;
  // It is widest in its middle, and bends a little.
  let half = 0.5 * wide * open * max(dice.x - 0.25, 0) / 0.75 * pow(max(1 - within * within, 0), 0.8);
  let middle = 0.5 + 0.34 * (dice.y - 0.5) + 0.12 * (dice.z - 0.5) * within * within;
  let metres = apart / WIND_STEP;
  let across = (grid.y - row - middle) * metres;
  var gap = Gap(0, 0, vec2f(0), 0);
  let seen = 1 - lost(spot.pixel / metres);
  if half <= 0 || seen <= 0 { return gap; }
  let way = vec2f(-1, 2) / WIND_STEP;
  // Looking in, the eye goes this much further across the crack for each metre down.
  let leaning = dot(spot.further, way);
  let side = select(-1.0, 1.0, leaning >= 0);
  gap.much = seen * band(across, -half, half, spot.pixel);
  gap.deep = max(half - side * across, 0) / max(abs(leaning), 0.05);
  gap.leans = way * side * 1.7;
  let pen = max(1.3 * spot.pixel, 0.02);
  gap.rim = seen * band(abs(across), half - pen / 2, half + pen / 2, spot.pixel) * smoothstep(1.5, 5, 2 * half / spot.pixel);
  return gap;
}

// What the wind has cut into something soft: ridges upon ridges, each a quarter as large as those before. `most`: how many
// metres the largest are across. No more is read than the picture shows: three sizes, or four. Steep, and how high in metres.
fn wind_cut(at: vec2f, most: f32, steepness: f32, sort: f32, pixel: f32) -> vec3f {
  var sum = vec3f(0);
  var size = most;
  for (var nth = 0; nth < 7; nth += 1) {
    if size < 2 * pixel { break; }
    let seen = smoothstep(2, 5, size / pixel) * smoothstep(1500, 500, size / pixel);
    if seen > 0 {
      let one = wind_ridges(at + vec2f(0.37, 0.71) * f32(nth) * size, size, sort + f32(nth), pixel);
      // In some places the wind has cut deep, and in others it has left the snow smooth.
      let patchy = 0.15 + 1.1 * smoothstep(-0.25, 0.45, knolls(at, 5.333333 * size, sort + 0.5 + f32(nth), pixel).z);
      let high = seen * patchy * steepness * size;
      sum += vec3f(high * one.xy, high * (one.z - 0.3));
    }
    size *= 0.25;
  }
  return sum;
}

// How much more or less of a thing there is, for a line that no straight piece shows in. Three sizes of hills.
fn frayed(at: vec2f, size: f32, sort: f32, pixel: f32) -> f32 {
  return knolls(at, size, sort, pixel).z + 0.4 * knolls(at, size / 8, sort + 1, pixel).z
    + 0.12 * knolls(at, size / 64, sort + 2, pixel).z;
}

fn brook_like(at: vec2f, size: f32, sort: f32, pixel: f32) -> f32 {
  return knolls(at, size, sort, pixel).z + 0.3 * knolls(at, size / 8, sort + 0.4, pixel).z;
}

// How much of a pixel lies on a line that runs at a distance of 0, so many metres wide on each side.
fn line_in(far: f32, half: f32, pixel: f32) -> f32 {
  return saturate(0.5 + (half - far) / pixel) * min(1, 2 * half / pixel);
}

const SNOW = vec3f(0.5, 0.535, 0.575);
const OLD_ICE = vec3f(0.27, 0.4, 0.5);
const DEEP_ICE = vec3f(0.008, 0.06, 0.13);
const MELT = vec3f(0.05, 0.3, 0.36);
const DEEP_MELT = vec3f(0.008, 0.07, 0.17);

// Ice that flows and tears, with snow blown over it.
fn glacier(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = knolls(spot.at, 1024, 40, pixel);
  let wide = knolls(spot.at, 1024.0 / 3, 41, pixel);
  let lie = 0.6 * vast.z + 0.55 * wide.z;
  let cut = wind_cut(spot.at, 96, 0.13, 42, pixel);
  // Where the wind has swept the snow away the ice is bare and blue. Thin tongues of snow lie on it still.
  let fringe = frayed(spot.at, 128, 60, pixel);
  let tongues = wind_ridges(spot.at, 24, 64, pixel).z + 0.4 * wind_ridges(spot.at, 3, 65, pixel).z;
  let bare = smoothstep(0.0, 0.16, wide.z + 0.35 * vast.z + 0.16 * fringe - 0.3 * (tongues - 0.45));
  var leans = 12 * vast.xy + 9 * wide.xy + mix(1, 0.35, bare) * cut.xy;
  var colour = mix(SNOW, OLD_ICE, 0.8 * bare) * (1 + 0.1 * clamp(cut.z / (12 * pixel + 0.02), -1, 1));

  // Clear ice is broken into slabs, and one looks into it. Each crack goes down at a slant, so on one side of its line a
  // white veil stands in the ice. Air that froze in it is there as well, in clouds of white dots.
  if bare > 0.02 && pixel < 0.5 {
    let shows = bare * smoothstep(0.5, 0.1, pixel);
    let bends = 0.5 * vec2f(brook_like(spot.at, 8, 70, pixel), brook_like(spot.at, 8, 71, pixel));
    let slab = plate_at(spot.at + bends, 6, 72);
    let piece = plate_at(spot.at + 0.4 * bends.yx, 1.5, 73);
    colour *= 1 + shows * (0.3 * (slab.dice.z - 0.5) + 0.16 * (piece.dice.z - 0.5));
    let line = max(line_in(slab.edge, 0.035, pixel), 0.55 * line_in(piece.edge, 0.012, pixel) * step(0.45, piece.dice.x));
    let veil = 0.75 * exp(-slab.edge / 0.45) * step(0.35, dot(slab.way, vec2f(0.8, 0.6)))
      + 0.5 * exp(-piece.edge / 0.14) * step(0.5, dot(piece.way, vec2f(-0.6, 0.8))) * step(0.45, piece.dice.x);
    colour = mix(colour, SNOW * 1.2, shows * max(0.85 * line, 0.7 * saturate(veil)));
    if pixel < 0.012 {
      let clouds = smoothstep(0.0, 0.5, knolls(spot.at, 0.75, 74, pixel).z);
      let air = plate_at(spot.at + 0.06 * spot.further, 0.046875, 75);
      let small = plate_at(spot.at + 0.02 * spot.further, 0.015625, 76);
      let dots = saturate(0.5 + (0.006 * air.dice.z - length(air.middle)) / pixel) * step(1 - 0.7 * clouds, air.dice.x)
        + saturate(0.5 + (0.0022 * small.dice.z - length(small.middle)) / pixel) * step(1 - 0.8 * clouds, small.dice.x);
      colour = mix(colour, SNOW * 1.4, 0.8 * saturate(dots) * bare * smoothstep(0.012, 0.003, pixel));
    }
  }
  // Close by, snow is a skin of grains, and here and there one of them throws the light back.
  if pixel < 0.02 && bare < 0.98 {
    let grain = plate_at(spot.at, 0.0234375, 77);
    let near = (1 - bare) * smoothstep(0.02, 0.004, pixel);
    colour *= 1 + near * (0.14 * (grain.dice.z - 0.5) - 0.12 * smoothstep(0.003, 0.0, grain.edge));
    colour += near * vec3f(0.5) * step(0.95, grain.dice.x) * smoothstep(0.004, 0.002, length(grain.middle));
  }

  // Water from the thaw stands in the hollows, and brooks run between them.
  let brook = knolls(spot.at, 256, 44, pixel);
  let lake = -lie - 0.3 + 0.05 * fringe;
  let steep = max(length(0.6 * vast.xy + 0.55 * wide.xy), 0.0004);
  let from_shore = lake / steep;
  let wet = saturate(0.5 + from_shore / pixel);
  let to_brook = (brook.z + 0.1 * fringe) / max(length(brook.xy), 0.0015);
  let flows = smoothstep(0.1, -0.12, lie);
  let runs = band(to_brook, -2.4 * flows, 2.4 * flows, pixel) * (1 - lost(pixel / 40));

  // Ice tears unevenly, so no edge of a crack is straight.
  let jags = vec2f(knolls(spot.at, 16, 80, pixel).z, knolls(spot.at, 16, 81, pixel).z)
    + 0.22 * vec2f(knolls(spot.at, 3, 82, pixel).z, knolls(spot.at, 3, 83, pixel).z)
    + 0.05 * vec2f(knolls(spot.at, 0.5, 84, pixel).z, knolls(spot.at, 0.5, 85, pixel).z);
  let bent = spot.at + vec2f(40, 26) * wide.z + 22 * vec2f(brook.z, -brook.z) + 2.6 * jags;
  let torn = smoothstep(-0.1, 0.22, brook.z + 0.4 * vast.z);
  let great = crevasses(bent, 192, 1536, 24, torn, 45, spot);
  let middle = crevasses(bent, 48, 384, 6, smoothstep(-0.1, 0.35, vast.z - 0.5 * brook.z), 46, spot);
  colour = in_gap(colour, middle, 2.5);
  colour = in_gap(colour, great, 9);
  leans = mix(leans, middle.leans, middle.much);
  leans = mix(leans, great.leans, great.much);
  var ink = max(great.rim, 0.8 * middle.rim);
  if pixel < 0.12 {
    let small = crevasses(bent, 8, 64, 0.7, smoothstep(0.1, 0.5, knolls(spot.at, 48, 86, pixel).z), 47, spot);
    colour = in_gap(colour, small, 1);
    leans = mix(leans, small.leans, small.much);
    ink = max(ink, 0.6 * small.rim);
  }

  let water = max(wet, runs);
  let depth = max(smoothstep(0, 90, from_shore), 0.2 * runs);
  colour = mix(colour, mix(MELT, DEEP_MELT, depth), water);
  leans *= 1 - water;
  let shore = max(band(from_shore, -1.4 * pixel, 0, pixel), runs * 0);
  ink = max(ink * (1 - water), 0.55 * shore * smoothstep(16, 4, pixel));
  return Ground(colour, 0.3, 1, leans, ink);
}

// The wall of a crack in ice is white at the top, and goes over into blue and into the dark.
fn in_gap(colour: vec3f, gap: Gap, clear: f32) -> vec3f {
  let far = 1 - exp(-gap.deep / clear);
  // Each year has left its layer, thick or thin.
  let years = gap.deep * 9 / clear + 1.7 * sin(gap.deep * 2.3 / clear) + 0.6 * sin(gap.deep * 31 / clear);
  let layers = 1 + 0.2 * sin(6.2832 * years) * exp(-1.5 * gap.deep / clear);
  let light = vec3f(0.12, 0.46, 0.6);
  let blue = vec3f(0.02, 0.2, 0.42);
  let wall = mix(mix(mix(SNOW, light, smoothstep(0, 0.22, far)), blue, smoothstep(0.18, 0.6, far)), DEEP_ICE, smoothstep(0.55, 0.98, far));
  return mix(colour, wall * layers, gap.much);
}

// Many waves that go nearly the same way are one wave, whose crests bend, fork and end, as those of sand do.
struct Crests {
  // Where the spot lies between the last crest and the next, from 0 to 1.
  phase: f32,
  // The way that the wave goes there, and how much of a wave there is to a metre.
  way: vec2f,
  many: f32,
  // How strong the wave is there. It is 1 or so where it is whole, and 0 where a crest ends.
  strong: f32,
}

// `apart`: how far it is from one crest to the next, in metres. `turned`: the way of the wind that made it, in radians from
// the first axis of the ground, and `spread`: how much the ways differ that it is made of. Both are the same everywhere, or
// the pattern would not come again. Tricard and others call it phasor noise.
fn crests(at: vec2f, apart: f32, turned: f32, spread: f32, sort: i32) -> Crests {
  var sum = vec2f(0);
  var right = vec2f(0);
  var up = vec2f(0);
  for (var nth = 0; nth < 7; nth += 1) {
    let dice = strewn(vec3i(nth, sort, 91));
    let turn = turned + spread * (2 * dice.x - 1);
    let steps = round(6144 / apart * (0.82 + 0.36 * dice.y) * vec2f(cos(turn), sin(turn)));
    let round_it = 6.2831853 * (fract(steps.x * (at.x / 6144)) + fract(steps.y * (at.y / 6144)) + dice.z);
    let wave = vec2f(cos(round_it), sin(round_it));
    sum += wave;
    right += steps.x * vec2f(-wave.y, wave.x);
    up += steps.y * vec2f(-wave.y, wave.x);
  }
  let strong = max(dot(sum, sum), 1e-4);
  let steep = vec2f(sum.x * right.y - sum.y * right.x, sum.x * up.y - sum.y * up.x) / (strong * 6144);
  let many = max(length(steep), 1e-6);
  return Crests(atan2(sum.y, sum.x) / 6.2831853 + 0.5, steep / many, many, sqrt(strong) / 2.6);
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

// `rough`: how steep it is behind a crest.
fn dune_at(wave: Crests, rough: f32, pixel: f32) -> Dune {
  let fine = wave.many * pixel;
  let seen = smoothstep(0.35, 0.12, fine);
  // The weaker the wave, the lower is its crest, and the less lies behind it. So each crest runs out in a point.
  let strong = saturate(wave.strong - 0.12);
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

const DUNE_SAND = vec3f(0.44, 0.305, 0.175);
const PALE_SAND = vec3f(0.5, 0.385, 0.255);
const RED_SAND = vec3f(0.4, 0.232, 0.12);
const DESERT_FLOOR = vec3f(0.3, 0.235, 0.17);
// The wind that lays sand comes from the upper left, as the light of most hours does. So the steep sides lie in shade.
const SAND_WIND = -0.4636476;

// A sea of dunes, with bare floor between them.
fn dunes(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = knolls(spot.at, 1024, 100, pixel);
  let wide = knolls(spot.at, 1024.0 / 3, 101, pixel);
  let patchy = knolls(spot.at, 128, 111, pixel);
  // Here the sand lies deep, and there it is nearly all blown away.
  let deep = smoothstep(-0.6, 0.0, vast.z + 0.35 * wide.z);
  // No crest is as smooth as a wave: the sand slips where it is too steep.
  let slips = 9 * vec2f(patchy.z, knolls(spot.at, 128, 112, pixel).z)
    + 1.2 * vec2f(knolls(spot.at, 16, 113, pixel).z, knolls(spot.at, 16, 114, pixel).z);
  var great = crests(spot.at + slips, 340, SAND_WIND, 0.42, 102);
  great.strong *= 0.35 + 0.65 * deep;
  let dune = dune_at(great, 0.78, pixel);
  let open_sand = 1 - dune.steep;
  let on_back = open_sand * smoothstep(0.02, 0.3, dune.high);
  var leans = dune.leans;
  var ink = 0.9 * dune.crest;
  var colour = mix(DUNE_SAND, PALE_SAND, smoothstep(-0.4, 0.6, wide.z + 0.5 * vast.z));
  colour = mix(colour, RED_SAND, 0.6 * smoothstep(0.0, 0.7, -vast.z + 0.3 * wide.z));
  // Between two dunes the floor of the desert shows, with its stones.
  let floor_shows = open_sand * smoothstep(0.2, 0.03, dune.high + 0.12 * patchy.z);
  colour = mix(colour, DESERT_FLOOR, 0.7 * floor_shows);

  // Smaller dunes ride up the backs of the great ones, and still smaller ones on those.
  if pixel < 28 {
    var middle = crests(spot.at + slips, 92, SAND_WIND + 0.35, 0.5, 115);
    middle.strong *= 0.8 * on_back * (0.55 + 0.9 * patchy.z);
    let one = dune_at(middle, 0.62, pixel);
    leans += one.leans;
    ink = max(ink, 0.7 * one.crest);
    colour *= 1 + 0.12 * (one.high - 0.35);
  }
  if pixel < 7 {
    var small = crests(spot.at + 0.5 * slips, 19, SAND_WIND - 0.25, 0.5, 103);
    small.strong *= open_sand * (0.55 + 0.6 * knolls(spot.at, 64, 116, pixel).z);
    let one = dune_at(small, 0.5, pixel);
    leans += one.leans;
    ink = max(ink, 0.5 * one.crest);
    colour *= 1 + 0.12 * (one.high - 0.35);
  }
  // Coarse sand lies in waves of a few steps.
  if pixel < 1 {
    let bent = spot.at + 0.35 * vec2f(knolls(spot.at, 4, 117, pixel).z, knolls(spot.at, 4, 118, pixel).z);
    var coarse = crests(bent, 2.6, SAND_WIND + 0.2, 0.4, 104);
    coarse.strong *= open_sand * saturate(0.3 + knolls(spot.at, 32, 105, pixel).z + 0.4 * floor_shows);
    let one = dune_at(coarse, 0.42, pixel);
    leans += one.leans;
    colour *= 1 + 0.16 * (one.high - 0.35);
  }
  // Sand slides down behind a crest in long tongues.
  if dune.steep > 0 && pixel < 1.5 {
    let grid = vec2f(2 * spot.at.x - spot.at.y, spot.at.x + 2 * spot.at.y) / vec2f(24, 3);
    let one = mountains(vec3f(grid, 14.7), pixel / 3);
    let steep = one.xy / vec2f(24, 3);
    leans += dune.steep * 0.4 * vec2f(2 * steep.x + steep.y, 2 * steep.y - steep.x);
    colour *= 1 + 0.32 * dune.steep * (one.w - 0.4);
  }
  // The wind has combed all of it into ripples as wide as a hand.
  if pixel < 0.04 {
    let bent = spot.at + 0.06 * vec2f(knolls(spot.at, 1, 107, pixel).z, knolls(spot.at, 1, 119, pixel).z)
      + 0.012 * vec2f(knolls(spot.at, 0.125, 120, pixel).z, knolls(spot.at, 0.125, 121, pixel).z);
    var ripple = crests(bent, 0.13, SAND_WIND, 0.26, 108);
    ripple.strong *= mix(1.1, 0.15, dune.steep) * (0.85 + 0.4 * knolls(spot.at, 2, 109, pixel).z);
    let one = dune_at(ripple, 0.5, pixel);
    leans += one.leans;
    colour *= 1 + 0.2 * (one.high - 0.35);
  }
  // Close by there are grains: most of them amber, some clear, a few black.
  if pixel < 0.004 {
    let near = smoothstep(0.004, 0.0012, pixel);
    let grain = plate_of(spot.close, 0.0029296875, 110, 6);
    colour *= 1 + near * (0.4 * (grain.dice.z - 0.5) - 0.3 * smoothstep(0.0005, 0.0, grain.edge));
    colour = mix(colour, vec3f(0.07, 0.055, 0.05), 0.6 * near * step(0.975, grain.dice.x));
    colour = mix(colour, vec3f(0.72, 0.64, 0.52), 0.6 * near * step(grain.dice.x, 0.08));
    leans += near * 0.35 * grain.middle / 0.0029296875;
  }
  return Ground(colour, 0, 1, leans, ink);
}

// One block of a rock that is split into blocks, and how it stands against the next one.
struct Block {
  leans: vec2f,
  // How far up it stands, from 0 to 1.
  high: f32,
  // A number from 0 to 1 that the block has by chance.
  chance: f32,
  // How much of the pixel lies in the split beside it, and how much on the line of its edge.
  split: f32,
  line: f32,
}
const NO_BLOCK = Block(vec2f(0), 0.5, 0.5, 0, 0);

// `size`: how many metres a block is across. `steep`: how far its top leans at most. `apart`: how wide the splits are at
// most, in metres.
fn block_of(plate: Plate, size: f32, steep: f32, apart: f32, pixel: f32) -> Block {
  let seen = smoothstep(0.3, 0.1, pixel / size);
  // The higher block breaks off to the lower one, over a strip that is as wide as the step is high.
  let step = plate.dice.z - plate.next.z;
  let much = smoothstep(0.05, 0.4, abs(step));
  let worn = size * (0.012 + 0.07 * abs(step));
  let near = much * smoothstep(worn, 0.4 * worn, plate.edge);
  let top = steep * (2 * plate.dice.xy - 1);
  let falls = plate.way * sign(step) * select(0.35, 1.2, step > 0);
  // Some splits stand open, and most are shut.
  let half = 0.5 * apart * smoothstep(0.55, 1.3, plate.dice.x + plate.next.x);
  let split = saturate(0.5 + (half - plate.edge) / pixel) * min(1, 2 * half / pixel);
  let line = saturate(0.5 + (0.7 * pixel - plate.edge) / pixel) * much;
  return Block(seen * mix(top, falls, near), mix(0.5, plate.dice.z, seen), mix(0.5, plate.dice.y, seen), seen * split, seen * line);
}

const GREY_ROCK = vec3f(0.29, 0.275, 0.255);
const WARM_ROCK = vec3f(0.4, 0.28, 0.185);
const PALE_ROCK = vec3f(0.46, 0.4, 0.32);
const RUBBLE = vec3f(0.33, 0.275, 0.215);
const LICHEN = vec3f(0.31, 0.33, 0.2);
const OLD_LICHEN = vec3f(0.42, 0.27, 0.07);

// Bare rock. It is laid in beds, and the edge of each bed is a ledge that runs along the hill at one height. The beds are
// split into blocks, those into slabs, and lichen grows on what has lain there for long.
fn bare_rock(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = knolls(spot.at, 1024, 130, pixel);
  let wide = knolls(spot.at, 256, 131, pixel);
  let fine = knolls(spot.at, 64, 132, pixel);
  let finer = knolls(spot.at, 16, 133, pixel);
  let finest = knolls(spot.at, 2, 134, pixel);
  // From far off only the great shapes count.
  let near = smoothstep(9, 3, pixel);
  // The land in rough: how high it is in metres, and how steep.
  var steep = 105 * vast.xy + 46 * wide.xy + near * (7 * fine.xy + 0.7 * finer.xy);
  var high = 105 * vast.z + 46 * wide.z + near * (7 * fine.z + 0.7 * finer.z);
  let bent = spot.at + 28 * finer.xy + 0.35 * finest.xy;
  var great = NO_BLOCK;
  if pixel < 6 { great = block_of(plate_at(bent, 24, 137), 24, 0.1, 0.8, pixel); }
  var small = NO_BLOCK;
  if pixel < 0.8 { small = block_of(long_plate_of(bent, vec2f(2, 1), 6, 138, 6144), 4, 0.17, 0.1, pixel); }
  var chips = NO_BLOCK;
  if pixel < 0.07 { chips = block_of(long_plate_of(bent, vec2f(-1, 2), 0.75, 139, 6144), 0.5, 0.22, 0.012, pixel); }
  high += 5 * (great.high - 0.5) + 0.8 * (small.high - 0.5);

  // Every fourth bed is a hard one, whose ledge stands out from far off.
  let climbs = max(length(steep), 1e-5);
  let down = -steep / climbs;
  let hard = ledge_at(high / 44, 0.2, climbs * pixel / 44);
  let soft_one = ledge_at(high / 11, 0.16, climbs * pixel / 11);
  let kind = strewn(vec3i(i32(floor(high / 44)), 135, 3));
  let layer = strewn(vec3i(i32(floor(high / 11)), 136, 3));
  let on_ledge = max(hard.on, soft_one.on);
  let edge = max(hard.edge, 0.8 * soft_one.edge);
  var colour = mix(GREY_ROCK, WARM_ROCK, smoothstep(-0.3, 0.4, 0.8 * wide.z + 1.1 * (kind.y - 0.5)));
  colour = mix(colour, PALE_ROCK, 0.75 * step(0.6, kind.z) + 0.25 * (layer.x - 0.5) * near);
  // The faces of rock have each their own tone, and thin layers show in the wall of a ledge.
  let tone = 1 + 0.2 * (great.chance - 0.5) + 0.2 * (small.chance - 0.5) + 0.14 * (chips.chance - 0.5);
  let thin = 0.9 + 0.2 * smoothstep(-0.3, 0.3, sin(high * 5.1 + 2.3 * sin(high * 1.7)));
  colour *= mix(tone, thin, on_ledge);
  // Below each ledge lie the pieces that fell from it.
  let fallen = near * (1 - on_ledge) * smoothstep(0.25, 0.6, soft_one.under + 0.35 * finer.z - 0.1);
  colour = mix(colour, RUBBLE, 0.6 * fallen);
  // Lichen grows in rings, on what stands high and dry.
  if pixel < 0.25 {
    let spots = knolls(spot.at, 0.75, 140, pixel);
    let grows = 0.5 * finest.z + spots.z + 0.7 * (small.high - 0.5) - 0.42;
    let seen = smoothstep(0.25, 0.08, pixel) * (1 - on_ledge) * (1 - fallen);
    let patch_of = seen * smoothstep(0, 0.05 + pixel, grows);
    let ring = smoothstep(0.0, 0.03, grows) * smoothstep(0.12, 0.05, grows);
    colour = mix(colour, mix(LICHEN, OLD_LICHEN, step(0.55, small.chance)) * (0.9 + 0.35 * ring), 0.62 * patch_of);
  }
  var leans = mix((1 - on_ledge) * (great.leans + small.leans + chips.leans) - 0.35 * steep, 1.25 * down, on_ledge);
  // Its skin is rough, and close by one sees the crystals: rose and white, grey and clear, and black ones that shine.
  if pixel < 0.05 {
    let rough = knolls(spot.at, 0.1875, 141, pixel);
    leans += 0.035 * smoothstep(0.05, 0.01, pixel) * rough.xy;
    colour *= 1 + 0.12 * rough.z;
  }
  if pixel < 0.006 {
    let shows = smoothstep(0.006, 0.002, pixel);
    let one = plate_of(spot.close + 0.004 * finest.xy, 0.01171875, 142, 6);
    let sort = one.dice.x;
    var crystal = mix(vec3f(0.44, 0.31, 0.24), vec3f(0.5, 0.46, 0.41), step(0.38, sort));
    crystal = mix(crystal, vec3f(0.24, 0.235, 0.24), step(0.66, sort));
    crystal = mix(crystal, vec3f(0.045, 0.045, 0.05), step(0.9, sort));
    colour = mix(colour, crystal * (0.85 + 0.3 * one.dice.z), 0.6 * shows);
    leans += shows * 0.3 * (one.dice.yz - 0.5);
  }
  let split = max(max(great.split, small.split), chips.split);
  colour = mix(colour, vec3f(0.045, 0.04, 0.045), 0.9 * split);
  let ink = max(0.9 * edge, (1 - on_ledge) * max(0.75 * great.line, max(0.55 * small.line, 0.4 * chips.line)));
  return Ground(colour, 0, 1, leans, ink);
}

struct Ledge {
  // How much of the pixel lies on the wall of the ledge, and on the line of its upper edge.
  on: f32,
  edge: f32,
  // How close under a ledge the spot lies, from 0 to 1.
  under: f32,
}

// `beds`: how high the spot lies, told in beds. `wall`: how much of a bed its wall is high. `fine`: how much of a bed a pixel
// climbs.
fn ledge_at(beds: f32, wall: f32, fine: f32) -> Ledge {
  let within = fract(beds);
  let shows = 1 - lost(2 * fine);
  let edge = band(within, wall - 0.8 * fine, wall + 0.6 * fine, fine) * (1 - lost(3 * fine));
  return Ledge(shows * band(within, 0, wall, fine), edge, shows * within);
}
