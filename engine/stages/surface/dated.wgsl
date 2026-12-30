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
    // Break up the broad light of a town until its streets take over. This texture stays
    // on the globe, fades by pixel size and cannot put a lamp on unlit land.
    if seen.gives.r > 0 && look > 4 {
      let cluster = hills(195 * own, 195 * pixel).w + hills(850 * own, 850 * pixel).w;
      seen.gives *= exp2(2.8 * cluster * smoothstep(4, 7, look));
    }
  }
  if dated.sea < 0 && told < STAYS { seen = fallen_dry(seen, told, dated, own, pixel); }
  // Close by only the shore itself makes water paler, as it does where the ground is drawn by itself.
  let wide = pixel * min(eye.pixels.x, eye.pixels.y);
  seen.shoal = shoal(depth_at_date(told, dated)) * smoothstep(CLOSE_BY.x, CLOSE_BY.y, wide);
  if seen.land > 0 {
    let numbers = seen.dated;
    seen.colour = thinned(by_season(seen.colour, numbers.y, dated), numbers.x, dated);
    // Less of it holds where the ground is steep.
    let steep = smoothstep(0.25, 1.1, length(seen.rises));
    var cold = numbers.x;
    // Even while a height survey loads, keep mapped ridges all the way down.
    let relief = smoothstep(0.37, 1.05, seen.mapped / pixel);
    let broken = relief * smoothstep(0.005, 0.055, seen.rugged);
    var shade = vec3f(1);
    var holds = 1.0;
    if broken > 0 {
      // At the edge of the map's detail, finer folds follow the mountains. Farther down the sides of a
      // valley these stay green. Where snow lasts for much of the year, stone shows through.
      let folds = folds_of_land(own, pixel);
      let ridge = folds.w - 0.25 * seen.valley;
      let floor = 1 - 0.76 * seen.valley;
      holds -= 0.7 * broken * (1 - smoothstep(-0.36, 0.12, ridge));
      let high = smoothstep(0.26, 0.63, cold + 0.16 * ridge);
      let stone = vec3f(0.153, 0.145, 0.139);
      let grass = seen.colour * vec3f(0.49, 0.75, 0.77);
      let side = mix(grass, stone, smoothstep(-0.24, 0.36, ridge + high - 0.53));
      seen.colour = mix(seen.colour, side * max(0.40, 1 + 0.82 * ridge), 0.84 * broken);
      seen.leans = mix(seen.leans, seen.leans / sqrt(1 + dot(seen.leans, seen.leans))
        + 0.16 * folds.xyz, broken) * mix(1, floor, broken);
      let face = seen.leans - own * dot(own, seen.leans);
      let sun = dot(dated.lamp, face);
      let bright = smoothstep(-0.53, 0.53, -sun);
      let light = mix(vec3f(0.39, 0.51, 0.65), vec3f(1.68, 1.56, 1.38), bright);
      shade = mix(shade, light, broken);
      cold += 0.215 * broken * ridge * smoothstep(0.18, 0.47, cold);
    }
    let snow = holds * snow_on_land(cold, own, pixel, dated) * (1 - 0.55 * steep);
    // On paper snow is what is left of the paper, and it takes shade like any other wash.
    seen.colour = shade * snowed(seen.colour, snow);
    seen.leans *= 1 - 0.25 * snow;
    seen.buried = snow;
  }
  return under_old_ice(seen, dated, own, pixel);
}
// The steps of these ridges are fixed on the globe, so the detail never moves when a finer tile arrives.
fn folds_of_land(own: vec3f, pixel: f32) -> vec4f {
  let broad = hills(191 * own + 8.1, 191 * pixel);
  let big = mountains(286 * own + 0.07 * broad.xyz, 286 * pixel);
  let small = mountains(1280 * own.yzx + 2.3, 1280 * pixel).zxyw;
  let fine = mountains(5100 * own.zxy + 5.1, 5100 * pixel).yzxw;
  let more = 0.32 + 1.3 * big.w;
  let top = 0.30 + 1.2 * small.w;
  let slope = 0.62 * broad.xyz + 1.08 * big.xyz + more * (0.75 * small.xyz + top * 0.62 * fine.xyz);
  let high = 0.36 * broad.w + big.w - 0.556 + more * (0.52 * (small.w - 0.55) + top * 0.29 * (fine.w - 0.55));
  return vec4f(slope, high);
}

const LASTING = 0.75;
// Widths of the picture, against the radius of the ball.
const CLOSE_BY = vec2f(0.003, 0.012);
const OLD_RAGGED = 0.28;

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
  let lies = mix(much, on_floe(much, floe, 140 * pixel), select(1, deep, stays > 0));
  var ice = Skin(WHITE_ICE * (0.93 + 0.14 * floe.z), 0.12, vec3f(0), 1, vec3f(0), 0);
  // Where it stays for good it grows together, snow lies on it, and it goes over into the ice on land.
  let grown = smoothstep(0, mix(0.02, 0.12, deep), old);
  if grown > 0 {
    let hills = hills_of_ice(own, pixel);
    ice = mixed(ice, Skin(OLD_SNOW * (1 + 0.05 * hills.w), 0, ICE_LEANS * hills.xyz, 1, vec3f(0), 0), grown);
  }
  return mixed(water, ice, lies);
}

// heights tiles
// The relief belongs to the same land as the dated map. The material follows
// the measured slope. Small variations are fixed to the body, never to a
// tile or a zoom step. The old ice mask wins over exposed ground.
fn on_survey(map:FromAbove, source:FromAbove, dated:Dated, own:vec3f, moved:vec3f, pixel:f32) -> FromAbove {
  let terrain = relief_near(own,moved);
  // A change of date can leave only the coarse colour for a few frames.
  // The survey has its own coverage and fade. Keep its slopes on land.
  let weight = terrain.weight*source.land;
  if weight<=0 { return map; }
  let slope = terrain.shape.xy;
  let grade = length(slope);
  let high = terrain.shape.z/survey_grid.metres;
  let crest = clamp(terrain.shape.w,-0.65,0.65);
  let steep = smoothstep(0.15,0.78,grade);
  let east = normalize(vec3f(-own.y,own.x,0));
  let north = cross(own,east);
  let rise = east*slope.x + north*slope.y;
  let close = 1-smoothstep(0.000016,0.00025,pixel);
  let cut = mountains(own*11600, pixel*11600);
  let fissure = mountains(TURNED*own*43800, pixel*43800);
  let fine = hills(own.zxy*142000,pixel*142000);
  let flecks = close*(cut.w-0.55+0.58*(fissure.w-0.55)+0.31*fine.w);
  let season = lamp_stood(dated,SNOW_LAGS,own.z);
  let belt = smoothstep(0.25,1.0,abs(own.z));
  let summits = high*10000 + 0.51*flecks;
  let snowline = 7.39 - 5.48*belt + 1.96*(1-smoothstep(0.24,0.68,belt))
    + 2.4*season - 1.42*dated.ice;
  let above = summits - snowline;
  let alpine = smoothstep(-1.98,-0.86,above);
  let wild = max(alpine,smoothstep(0.028,0.22,max(grade,length(terrain.broad))));
  let rock = max(smoothstep(0.46,0.85,grade+0.32*flecks),
     smoothstep(-1.23,-0.47,above+0.39*steep));
  let evergreen = mix(vec3f(0.018,0.047,0.039),vec3f(0.060,0.097,0.067),
      smoothstep(-0.32,0.27,flecks+0.37*slope.y));
  let dry = max(is_desert(source.colour),
     smoothstep(0.86,1.18,source.colour.r/max(0.01,source.colour.g)) * (1-smoothstep(0.27,0.42,greyness(source.colour))));
  let wood = mix(evergreen,source.colour,0.18+0.82*dry);
  let grass = mix(wood,vec3f(0.118,0.133,0.078),0.83*alpine);
  let cliff = mix(vec3f(0.077,0.081,0.092),vec3f(0.246,0.211,0.172),
     smoothstep(-0.39,0.25,flecks + 0.28*(1-steep)));
  let ochre = mix(source.colour,cliff*vec3f(1.26,0.72,0.53),0.58);
  let base = mix(mix(grass,cliff,rock),ochre,dry*(1-alpine));
  let bare = thinned(by_season(base,source.dated.y,dated),source.dated.x,dated);
  let sheltered = smoothstep(-0.54,0.33,above-0.54*steep-0.25*crest);
  let winter = snow_on_land(source.dated.x,own,pixel,dated);
  let snow = max(sheltered,winter*(0.86+0.14*sheltered))*(1-smoothstep(0.56,1.14,grade));
  // Keep the dated ice extent. Differentiate exposed rock, shaded ice
  // and snow in the interior, with a broken margin at the source edge.
  let edge_of_ice = lies_as_old_ice(source.dated.w,dated);
  let ice = smoothstep(-0.015,0.034,edge_of_ice+0.019*flecks);
  let ridge = smoothstep(0.47,0.94,grade+0.21*crest);
  let cover = max(ice*(1-0.8*ridge),snow);
  let frost = mix(vec3f(0.74,0.82,0.91),vec3f(0.44,0.59,0.73),ice);
  let land = mix(bare,frost,cover);
  // Oblique cartographic key for ridge readability even at high noon.
  // The final pass still uses the actual lamp and local time.
  let turn = dot(vec2f(0.78,-0.63),slope + 0.22*terrain.broad);
  let oblique = mix(1.0,2.7,ice);
  let sun = smoothstep(-0.46,0.52,oblique*(turn + 0.32*crest));
  let shadow = mix(vec3f(0.255,0.36,0.56),vec3f(1.67,1.53,1.35),sun);
  // A few metres of variation below the survey's sampling interval.
  // Rock fractures and tree crowns hold their places through the zoom.
  let canopy = hills(own*374000, pixel*374000);
  let crag = mountains(own.zxy*177000 + 0.19*fissure.yzx, pixel*177000);
  let distant_grain = smoothstep(0.000000045,0.00000022,pixel);
  let grain = mix(0.35*canopy.w,0.52*(crag.w-0.55),rock)*distant_grain;
  let edge = 1 + 0.56*crest + (0.39-0.23*cover)*flecks + close*grain*(1-0.7*cover);
  let shade = shadow*edge;
  var seen = map;
  let strength = weight * max(ice,max(wild,0.66*smoothstep(0,0.11,grade)));
  // A cartographic centreline can run beside a separately surveyed water
  // polygon. Let the bank own the magnified view there.
  let detailed = 1-smoothstep(0.002,0.009,pixel*min(eye.pixels.x,eye.pixels.y));
  let shore_distance = abs(map.off)*pixel;
  let beside = 1-smoothstep(0.000115,0.00024,shore_distance);
  // When a line is less precise than a valley, a magnified stroke cuts
  // through the hillsides. Retire that symbol as the survey takes over.
  let overdraw = smoothstep(0.026,0.11,source.mapped/max(0.000001,survey_grid.width/survey_grid.metres));
  seen.lines.x *= 1 - weight*max(detailed*beside,overdraw);
  seen.colour = mix(map.colour,land*max(shade,vec3f(0.09))*outcrop(moved,pixel,grade,rock,cover),strength);
  seen.rises = mix(map.rises,slope,weight);
  seen.leans = mix(map.leans,(1-0.46*ice)*rise*1.08/sqrt(1+dot(rise,rise)),weight);
  seen.buried = mix(map.buried,max(cover,1-distant_grain),strength);
  return seen;
}

// Small folds and broken ledges below the resolution of the elevation
// grid. Add the eye displacement before scaling. A period of 192 metres
// is a whole number of repeats for each brick at every frequency here.
fn outcrop(moved:vec3f,pixel:f32,grade:f32,rock:f32,snow:f32) -> vec3f {
  let metres=survey_grid.metres;
  let sample_size=metres*pixel;
  let much=1-smoothstep(0.55,2.8,sample_size);
  if much<=0 { return vec3f(1); }
  let p=survey_grid.phase.xyz+moved*metres;
  let fault=mountains(p*0.0625,sample_size*0.0625);
  let lip=mountains(p.zxy*0.25+0.11*fault.xyz,sample_size*0.25);
  let rubble=hills(p.yzx+0.065*lip.yzx,sample_size);
  let stone=mud(p*0.5+0.055*fault.xyz,sample_size*0.5);
  let grit=hills(p.zxy*4,sample_size*4);
  let cut=smoothstep(0.013,0.092+sample_size*0.45,stone.x);
  let chalk=clamp(0.44*fault.w+0.45*lip.w+0.17*rubble.w,0,1);
  let face=dot(fault.xyz+0.55*lip.yzx+0.32*rubble.zxy+0.1*grit.yzx,vec3f(0.68,-0.4,0.28));
  let bedding=0.34*(1-cut)*(1-smoothstep(0.08,0.6,sample_size));
  let crag=max(rock,smoothstep(0.18,0.65,grade));
  let light=clamp(1+0.44*tanh(clamp(face*0.76,-10,10))+0.8*(chalk-0.49)+0.24*grit.w-bedding,0.35,1.85);
  let tint=mix(vec3f(0.83,0.92,1.07),vec3f(1.07,1.01,0.89),smoothstep(0.17,0.74,chalk));
  return mix(vec3f(1),light*tint,much*(0.45+0.54*crag)*(1-0.34*snow));
}

// heights end

// heights ages
// Land on a moving sheet. Reconstructed heights determine where the
// uplands are. Ridges, ravines and ground textures follow the same sheet
// at every date. Its climate and palaeolatitude still govern snow and colour.
fn carried_land(original:Skin, here:Spot, moved:vec3f) -> Skin {
  let own=here.at;
  let survey=relief_near(own,moved);
  if survey.weight<=0 {return original;}
  let ridge=mountains(own*84,here.pixel*84);
  let spine=mountains(own.zxy*560+ridge.yzx*0.14,here.pixel*560);
  let cut=mountains(own.yxz*3100+spine.zxy*0.095,here.pixel*3100);
  let wash=hills(own*13200,here.pixel*13200);
  let height=survey.shape.z/survey_grid.metres;
  let high=smoothstep(0.00002,0.00032,height);
  let base=survey.shape.xy+0.15*survey.broad;
  let steep=length(base);
  let up=max(high,smoothstep(0.015,0.28,steep));
  let accent=0.37*ridge.w+0.36*spine.w+0.27*cut.w-0.47;
  let polar=abs(here.north);
  let snowline=mix(0.00086,0.00006,smoothstep(0.34,1.11,polar));
  let ice=smoothstep(-0.00006,0.000028,height-snowline+0.00019*accent)*(1-smoothstep(0.64,1.25,steep));
  let rock=smoothstep(0.34,0.89,0.61*up+steep+0.53*accent);
  let leaf=mix(original.colour,vec3f(0.056,0.089,0.045),0.28*up);
  let cliff=mix(vec3f(0.074,0.081,0.091),vec3f(0.29,0.227,0.15),smoothstep(-0.36,0.26,accent+0.3*wash.w));
  let land=mix(mix(leaf,cliff,rock),vec3f(0.73,0.826,0.901),ice);
  let east=normalize(vec3f(-own.y,own.x,0));
  let north=cross(own,east);
  let strength=0.028+0.096*up;
  let folds=(ridge.xyz*0.52+spine.yzx*0.85+cut.yxz*0.58+0.33*wash.xyz)*strength;
  let slopes=base + vec2f(dot(folds,east),dot(folds,north));
  let facing=dot(slopes,vec2f(0.78,-0.63))+0.37*survey.shape.w;
  let slope_light=smoothstep(-0.31,0.42,facing);
  let shadow=mix(vec3f(0.26,0.36,0.55),vec3f(1.74,1.56,1.36),slope_light);
  let tint=shadow*clamp(1+0.83*accent+0.39*wash.w+0.66*survey.shape.w,0.37,1.68);
  var result=original;
  let ground=land*tint*outcrop(moved,here.pixel,steep,rock,ice);
  result.colour=mix(original.colour,ground,survey.weight);
  let lean=(east*slopes.x+north*slopes.y)/sqrt(1+dot(slopes,slopes));
  result.leans=mix(original.leans,lean,survey.weight);
  return result;
}

// heights end

// heights survey
// Subtle relief in deep open water at regional scale. The time-dependent
// coast, water colour, specular surface and ice keep their own authority.
fn sea_floor(water: Skin, own:vec3f, pixel:f32) -> Skin {
  let visible=survey_grid.atlas.x*smoothstep(0.004,0.04,survey_grid.width/survey_grid.metres);
  if visible<=0 {return water;}
  let bed=whole_relief(own);
  let depth=-bed.shape.z/survey_grid.metres;
  let shelf=smoothstep(0.00002,0.00019,depth);
  let dark=smoothstep(0.00035,0.0013,depth);
  let side=tanh(clamp(dot(bed.shape.xy,vec2f(2.5,-2.2))+1.4*bed.shape.w,-10,10));
  let tint=vec3f(0.90,1.13,1.18)+vec3f(0.35,0.44,0.37)*side-vec3f(0.23,0.35,0.13)*dark;
  var result=water;
  result.colour*=mix(vec3f(1),tint,visible*shelf*(1-smoothstep(0.009,0.02,pixel)));
  return result;
}
// heights end
