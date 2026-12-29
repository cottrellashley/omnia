// The ground of a picture as it is at its date. What a tile tells of its place is changed here before anything is drawn of it,
// so that the natural look and that in ink show the same snow. `kit/shaders/by-date.wgsl` says what the numbers mean.

// For each tile of a picture, what of its ground changes with the date.
@group(0) @binding(17) var by_date: texture_2d_array<f32>;

// Where a pixel reads what changes with the date. Beside a shore the pixels of that are mixed out of land and water, and
// would show a rim of shallows round every coast. So each side of it reads a little further out, where its own pixels are.
// `shore`: how far inside the land it lies, in pixels, and how fast that grows to the right and up.
fn past_shore(pixel: vec2f, shore: vec3f) -> vec2f {
  let further = max(0, PAST_SHORE - abs(shore.x)) * select(-1.0, 1.0, shore.x > 0);
  return pixel + further * shore.yz * vec2f(1, -1);
}
const PAST_SHORE = 2.8;

// Land at its date. `own`: the place on a ball of radius 1, and `pixel`: how large a pixel is there. `look`: how many times
// as bright as they are its lamps look. Only tiles say what the date does. So all of that comes in as they come out over the
// coarse picture, and an eye sees it come evenly. Were it their numbers that came in, the edge of the snow would sweep over
// the ground.
fn at_its_date(as_told: FromAbove, dated: Dated, own: vec3f, pixel: f32, look: f32) -> FromAbove {
  let told = 1 - as_told.coarse;
  if told <= 0 { return as_told; }
  var seen = with_its_date(as_told, dated, own, pixel, look);
  if told >= 1 { return seen; }
  let root = mix(sqrt(as_told.colour), sqrt(seen.colour), told);
  seen.colour = root * root;
  seen.land = mix(as_told.land, seen.land, told);
  seen.ink = mix(as_told.ink, seen.ink, told);
  seen.lines = mix(as_told.lines, seen.lines, told);
  seen.leans = mix(as_told.leans, seen.leans, told);
  // Lamps come up out of the dark, where the root of a light is what an eye tells apart.
  seen.gives *= told * told;
  seen.shoal *= told;
  seen.buried *= told;
  return seen;
}

fn with_its_date(as_told: FromAbove, dated: Dated, own: vec3f, pixel: f32, look: f32) -> FromAbove {
  var seen = as_told;
  let numbers = seen.dated;
  // Lamps stand on land, closest along its main roads, and over water only where such a road crosses it. None stand where
  // ice lies in every summer.
  let lamps = lamps_by_night(numbers.z, dot(own, dated.lamp), eye.lit_by_day, look, dated);
  let stand = max(seen.land, seen.lines.y) * (1 + mix(2.5, 0.8, look / MOST_OF_LAMPS) * seen.lines.y);
  seen.gives = select(lamps * stand, vec3f(0), numbers.x > LASTING);
  let depth = depth_of_water(numbers.z);
  // Close by only the shore itself makes water paler, as it does where the ground is drawn by itself.
  seen.shoal = shoal(depth) * smoothstep(CLOSE_BY.x, CLOSE_BY.y, pixel * min(eye.pixels.x, eye.pixels.y));
  if seen.land > 0 {
    seen.colour = by_season(seen.colour, numbers.y, dated);
    let by = lies_by(numbers.x, lamp_stood(dated, SNOW_LAGS, own.z), dated);
    var ragged = 0.0;
    if is_at_edge(by, SNOW_RAGGED) { ragged = ragged_at(own, pixel); }
    // Less of it holds where the ground is steep.
    let steep = smoothstep(0.25, 1.1, length(seen.rises));
    let snow = covers(by, ragged, SNOW_RAGGED, dated) * (1 - 0.55 * steep);
    // On paper snow is what is left of the paper, and it takes shade like any other wash.
    seen.colour = snowed(seen.colour, snow);
    seen.leans *= 1 - 0.25 * snow;
    seen.buried = snow;
  }
  if dated.sea < 0 { seen = fallen_dry(seen, depth, dated, own); }
  if dated.ice > 0 { seen = under_old_ice(seen, dated, own, pixel); }
  return seen;
}
const LASTING = 0.75;
// Widths of the picture, against the radius of the ball.
const CLOSE_BY = vec2f(0.003, 0.012);
const SNOW_RAGGED = 0.055;
const ICE_RAGGED = 0.10;

// What breaks up an edge, from -1 to 1: hills of 200 km on a body like a small planet, down to those of a few.
fn ragged_at(own: vec3f, pixel: f32) -> f32 {
  return hills_on_hills(33 * own, 33 * pixel, 3, 0.55).w;
}

// Where the sea stands lower, what was its floor is land that few plants have come to yet.
fn fallen_dry(as_told: FromAbove, depth: f32, dated: Dated, own: vec3f) -> FromAbove {
  var seen = as_told;
  let dry = (1 - seen.land) * smoothstep(-8, 8, -dated.sea - depth);
  let ground = mix(vec3f(0.105, 0.092, 0.058), vec3f(0.066, 0.076, 0.034), smoothstep(0.75, 0.35, abs(own.z)));
  seen.colour = mix(seen.colour, ground, dry);
  seen.land += dry;
  // The old shore lies inland now, and the new one runs where the floor comes up.
  seen.ink = mix(seen.ink, 3.2 * dry * (1 - dry), smoothstep(-2, -12, dated.sea));
  return seen;
}

// Ice that has lain for so long that it hides all ground. Its surface is smooth, whatever lies under it.
fn under_old_ice(as_told: FromAbove, dated: Dated, own: vec3f, pixel: f32) -> FromAbove {
  var seen = as_told;
  let by = seen.dated.w + dated.ice - 1;
  if by <= 0 { return seen; }
  let lies = smoothstep(0.004, 0.022, by);
  let soft = hills_on_hills(60 * own + 7.7, 60 * pixel, 2, 0.4);
  seen.colour = mix(seen.colour, vec3f(0.78, 0.845, 0.905) * (1 + 0.05 * soft.w), lies);
  seen.leans = mix(seen.leans, 0.012 * soft.xyz, lies);
  seen.buried = max(seen.buried, lies);
  seen.land = max(seen.land, lies);
  seen.ink *= 1 - lies;
  seen.lines *= 1 - lies;
  seen.gives *= 1 - lies;
  return seen;
}

// Water at its date, out of what the body looks like by itself. What does not shine like water is left as it is.
fn water_at_its_date(ground: Skin, seen: FromAbove, dated: Dated, own: vec3f, pixel: f32) -> Skin {
  let told = 1 - seen.coarse;
  if ground.gloss <= 0.5 || told <= 0 { return ground; }
  let water = water_with_its_date(ground, seen, dated, own, pixel);
  if told >= 1 { return water; }
  return coming_over(ground, water, told);
}

// Where the number of a place tells of lamps, nothing is said of its water: it is deep, and never freezes.
fn water_with_its_date(ground: Skin, seen: FromAbove, dated: Dated, own: vec3f, pixel: f32) -> Skin {
  var water = ground;
  let depth = depth_of_water(seen.dated.z);
  if depth < 80 { water.colour += floor_shows(depth); }
  let by = lies_by(seen.dated.x, lamp_stood(dated, ICE_LAGS, own.z), dated);
  var ragged = 0.0;
  if is_at_edge(by, ICE_RAGGED) { ragged = ragged_at(own.yzx + 3.1, pixel); }
  let much = covers(by, ragged, ICE_RAGGED, dated) * (1 - smoothstep(0.494, 0.518, seen.dated.z));
  if much <= 0 { return water; }
  // Floes lie at its edge, with dark water between them.
  var lies = much;
  var pale = 1.0;
  let floe = mud(140 * own, 140 * pixel);
  let gap = 0.30 * (1 - much);
  let apart = smoothstep(gap - 0.03, gap + 0.05, floe.x) * smoothstep(-0.12, 0.12, 1.25 * much - floe.z);
  lies = mix(much, apart, 0.85 * smoothstep(0.30, 0.10, 140 * pixel) * (1 - smoothstep(0.8, 1, much)));
  pale = 0.93 + 0.14 * floe.z;
  let ice = vec3f(0.70, 0.785, 0.85) * pale;
  return mixed(water, Skin(ice, 0.12, vec3f(0), 1, vec3f(0), 0), lies);
}
