// Ice and snow, as they lie on a glacier or on a whole land.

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

const FRESH_SNOW = vec3f(0.52, 0.55, 0.585);
const BLUE_SNOW = vec3f(0.36, 0.46, 0.57);
const OLD_ICE = vec3f(0.25, 0.39, 0.49);
const BLUE_ICE = vec3f(0.07, 0.235, 0.36);
const DEEP_ICE = vec3f(0.008, 0.06, 0.13);
const PALE_MELT = vec3f(0.2, 0.44, 0.47);
const MELT = vec3f(0.05, 0.3, 0.36);
const DEEP_MELT = vec3f(0.008, 0.07, 0.17);
const ICE_DUST = vec3f(0.045, 0.04, 0.035);

// Ice that flows and tears, with snow blown over it.
fn wild(spot: Spot) -> Ground {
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
  var colour = mix(FRESH_SNOW, BLUE_SNOW, saturate(0.35 - 1.1 * bump)) * (1 + 0.1 * bump);
  var ink = 0.0;
  if bare > 0.01 {
    let ice = clear_ice(spot, some, small);
    colour = mix(colour, ice.colour, bare);
    leans += bare * ice.leans;
    ink = bare * ice.ink;
  }
  // Close by, snow is a skin of grains, and here and there one of them throws the light back.
  if pixel < 0.006 && bare < 0.98 {
    let grain = grain_at(spot.close, 512);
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
  ice.colour = mix(mix(OLD_ICE, BLUE_ICE, 0.75 * near * blue), FRESH_SNOW, 0.6 * near * white);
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
  ice.colour = mix(ice.colour, FRESH_SNOW * 1.15, shows * max(0.9 * line, 0.75 * veil));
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
    let dots = disc_in(length(air.xy), 0.002 + 0.007 * dice_of(air.z).y * dice_of(air.z).y, pixel) * step(1 - 0.75 * clouds, dice_of(air.z).x)
      + disc_in(length(fine.xy), 0.001 + 0.002 * dice_of(fine.z).y, pixel) * step(1 - 0.85 * clouds, dice_of(fine.z).x);
    ice.colour = mix(ice.colour, FRESH_SNOW * 1.4, 0.9 * saturate(dots) * smoothstep(0.014, 0.004, pixel));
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
  let wall = mix(mix(mix(FRESH_SNOW, light, smoothstep(0, 0.22, far)), blue, smoothstep(0.18, 0.6, far)), DEEP_ICE, smoothstep(0.55, 0.98, far));
  return mix(colour, wall * layers, gap.much);
}
