// The ground of a picture as it is at its date. What a tile tells of its place is changed here before anything is drawn of it,
// so that the natural look and that in ink show the same snow. `kit/shaders/by-date.wgsl` says what the numbers mean.

// For each tile of a picture, what of its ground changes with the date.
@group(0) @binding(17) var by_date: texture_2d_array<f32>;

// Where a pixel reads what changes with the date. Beside a shore the pixels of that are mixed out of land and water, and
// would show a rim of shallows round every coast. So each side of it reads a little further out, where its own pixels are.
// `shore`: how far inside the land it lies, in pixels. `size`: how many pixels the texture has from side to side.
fn past_shore(pixel: vec2f, shore: f32, size: f32, layer: u32) -> vec2f {
  let further = PAST_SHORE - abs(shore);
  if further <= 0 { return pixel; }
  // Which way the shore lies turns at once from one square between four pixels to the next. On a cape such a square would
  // show in a colour of its own. So the way is told from a pixel on each side of the place, and then it turns evenly.
  let right = shore_told(pixel + vec2f(1, 0), size, layer) - shore_told(pixel - vec2f(1, 0), size, layer);
  let down = shore_told(pixel + vec2f(0, 1), size, layer) - shore_told(pixel - vec2f(0, 1), size, layer);
  return pixel + further * select(-0.5, 0.5, shore > 0) * vec2f(right, down);
}

// How far inside the land a place in the tiles lies, in pixels, and always the same number more than that.
fn shore_told(at: vec2f, size: f32, layer: u32) -> f32 {
  return textureSampleLevel(pictures, round_again, at / size, layer, 0).a * 255 / STEPS_A_PIXEL;
}
const PAST_SHORE = 2.8;

// Land at its date. `own`: the place on a ball of radius 1, and `pixel`: how large a pixel is there. `radius`: that of the
// ball, in widths of the picture. Only tiles say what the date does. So all of that comes in as they come out over the coarse
// picture, and an eye sees it come evenly. Were it their numbers that came in, the edge of the snow would sweep over the
// ground.
fn at_its_date(as_told: FromAbove, dated: Dated, own: vec3f, pixel: f32, radius: f32) -> FromAbove {
  let told = 1 - as_told.coarse;
  if told <= 0 { return as_told; }
  var seen = with_its_date(as_told, dated, own, pixel, radius);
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

fn with_its_date(as_told: FromAbove, dated: Dated, own: vec3f, pixel: f32, radius: f32) -> FromAbove {
  var seen = as_told;
  // At a shore land and water share a pixel. Where that tells of the land alone, its water is as shallow as water can be.
  let told = select(depth_of_water(seen.dated.z), 0, seen.land > 0 && !tells_depth(seen.dated.z));
  // Lamps stand on land, closest along its main roads, and over water only where such a road crosses it. None stand where
  // ice lies in every summer. By day none is lit, and nothing about them is worked out.
  let rise = dot(own, dated.lamp);
  if seen.dated.x <= LASTING && lamps_shine(rise, eye.lit_by_day) > 0 {
    let look = lamps_look(radius);
    let stand = max(seen.land, seen.lines.y) * (1 + mix(2.5, 0.8, look / MOST_OF_LAMPS) * seen.lines.y);
    seen.gives = stand * lamps_by_night(seen.dated.z, rise, eye.lit_by_day, look, dated);
  }
  if dated.sea < 0 && told < STAYS { seen = fallen_dry(seen, told, dated, own, pixel); }
  // Close by only the shore itself makes water paler, as it does where the ground is drawn by itself.
  let wide = pixel * min(eye.pixels.x, eye.pixels.y);
  seen.shoal = shoal(depth_at_date(told, dated)) * smoothstep(CLOSE_BY.x, CLOSE_BY.y, wide);
  if seen.land > 0 {
    let numbers = seen.dated;
    seen.colour = thinned(by_season(seen.colour, numbers.y, dated), numbers.x, dated);
    let by = lies_by(numbers.x, lamp_stood(dated, SNOW_LAGS, own.z), SNOW_COLDER, dated);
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
  return under_old_ice(seen, dated, own, pixel);
}
const LASTING = 0.75;
// Widths of the picture, against the radius of the ball.
const CLOSE_BY = vec2f(0.003, 0.012);
const SNOW_RAGGED = 0.055;
const ICE_RAGGED = 0.10;
const OLD_RAGGED = 0.28;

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
    seen.dated = mix(seen.dated, as_on_land(seen.dated, own.z), dry / all);
  }
  // The ink runs along the new shore. That of the present lies inland, and stays as a thin line, as an atlas draws it.
  seen.land += dry;
  seen.ink = mix(seen.ink, 0.3 * seen.ink + 3.2 * seen.land * (1 - seen.land), smoothstep(-2, -12, dated.sea));
  return seen;
}
// In metres: how far around the height of the sea its shore goes from land to water, and how far a bay moves that.
const SHORE_SOFT = 2.5;
const SHORE_RAGGED = 5.0;

// What the four numbers of a place in the sea come to where that is land. A plain gets as much snow as the lands beside it,
// though the sea there may never freeze. Further from the equator more of the green goes in winter.
fn as_on_land(told: vec4f, north: f32) -> vec4f {
  let snow = max(told.x, 0.29 * smoothstep(0.42, 0.62, abs(north)));
  let leaves = 0.5 + 0.25 * sign(north) * smoothstep(0.4, 0.75, abs(north));
  return vec4f(snow, leaves, told.zw);
}

// Ice that has lain for so long that it hides all ground, as thick as mountains are high. The sea before it is frozen as well,
// and `water_at_its_date` draws that. Both are one white world.
fn under_old_ice(as_told: FromAbove, dated: Dated, own: vec3f, pixel: f32) -> FromAbove {
  var seen = as_told;
  let by = lies_as_old_ice(seen.dated.w, dated);
  if by <= -1.2 * FRAYED { return seen; }
  let hills = hills_of_ice(own, pixel);
  // Its edge has tongues and bays that are finer than what a tile tells. The steepest rocks stand out of it.
  let frayed = 0.6 * hills.w + 0.5 * hills_on_hills(700 * own + 2.3, 700 * pixel, 2, 0.5).w;
  let hides = smoothstep(-0.0008, 0.0008, by + FRAYED * frayed);
  let lies = hides * (1 - 0.75 * smoothstep(0.16, 0.5, length(seen.rises)));
  if seen.land > 0 {
    // Far inside it is white all year. Toward its edge the snow goes in summer, and old ice comes up, grey and blue.
    let warm = saturate(0.35 + 2 * lamp_stood(dated, SNOW_LAGS, own.z));
    let bare = warm * (1 - smoothstep(0, 0.07, by + 0.02 * hills.w));
    let ice = mix(OLD_SNOW, OLD_ICE, bare) * (1 + (0.05 + 0.08 * bare) * hills.w);
    seen.colour = mix(seen.colour, ice, lies);
    // Its surface is smooth, and the mountains under it are seen through it all the same, as if under a thick cloth.
    seen.leans = mix(seen.leans, 0.4 * seen.leans + ICE_LEANS * hills.xyz, lies);
  }
  seen.buried = max(seen.buried, lies);
  seen.ink *= 1 - hides;
  seen.lines *= 1 - hides;
  seen.gives *= 1 - hides;
  return seen;
}
const FRAYED = 0.004;
const OLD_SNOW = vec3f(0.80, 0.86, 0.915);
const OLD_ICE = vec3f(0.52, 0.62, 0.72);
const ICE_LEANS = 0.016;

// How far a place lies within ice that no summer melts: more than 0 where it does. `number`: that of the place, from 0 to 1.
// One of nearly 0 tells that none ever comes there, however ragged its edge is.
fn lies_as_old_ice(number: f32, dated: Dated) -> f32 {
  return select(-1.0, number + dated.ice - 2 + smoothstep(0, 0.04, number), dated.ice > 0);
}

// The surface of such ice: how steep it is along each axis, and how high.
fn hills_of_ice(own: vec3f, pixel: f32) -> vec4f {
  return hills_on_hills(60 * own + 7.7, 60 * pixel, 2, 0.45);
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
  let told = depth_of_water(seen.dated.z);
  let tells = tells_water(seen.dated.z);
  water.colour += tells * floor_shows(floor_seen(seen.dated.y, told, dated));
  if tells > 0 { water.colour = muddied(water.colour, seen.dated.y); }
  let by = lies_by(seen.dated.x, lamp_stood(dated, ICE_LAGS, own.z), ICE_COLDER, dated);
  let old = lies_as_old_ice(seen.dated.w, dated);
  var ragged = 0.0;
  if is_at_edge(by, ICE_RAGGED) || is_at_edge(old, OLD_RAGGED) { ragged = ragged_at(own.yzx + 3.1, pixel); }
  // On the deep sea the edge of what stays is broken up. A lake and a shallow sea lie under the same glacier as the land
  // round them.
  let deep = smoothstep(130, 150, told) * (1 - is_inland(seen.dated.z));
  let stays = smoothstep(-2 * EDGE, 2 * EDGE, old + OLD_RAGGED * ragged * deep);
  let much = max(covers(by, ragged, ICE_RAGGED, dated) * tells, stays);
  if much <= 0 { return water; }
  // Floes lie at its edge, with dark water between them. Nothing drifts under a glacier.
  let floe = mud(140 * own, 140 * pixel);
  let gap = 0.30 * (1 - much);
  let apart = smoothstep(gap - 0.03, gap + 0.05, floe.x) * smoothstep(-0.12, 0.12, 1.25 * much - floe.z);
  let drifts = 0.85 * smoothstep(0.30, 0.10, 140 * pixel) * (1 - smoothstep(0.8, 1, much));
  let lies = mix(much, apart, drifts * select(1, deep, stays > 0));
  var ice = Skin(vec3f(0.74, 0.82, 0.88) * (0.93 + 0.14 * floe.z), 0.12, vec3f(0), 1, vec3f(0), 0);
  // Where it stays for good it grows together, snow lies on it, and it goes over into the ice on land.
  let grown = smoothstep(0, mix(0.02, 0.12, deep), old);
  if grown > 0 {
    let hills = hills_of_ice(own, pixel);
    ice = mixed(ice, Skin(OLD_SNOW * (1 + 0.05 * hills.w), 0, ICE_LEANS * hills.xyz, 1, vec3f(0), 0), grown);
  }
  return mixed(water, ice, lies);
}
