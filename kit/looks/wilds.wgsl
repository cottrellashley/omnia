// What ground looks like close by that nobody has built on: ice, sand and rock. Each look has a size of its own in every
// picture, from 5 km across down to a hand. As a size grows too small for the pixels it goes over into its mean, and the
// next one is there by then. All of it follows from the place alone, and comes again after 6,144 m like all patterns here.
//
// They are made of the prints that `printed.wgsl` in the kit reads. One reading of a print costs little, and working the
// same pattern out for each pixel costs a hundred times as much.

fn wild_at(look: u32, spot: Spot) -> Ground {
  switch look {
    case ICE: { return glacier(spot); }
    case DUNES: { return dunes(spot); }
    case BARE_ROCK: { return bare_rock(spot); }
    default: { return level(GROUND_COLOURS[look], 0, 1); }
  }
}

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
// wind, and each is 3 times a power of 2, as 6,144 is. `wide`: how wide the widest is, in metres. `open`: how far they are
// open there, from 0 to 1.
fn crevasses(at: vec2f, apart: f32, long: f32, wide: f32, open: f32, spot: Spot) -> Gap {
  let grid = along_wind(at) / vec2f(long, apart);
  let row = floor(grid.y);
  // So many rows, and so many cracks in one, come before the ground begins again.
  let again = vec2i(vec2f(6144 / long, 6144 / apart)) - 1;
  let along = grid.x + thrown(vec2i(3, i32(row) & again.y)).x;
  let nth = floor(along);
  let dice = thrown(vec2i(i32(nth), i32(row)) & again);
  let within = 2 * (along - nth) - 1;
  // It is widest in its middle, and bends a little.
  let from_ends = max(1 - within * within, 0);
  let half = 0.5 * wide * open * max(dice.x - 0.25, 0) / 0.75 * from_ends * (1.5 - 0.5 * from_ends);
  let middle = 0.5 + 0.34 * (dice.y - 0.5) + 0.12 * (dice.z - 0.5) * within * within;
  let metres = apart / WIND_STEP;
  let across = (grid.y - row - middle) * metres;
  var gap = Gap(0, 0, vec2f(0), 0);
  let seen = 1 - lost(spot.pixel / metres);
  let pen = max(1.3 * spot.pixel, 0.02);
  if half <= 0 || abs(across) > half + pen + spot.pixel { return gap; }
  let way = vec2f(-1, 2) / WIND_STEP;
  // Looking in, the eye goes this much further across the crack for each metre down.
  let leaning = dot(spot.further, way);
  let side = select(-1.0, 1.0, leaning >= 0);
  gap.much = seen * band(across, -half, half, spot.pixel);
  gap.deep = max(half - side * across, 0) / max(abs(leaning), 0.05);
  gap.leans = way * side * 1.7;
  gap.rim = seen * band(abs(across), half - pen / 2, half + pen / 2, spot.pixel) * smoothstep(1.5, 5, 2 * half / spot.pixel);
  return gap;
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

const SNOW = vec3f(0.52, 0.55, 0.585);
const BLUE_SNOW = vec3f(0.36, 0.46, 0.57);
const OLD_ICE = vec3f(0.25, 0.39, 0.49);
const BLUE_ICE = vec3f(0.07, 0.235, 0.36);
const DEEP_ICE = vec3f(0.008, 0.06, 0.13);
const PALE_MELT = vec3f(0.2, 0.44, 0.47);
const MELT = vec3f(0.05, 0.3, 0.36);
const DEEP_MELT = vec3f(0.008, 0.07, 0.17);
const ICE_DUST = vec3f(0.045, 0.04, 0.035);

// Ice that flows and tears, with snow blown over it.
fn glacier(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  // Hills 1,024 m across, and of 324, 256, 16 and 2.6 m.
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let wide = few_hills(spot.at, WIDE, vec2f(3, 1), pixel);
  let brook = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let some = many_hills(spot.at, WIDE, vec2f(15, 4), pixel);
  let small = many_hills(spot.at, WIDE, vec2f(92, -31), pixel);
  let lie = 0.6 * vast.z + 0.55 * wide.z;
  let fringe = brook.w + 0.4 * some.w + 0.15 * small.w;

  // The wind has cut ridges into the snow, 57 m wide and four times as long, others on them, and so on down to a hand.
  let great_cut = cut_by_wind(spot.at, WIDE, vec2f(8, 4), pixel);
  let middle_cut = cut_by_wind(spot.at, WIDE, vec2f(32, 16), pixel);
  let small_cut = cut_by_wind(spot.at, WIDE, vec2f(128, 64), pixel);
  // In some places it has cut deep, and in others it has left the snow smooth.
  var cut = (0.3 + 0.9 * smoothstep(-0.25, 0.45, brook.z)) * great_cut.leans
    + (0.15 + 1.1 * smoothstep(-0.25, 0.45, brook.w)) * middle_cut.leans
    + (0.15 + 1.1 * smoothstep(-0.25, 0.45, some.z)) * small_cut.leans;
  var bump = great_cut.seen * (great_cut.high - 0.3);
  if pixel < 0.5 {
    let tiny_cut = cut_by_wind(spot.at, WIDE, vec2f(512, 256), pixel);
    cut += (0.15 + 1.1 * smoothstep(-0.25, 0.45, some.w)) * tiny_cut.leans;
    bump = tiny_cut.seen * (tiny_cut.high - 0.3);
    if pixel < 0.1 {
      let finest_cut = cut_by_wind(spot.close, NEAR, vec2f(32, 16), pixel);
      cut += (0.1 + 1.1 * smoothstep(-0.3, 0.4, small.z)) * finest_cut.leans;
      bump += finest_cut.seen * (finest_cut.high - 0.3);
    }
  }

  // Where the wind has swept the snow away the ice is bare and blue. Thin tongues of snow lie on it still.
  let tongues = middle_cut.high + 0.45 * small_cut.high;
  let bare = smoothstep(-0.1, 0.06, wide.z + 0.35 * vast.z + 0.16 * fringe - 0.3 * (tongues - 0.45));
  var leans = 12 * vast.xy + 9 * wide.xy + mix(0.13, 0.04, bare) * cut;
  // Light goes a little way into snow and comes out blue, so its hollows are blue.
  var colour = mix(SNOW, BLUE_SNOW, saturate(0.35 - 1.1 * bump)) * (1 + 0.1 * bump);
  var ink = 0.0;
  if bare > 0.01 {
    let ice = clear_ice(spot, some, small);
    colour = mix(colour, ice.colour, bare);
    leans += bare * ice.leans;
    ink = bare * ice.ink;
  }
  // Close by, snow is a skin of grains, and here and there one of them throws the light back.
  if pixel < 0.006 && bare < 0.98 {
    let grain = plate_at(spot.close, NEAR, vec2f(560, 112));
    let dice = dice_of(grain.own);
    let shows = (1 - bare) * smoothstep(0.006, 0.0015, pixel);
    colour *= 1 + shows * (0.16 * (dice.y - 0.5) - 0.1 * smoothstep(0.0012, 0.0, grain.edge));
    colour += shows * 0.7 * step(0.965, dice.x) * smoothstep(0.0012, 0.003, grain.edge);
    leans += shows * 0.3 * (dice.yz - 0.5);
  }

  // Ice tears unevenly, so no edge of a crack is straight.
  let bent = spot.at + vec2f(40, 26) * wide.z + 22 * vec2f(brook.z, -brook.z) + 2.6 * some.zw + 0.6 * small.zw;
  // It is torn here and whole there.
  let torn = smoothstep(-0.1, 0.22, brook.z + 0.4 * vast.z);
  if pixel < 0.12 {
    let gap = crevasses(bent, 6, 96, 0.7, smoothstep(-0.05, 0.35, brook.w), spot);
    colour = in_gap(colour, gap, 1);
    leans = mix(leans, gap.leans, gap.much);
    ink = max(ink, 0.6 * gap.rim);
  }
  let middle = crevasses(bent, 48, 384, 6, smoothstep(-0.1, 0.35, vast.z - 0.5 * brook.z), spot);
  colour = in_gap(colour, middle, 2.5);
  leans = mix(leans, middle.leans, middle.much);
  let great = crevasses(bent, 192, 1536, 24, torn, spot);
  colour = in_gap(colour, great, 9);
  leans = mix(leans, great.leans, great.much);
  ink = max(ink, max(great.rim, 0.8 * middle.rim));

  // Water from the thaw stands in the hollows, and brooks run between them. A brook that comes to a crack falls into it.
  let lake = 0.05 * fringe - lie - 0.3;
  let from_shore = lake / max(length(0.6 * vast.xy + 0.55 * wide.xy), 0.0004);
  let wet = saturate(0.5 + from_shore / pixel);
  let to_brook = (brook.z + 0.06 * fringe) / max(length(brook.xy), 0.0015);
  let flows = 2.4 * smoothstep(0.1, -0.12, lie);
  let runs = band(to_brook, -flows, flows, pixel) * (1 - lost(pixel / 40)) * (1 - max(great.much, middle.much));
  let water = max(wet, runs);
  let depth = max(smoothstep(0, 90, from_shore), 0.2 * runs);
  // It is clear, so along its bank the ice under it shows, and the wind makes its skin tremble.
  let from_bank = max(from_shore, flows - abs(to_brook));
  var melt = mix(mix(PALE_MELT, MELT, smoothstep(0, 1.3, from_bank)), DEEP_MELT, depth);
  if water > 0 && pixel < 0.06 {
    let skin = many_hills(spot.close, NEAR, vec2f(11, 4), pixel);
    let trembles = smoothstep(0.06, 0.02, pixel);
    melt *= 1 + trembles * (0.16 * skin.z + 0.5 * smoothstep(0.1, 0.0, abs(skin.w)) * smoothstep(0.1, 0.5, skin.z));
  }
  colour = mix(colour, melt, water);
  leans *= 1 - water;
  let shore = band(from_shore, -1.4 * pixel, 0, pixel) * smoothstep(16, 4, pixel);
  ink = max(ink * (1 - water), 0.55 * shore);
  return Ground(colour, 0.3, 1, leans, ink);
}

// Ice without snow on it. It was laid down year by year and has flowed since, so bands of clear blue ice and of white ice
// full of air run through it. It is split into slabs, and one looks into it.
fn clear_ice(spot: Spot, some: vec4f, small: vec4f) -> Ground {
  let pixel = spot.pixel;
  var ice = level(OLD_ICE, 0, 1);
  if pixel > 1.2 { return ice; }
  let near = smoothstep(1.2, 0.3, pixel);
  // Across the bands, and along them.
  let flow = along_wind(spot.at) + vec2f(9 * some.z + 1.6 * small.z, 0);
  var band_of = many_hills(vec2f(flow.x, 0.0625 * flow.y), WIDE, vec2f(64, 0), pixel * WIND_STEP).z;
  if pixel < 0.12 {
    let finer = many_hills(vec2f(flow.x, 0.0625 * flow.y), WIDE, vec2f(480, 0), pixel * WIND_STEP);
    band_of += 0.6 * smoothstep(0.12, 0.03, pixel) * finer.z;
  }
  let blue = smoothstep(0.02, 0.3, band_of);
  let white = smoothstep(0.05, 0.4, -band_of);
  ice.colour = mix(mix(OLD_ICE, BLUE_ICE, 0.75 * near * blue), SNOW, 0.6 * near * white);
  if pixel > 0.35 { return ice; }

  // Each crack goes down at a slant, so on one side of its line a white veil stands in the ice.
  let shows = smoothstep(0.35, 0.06, pixel);
  let slab = plate_at(spot.at + 1.4 * small.zw + 1.2 * some.zw, WIDE, vec2f(62, 17));
  let piece = plate_at(spot.at + 0.35 * small.wz, WIDE, vec2f(250, -60));
  let is_split = step(0.45, dice_of(piece.own + piece.next).x);
  ice.colour *= 1 + shows * (0.34 * (slab.own - 0.5) + 0.2 * (piece.own - 0.5));
  let line = max(line_in(slab.edge, 0.03, pixel), 0.7 * line_in(piece.edge, 0.009, pixel) * is_split);
  let slab_veil = saturate(1 - slab.edge / 1.1) * step(slab.own, slab.next);
  let piece_veil = saturate(1 - piece.edge / 0.32) * step(piece.own, piece.next) * is_split;
  // The veil is torn into feathers that point away from the crack.
  let feathers = 0.55 + 0.9 * small.z;
  let veil = saturate(slab_veil * slab_veil * feathers + 0.7 * piece_veil * piece_veil);
  ice.colour = mix(ice.colour, SNOW * 1.15, shows * max(0.9 * line, 0.75 * veil));
  ice.leans = shows * (0.09 * (dice_of(slab.own).xy - 0.5) + 0.12 * (dice_of(piece.own).xy - 0.5));

  // Dark dust takes up the warmth of the sun and melts its way down. So there are round holes with dust on the floor.
  if pixel < 0.05 {
    let holes = hole_in(spot.close, vec2f(8, 1), 0.085, spot);
    ice.colour = mix(ice.colour, holes.rgb, holes.a * smoothstep(0.05, 0.02, pixel));
  }
  if pixel < 0.014 {
    let holes = hole_in(spot.close, vec2f(29, -9), 0.022, spot);
    ice.colour = mix(ice.colour, holes.rgb, holes.a * smoothstep(0.014, 0.006, pixel));
    // Air froze in it too, in clouds of white dots, some high and some deep.
    let clouds = smoothstep(-0.2, 0.4, small.w + 0.5 * band_of);
    let air = middle_at(spot.close + 0.06 * spot.further, NEAR, vec2f(128, 0));
    let fine = middle_at(spot.close + 0.02 * spot.further, NEAR, vec2f(384, 0));
    let dots = disc_in(length(air.xy), 0.002 + 0.007 * air.w * air.w, pixel) * step(1 - 0.75 * clouds, dice_of(air.z).x)
      + disc_in(length(fine.xy), 0.001 + 0.002 * fine.w, pixel) * step(1 - 0.85 * clouds, dice_of(fine.z).x);
    ice.colour = mix(ice.colour, SNOW * 1.4, 0.9 * saturate(dots) * smoothstep(0.014, 0.004, pixel));
  }
  return ice;
}

// Round holes that dust has melted, at most so many metres wide on each side. Colour, and how much of the pixel lies in one.
fn hole_in(at: vec2f, turn: vec2f, half: f32, spot: Spot) -> vec4f {
  let one = middle_at(at, NEAR, turn);
  let dice = dice_of(one.z);
  let wide = half * (0.3 + 0.7 * dice.x) * step(0.55, dice.y);
  let down = wide * (0.4 + 0.9 * dice.z);
  let much = disc_in(length(one.xy), wide, spot.pixel);
  // The floor lies deeper, so the eye sees it moved along the line that it looks in.
  let on_floor = disc_in(length(one.xy - spot.further * down), 0.93 * wide, 2 * spot.pixel);
  let wall = mix(vec3f(0.2, 0.42, 0.5), BLUE_ICE, saturate(length(one.xy - 0.4 * spot.further * down) / max(wide, 0.001)));
  return vec4f(mix(wall, ICE_DUST, 0.9 * on_floor), much);
}

// The wall of a crack in ice is white at the top, and goes over into blue and into the dark.
fn in_gap(colour: vec3f, gap: Gap, clear: f32) -> vec3f {
  if gap.much <= 0.001 { return colour; }
  let deep = gap.deep / clear;
  let far = 1 - exp(-deep);
  // Each year has left its layer, thick or thin.
  let years = 9 * deep + 1.7 * sin(2.3 * deep) + 0.6 * sin(31 * deep);
  let layers = 1 + 0.2 * sin(6.2832 * years) * (1 - far);
  let light = vec3f(0.12, 0.46, 0.6);
  let blue = vec3f(0.02, 0.2, 0.42);
  let wall = mix(mix(mix(SNOW, light, smoothstep(0, 0.22, far)), blue, smoothstep(0.18, 0.6, far)), DEEP_ICE, smoothstep(0.55, 0.98, far));
  return mix(colour, wall * layers, gap.much);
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

const DUNE_SAND = vec3f(0.44, 0.305, 0.175);
const PALE_SAND = vec3f(0.5, 0.385, 0.255);
const RED_SAND = vec3f(0.4, 0.232, 0.12);
const DESERT_FLOOR = vec3f(0.3, 0.235, 0.17);

// A sea of dunes, with bare floor between them. The wind that lays them comes from the upper left, as the light of most
// hours does, so their steep sides lie in shade.
fn dunes(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let patchy = many_hills(spot.at, WIDE, vec2f(2, 0), pixel);
  let some = many_hills(spot.at, WIDE, vec2f(15, 4), pixel);
  // Here the sand lies deep, and there it is nearly all blown away.
  let deep = smoothstep(-0.6, 0.0, vast.z + 0.3 * vast.w);
  // No crest is as smooth as a wave: the sand slips where it is too steep.
  let slips = 9 * patchy.zw + 1.2 * some.zw;
  let dune = dune_at(few_waves(spot.at + slips, WIDE, vec2f(1, 0), pixel), 0.35 + 0.65 * deep, 0.78, pixel);
  // How much of the spot lies on no steep side. Nothing smaller stands on one.
  var open_sand = 1 - dune.steep;
  let on_back = open_sand * smoothstep(0.02, 0.3, dune.high);
  var leans = dune.leans;
  var ink = 0.9 * dune.crest;
  var colour = mix(DUNE_SAND, PALE_SAND, smoothstep(-0.4, 0.6, vast.w + 0.5 * vast.z));
  colour = mix(colour, RED_SAND, 0.6 * smoothstep(0.0, 0.7, 0.3 * vast.w - vast.z));
  // Between two dunes the floor of the desert shows, with its stones.
  let floor_shows = open_sand * smoothstep(0.2, 0.03, dune.high + 0.12 * patchy.z);
  colour = mix(colour, DESERT_FLOOR, 0.7 * floor_shows);

  // Smaller dunes ride up the backs of the great ones, and still smaller ones on those.
  if pixel < 28 {
    let wave = few_waves(spot.at + slips, WIDE, vec2f(4, -1), pixel);
    let one = dune_at(wave, 0.8 * on_back * (0.55 + 0.9 * patchy.z), 0.62, pixel);
    open_sand *= 1 - one.steep;
    leans += one.leans;
    ink = max(ink, 0.7 * one.crest);
    colour *= 1 + 0.12 * (one.high - 0.35);
  }
  if pixel < 7 {
    let wave = many_waves(spot.at + 0.5 * slips, WIDE, vec2f(4, 1), pixel);
    let one = dune_at(wave, open_sand * (0.55 + 0.6 * patchy.w), 0.5, pixel);
    open_sand *= 1 - one.steep;
    leans += one.leans;
    ink = max(ink, 0.5 * one.crest);
    colour *= 1 + 0.12 * (one.high - 0.35);
  }
  if pixel < 1 {
    // Coarse sand lies in waves of a few steps.
    let small = many_hills(spot.at, WIDE, vec2f(62, -19), pixel);
    let wave = many_waves(spot.at + 0.35 * small.zw, WIDE, vec2f(33, -5), pixel);
    let one = dune_at(wave, open_sand * saturate(0.3 + some.w + 0.4 * floor_shows), 0.42, pixel);
    leans += one.leans;
    colour *= 1 + 0.16 * (one.high - 0.35);
    // Behind a crest the sand slides down in long tongues.
    if dune.steep > 0 {
      let tongue = long_ridges(spot.at, WIDE, vec2f(-64, 128), pixel);
      leans += dune.steep * 0.4 * tongue.xy;
      colour *= 1 + dune.steep * (0.36 * (tongue.z - 0.35) + 0.14 * small.z);
    }
    // The wind has combed all of it into ripples as wide as a hand.
    if pixel < 0.04 {
      let near = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
      let ripple = many_waves(spot.close + 0.05 * near.zw, NEAR, vec2f(10, 2), pixel);
      let one = dune_at(ripple, mix(0.15, 1.1, open_sand) * (0.85 + 0.4 * small.w), 0.5, pixel);
      leans += one.leans;
      colour *= 1 + 0.2 * (one.high - 0.35);
    }
    // Close by there are grains: most of them amber, some clear, a few black.
    if pixel < 0.004 {
      let shows = smoothstep(0.004, 0.0012, pixel);
      let grain = plate_at(spot.close, NEAR, vec2f(2048, 0));
      let dice = dice_of(grain.own);
      colour *= 1 + shows * (0.4 * (dice.z - 0.5) - 0.3 * smoothstep(0.0005, 0.0, grain.edge));
      colour = mix(colour, vec3f(0.07, 0.055, 0.05), 0.6 * shows * step(0.975, dice.x));
      colour = mix(colour, vec3f(0.72, 0.64, 0.52), 0.6 * shows * step(dice.x, 0.08));
      // Each is round, so it falls away towards its edge.
      leans += shows * 0.5 * grain.way * smoothstep(0.0011, 0.0, grain.edge);
    }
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
  let dice = dice_of(plate.own);
  // The higher block breaks off to the lower one, over a strip that is as wide as the step is high.
  let step_up = plate.own - plate.next;
  let much = smoothstep(0.05, 0.4, abs(step_up));
  let worn = size * (0.012 + 0.07 * abs(step_up));
  let near = much * smoothstep(worn, 0.4 * worn, plate.edge);
  let top = steep * (2 * dice.xy - 1);
  let falls = plate.way * select(-0.35, 1.2, step_up > 0);
  // Some splits stand open, and most are shut.
  let half = 0.5 * apart * smoothstep(0.55, 1.3, plate.own + plate.next);
  let split = line_in(plate.edge, half, pixel);
  let line = saturate(1.2 - plate.edge / pixel) * much;
  return Block(seen * mix(top, falls, near), mix(0.5, plate.own, seen), mix(0.5, dice.z, seen), seen * split, seen * line);
}

const GREY_ROCK = vec3f(0.29, 0.275, 0.255);
const WARM_ROCK = vec3f(0.385, 0.283, 0.197);
const PALE_ROCK = vec3f(0.46, 0.4, 0.32);
const RUBBLE = vec3f(0.33, 0.275, 0.215);
const LICHEN = vec3f(0.31, 0.33, 0.2);
const OLD_LICHEN = vec3f(0.42, 0.27, 0.07);

// Bare rock. It is laid in beds, and the edge of each bed is a ledge that runs along the hill at one height. The beds are
// split into blocks, those into slabs, and lichen grows on what has lain there for long.
fn bare_rock(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(4, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(16, -3), pixel);
  let finest = many_hills(spot.at, WIDE, vec2f(118, 49), pixel);
  // From far off only the great shapes count.
  let near = smoothstep(9, 3, pixel);
  // Water has cut ravines into it, with side ravines of their own.
  let ravine = few_ridges(spot.at + 60 * wide.zw, WIDE, vec2f(1, 1), pixel);
  // The land in rough: how high it is in metres, and how steep.
  let steep = 90 * vast.xy + 26 * wide.xy - 150 * ravine.xy + near * (7 * fine.xy + 0.7 * finer.xy);
  var high = 90 * vast.z + 26 * wide.z - 150 * ravine.z + near * (7 * fine.z + 0.7 * finer.z);
  let bent = spot.at + 2.4 * finer.zw + 0.22 * finest.zw;
  var great = NO_BLOCK;
  if pixel < 6 { great = block_of(plate_at(bent, WIDE, vec2f(15, 5)), 24, 0.1, 0.8, pixel); }
  var small = NO_BLOCK;
  if pixel < 0.8 { small = block_of(long_plate_at(bent, WIDE, vec2f(58, 28)), 4, 0.17, 0.1, pixel); }
  var chips = NO_BLOCK;
  if pixel < 0.07 { chips = block_of(long_plate_at(bent, WIDE, vec2f(-230, 456)), 0.5, 0.22, 0.012, pixel); }
  high += 5 * (great.high - 0.5) + 0.8 * (small.high - 0.5);

  // Every fourth bed is a hard one, whose ledge stands out from far off.
  let climbs = max(length(steep), 1e-5);
  let down = -steep / climbs;
  let hard = ledge_at(high / 44, 0.2, climbs * pixel / 44);
  let soft_one = ledge_at(high / 11, 0.16, climbs * pixel / 11);
  let kind = thrown(vec2i(i32(floor(high / 44)), 3));
  let layer = thrown(vec2i(i32(floor(high / 11)), 5));
  let on_ledge = max(hard.on, soft_one.on);
  let edge = max(hard.edge, 0.8 * soft_one.edge);
  var colour = mix(GREY_ROCK, WARM_ROCK, smoothstep(-0.3, 0.4, 0.8 * wide.w + 1.1 * (kind.y - 0.5)));
  colour = mix(colour, PALE_ROCK, 0.75 * step(0.6, kind.z) + 0.25 * (layer.x - 0.5) * near);
  // The faces of rock have each their own tone, and thin layers show in the wall of a ledge.
  let tone = 1 + 0.2 * (great.chance - 0.5) + 0.2 * (small.chance - 0.5) + 0.14 * (chips.chance - 0.5);
  let thin = 0.9 + 0.2 * smoothstep(-0.3, 0.3, sin(high * 5.1 + 2.3 * sin(high * 1.7)));
  colour *= mix(tone, thin, on_ledge);
  // Below each ledge lie the pieces that fell from it.
  let fallen = near * (1 - on_ledge) * smoothstep(0.25, 0.6, soft_one.under + 0.35 * finer.z - 0.1);
  colour = mix(colour, RUBBLE, 0.6 * fallen);
  var leans = mix((1 - on_ledge) * (great.leans + small.leans + chips.leans) - 0.35 * steep, 1.25 * down, on_ledge);
  // Lichen grows in rings, on what stands high and dry.
  if pixel < 0.25 {
    let spots = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
    let grows = 0.5 * finest.z + spots.z + 0.7 * (small.high - 0.5) - 0.42;
    let seen = smoothstep(0.25, 0.08, pixel) * (1 - on_ledge) * (1 - fallen);
    let patch_of = seen * smoothstep(0, 0.05 + pixel, grows);
    let ring = smoothstep(0.0, 0.03, grows) * smoothstep(0.12, 0.05, grows);
    colour = mix(colour, mix(LICHEN, OLD_LICHEN, step(0.55, small.chance)) * (0.9 + 0.35 * ring), 0.62 * patch_of);
    // The skin of the rock is rough.
    leans += 0.06 * smoothstep(0.05, 0.01, pixel) * spots.xy;
    colour *= 1 + 0.12 * smoothstep(0.05, 0.01, pixel) * spots.w;
  }
  // Close by one sees the crystals: rose and white, grey and clear, and black ones that shine.
  if pixel < 0.006 {
    let shows = smoothstep(0.006, 0.002, pixel);
    let one = plate_at(spot.close + 0.004 * finest.zw, NEAR, vec2f(512, 0));
    let dice = dice_of(one.own);
    var crystal = mix(vec3f(0.44, 0.31, 0.24), vec3f(0.5, 0.46, 0.41), step(0.38, dice.x));
    crystal = mix(crystal, vec3f(0.24, 0.235, 0.24), step(0.66, dice.x));
    crystal = mix(crystal, vec3f(0.045, 0.045, 0.05), step(0.9, dice.x));
    colour = mix(colour, crystal * (0.85 + 0.3 * dice.z), 0.6 * shows);
    leans += shows * 0.3 * (dice.yz - 0.5);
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
  // A wall that is only a pixel or two wide gets no line.
  let edge = band(within, wall - 0.8 * fine, wall + 0.6 * fine, fine) * smoothstep(1.3, 4, wall / max(fine, 1e-4));
  return Ledge(shows * band(within, 0, wall, fine), edge, shows * within);
}
