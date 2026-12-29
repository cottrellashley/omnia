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

// Land at its date. `own`: the place on a ball of radius 1, and `pixel`: how large a pixel is there.
fn at_its_date(as_told: FromAbove, dated: Dated, own: vec3f, pixel: f32) -> FromAbove {
  var seen = as_told;
  // At a shore land and water share a pixel. Where that tells of the land alone, its water is as shallow as water can be.
  let told = select(depth_of_water(seen.dated.z), 0, seen.land > 0 && !tells_depth(seen.dated.z));
  // Lamps stand on land, closest along its main roads, and over water only where such a road crosses it. None stand where
  // ice lies in every summer.
  let lamps = lamps_by_night(seen.dated.z, dot(own, dated.lamp), pixel, dated);
  let stand = max(seen.land, seen.lines.y) * (1 + 0.8 * seen.lines.y);
  seen.gives = select(lamps * stand, vec3f(0), seen.dated.x > LASTING);
  if dated.sea < 0 && told < STAYS { seen = fallen_dry(seen, told, dated, own, pixel); }
  // Close by only the shore itself makes water paler, as it does where the ground is drawn by itself.
  let wide = pixel * min(eye.pixels.x, eye.pixels.y);
  seen.shoal = shoal(depth_at_date(told, dated)) * smoothstep(CLOSE_BY.x, CLOSE_BY.y, wide);
  if seen.land > 0 {
    let numbers = seen.dated;
    seen.colour = by_season(seen.colour, numbers.y, dated);
    let by = lies_by(numbers.x, lamp_stood(dated, SNOW_LAGS, own.z), dated);
    var ragged = 0.0;
    if is_at_edge(by, SNOW_RAGGED) { ragged = ragged_at(own, pixel); }
    // Less of it holds where the ground is steep.
    let steep = smoothstep(0.25, 1.1, length(seen.rises));
    let snow = covers(by, ragged, SNOW_RAGGED, dated) * (1 - 0.55 * steep);
    // On paper snow is what is left of the paper, and it takes shade like any other wash.
    seen.colour = snowed(seen.colour, snow) * (1 - ON_PAPER * snow * eye.drawn);
    seen.leans *= 1 - 0.25 * snow;
    seen.buried = snow;
  }
  if dated.ice > 0 { seen = under_old_ice(seen, dated, own, pixel); }
  return seen;
}
const LASTING = 0.75;
// Widths of the picture, against the radius of the ball.
const CLOSE_BY = vec2f(0.003, 0.012);
const ON_PAPER = 0.24;
const SNOW_RAGGED = 0.055;
const ICE_RAGGED = 0.10;

// What breaks up an edge, from -1 to 1: hills of 200 km on a body like a small planet, down to those of a few.
fn ragged_at(own: vec3f, pixel: f32) -> f32 {
  return hills_on_hills(33 * own, 33 * pixel, 3, 0.55).w;
}

// Where the sea stands lower, what was its floor is land. `told`: how deep it lies where the picture has the sea. Beyond a
// shore a tile keeps the colour of the land beside it, and so that land goes on over the plain which has come up.
fn fallen_dry(as_told: FromAbove, told: f32, dated: Dated, own: vec3f, pixel: f32) -> FromAbove {
  var seen = as_told;
  // The new shore runs where the floor comes up, and a plain as flat as that has bays and spits all along it.
  var above = -dated.sea - told;
  if abs(above) < SHORE_SOFT + SHORE_RAGGED { above += SHORE_RAGGED * ragged_at(own.zxy + 5.3, pixel); }
  let dry = (1 - seen.land) * smoothstep(-SHORE_SOFT, SHORE_SOFT, above);
  if dry > 0 {
    let up = abs(own.z);
    let open = mix(vec3f(0.105, 0.092, 0.058), vec3f(0.066, 0.076, 0.034), smoothstep(0.75, 0.35, up));
    let tone = 1 + 0.5 * hills_on_hills(70 * own + 2.9, 70 * pixel, 3, 0.5).w;
    let plain = mix(max(seen.colour, vec3f(0.02)), open, 0.45) * tone;
    let all = seen.land + dry;
    seen.colour = mix(seen.colour, plain, dry / all);
    // Snow comes to land in more places than ice comes to the sea. Further from the equator more of the green goes.
    let snow = max(2 * seen.dated.x - 1, 1.1 * seen.dated.x - 0.55);
    let leaves = 0.5 + 0.25 * sign(own.z) * smoothstep(0.4, 0.75, up);
    seen.dated = mix(seen.dated, vec4f(0.5 * snow + 0.5, leaves, seen.dated.zw), dry / all);
  }
  // The old shore lies inland now, and the ink runs along the new one.
  seen.ink = mix(seen.ink, 3.2 * dry * (1 - dry), smoothstep(-2, -12, dated.sea));
  seen.land += dry;
  return seen;
}
// In metres: how far around the height of the sea its shore goes from land to water, and how far a bay moves that.
const SHORE_SOFT = 2.5;
const SHORE_RAGGED = 5.0;

// Ice that has lain for so long that it hides all ground. Its surface is smooth, whatever lies under it.
fn under_old_ice(as_told: FromAbove, dated: Dated, own: vec3f, pixel: f32) -> FromAbove {
  var seen = as_told;
  let by = seen.dated.w + dated.ice - 1;
  if by <= 0 { return seen; }
  let lies = smoothstep(0.004, 0.022, by);
  let soft = hills_on_hills(60 * own + 7.7, 60 * pixel, 2, 0.4);
  seen.colour = mix(seen.colour, vec3f(0.78, 0.845, 0.905) * (1 + 0.05 * soft.w) * (1 - ON_PAPER * eye.drawn), lies);
  seen.leans = mix(seen.leans, 0.012 * soft.xyz, lies);
  seen.buried = max(seen.buried, lies);
  seen.land = max(seen.land, lies);
  seen.ink *= 1 - lies;
  seen.lines *= 1 - lies;
  seen.gives *= 1 - lies;
  return seen;
}

// Water at its date, out of what the body looks like by itself. What does not shine like water is left as it is. Where the
// number of a place tells of lamps, nothing is said of its water: it is deep, and never freezes.
fn water_at_its_date(ground: Skin, seen: FromAbove, dated: Dated, own: vec3f, pixel: f32) -> Skin {
  if ground.gloss <= 0.5 { return ground; }
  var water = ground;
  let told = depth_of_water(seen.dated.z);
  let tells = tells_water(seen.dated.z);
  water.colour += tells * floor_shows(floor_seen(seen.dated.y, told, dated));
  if tells > 0 { water.colour = muddied(water.colour, seen.dated.y); }
  let by = lies_by(seen.dated.x, lamp_stood(dated, ICE_LAGS, own.z), dated);
  var ragged = 0.0;
  if is_at_edge(by, ICE_RAGGED) { ragged = ragged_at(own.yzx + 3.1, pixel); }
  let much = covers(by, ragged, ICE_RAGGED, dated) * tells;
  if much <= 0 { return water; }
  // Floes lie at its edge, with dark water between them.
  var lies = much;
  var pale = 1.0;
  let floe = mud(140 * own, 140 * pixel);
  let gap = 0.30 * (1 - much);
  let apart = smoothstep(gap - 0.03, gap + 0.05, floe.x) * smoothstep(-0.12, 0.12, 1.25 * much - floe.z);
  lies = mix(much, apart, 0.85 * smoothstep(0.30, 0.10, 140 * pixel) * (1 - smoothstep(0.8, 1, much)));
  pale = 0.93 + 0.14 * floe.z;
  let ice = vec3f(0.70, 0.785, 0.85) * pale * (1 - ON_PAPER * eye.drawn);
  return mixed(water, Skin(ice, 0.12, vec3f(0), 1, vec3f(0), 0), lies);
}
