// Old ice, and what it holds.
//
// The line of sight goes in through one side and is bent there. Then it runs on through the ice, past bubbles that lie in
// layers, through healed cracks and through a band of ash, until it comes to snow or leaves on the far side. Clear ice takes
// the red out of light first, so all is bluer the further off it lies.
//
// All of this is told in hundredths of a metre. The recipe says how long one of them is, in the field `wide`.

const ICE_BENDS = 1.31;
// How much of red, green and blue light is lost on so long a way.
const ICE_TAKES = vec3f(0.42, 0.105, 0.040);
// The line of sight is stopped so often, and so far apart, to ask what lies there.
const ICE_STOPS = 12;
const ICE_APART = 0.56;

// How deep the snow lies, up to where it has become ice.
fn snow_deep(at: vec2f) -> f32 {
  return 1.22 + 0.26 * waves(vec3f(at * 0.55, 3.1)).x + 0.07 * waves(vec3f(at * 2.3, 7.7)).y;
}

// How high the wind has left the snow: a few long ridges that lie along the wind, steep on one side, and a low drift.
fn snow_high(at: vec2f) -> f32 {
  let along = 0.94 * at.x + 0.34 * at.y;
  let across = 0.94 * at.y - 0.34 * at.x;
  let broad = waves(vec3f(along * 0.07, across * 0.21, 1.7));
  let bent = across * 0.46 + 0.55 * broad.x + 0.22 * waves(vec3f(along * 0.21, across * 0.55, 8.2)).z;
  let long = waves(vec3f(along * 0.075, bent, 5.3));
  // It rises slowly and falls at once.
  let ridge = smoothstep(-0.55, 0.28, long.x) * smoothstep(0.52, 0.26, long.x) * smoothstep(-0.35, 0.25, long.y);
  return 0.24 * broad.y + 0.20 * ridge + 0.016 * waves(vec3f(along * 0.8, across * 4.6, 2.2)).x;
}

// Grains of snow. Each is a small ball, and some throw the lamp straight to the eye.
fn snow_looked(speck: Speck, at: vec3f, pixel: f32, wash: vec3f, facing: vec3f, deep: f32) -> Looked {
  var out = Looked(wash, 0.75, facing, 0.0, 0);
  // From far off only the hollows between the grains show, as a faint grain.
  let near = smoothstep(0.030, 0.010, pixel);
  if (near > 0) {
    let shaken = at / 0.060 + 0.42 * waves(at / 0.115) + 0.9 * waves(at / 0.42);
    let grain = nearest_ball(shaken);
    let dark = smoothstep(0.38, 0.74, grain.w) * (0.6 + 0.6 * waves(at / 0.23).y);
    out.wash *= 1 - 0.26 * dark * near;
    out.facing = normalize(facing + 0.44 * near * (grain.xyz / max(grain.w, 0.05)) * smoothstep(0.05, 0.4, grain.w));
  }
  // Light that has gone some way through snow comes back blue.
  out.wash *= mix(vec3f(1), vec3f(0.60, 0.83, 0.95), saturate(deep));
  out.glow = 0.075 * saturate(deep);
  out.glow += 2.4 * snow_sparks(at, pixel) * saturate(speck.facing.z + 0.35);
  return out;
}

// Sparks: flat sides of grains that happen to face right. They are about as large as a pixel at any size. So two frames of cells
// lie over each other, one twice as wide as the other, and with a zoom the one goes over into the other.
fn snow_sparks(at: vec3f, pixel: f32) -> f32 {
  let size = log2(max(pixel, 0.0015) * 3.2);
  var sum = 0.0;
  for (var nth = 0; nth < 2; nth += 1) {
    let each = exp2(floor(size) + f32(nth));
    let shows = select(1 - fract(size), fract(size), nth == 1);
    let cell = floor(at / each);
    let some = chances(corner_seed(vec3i(cell) + 7));
    if (some.x < 0.978) { continue; }
    let far = length(at / each - cell - 0.5);
    let blink = 0.5 + 0.5 * sin(TURN * (picture.beat * (1 + floor(3 * some.y)) + some.z));
    sum += shows * smoothstep(0.42, 0.10, far) * blink * blink;
  }
  return sum;
}

// The light in the ice at a place, `down` under the snow. It comes down from there in soft shafts.
fn ice_light(at: vec3f, down: f32, lamp: vec3f) -> vec3f {
  let slant = lamp.xy / max(lamp.z, 0.35) * 0.55;
  let shaft = waves(vec3f((at.xy + slant * down) * 0.62, 11.3)).x;
  let falls = exp(-max(down, 0.0) * vec3f(1.15, 0.40, 0.21));
  return vec3f(0.95, 1.18, 1.22) * falls * (0.52 + 1.00 * smoothstep(-0.30, 0.50, shaft)) + vec3f(0.001, 0.034, 0.082);
}

// How much higher the layers of the ice lie at a place than they would if they were level.
fn ice_bend(at: vec3f) -> f32 {
  return 0.11 * at.x + 0.05 * at.y + 0.16 * waves(vec3f(at.xy * 0.33, 0.7)).x;
}

// How many bubbles there are in the layer at a height: next to none, or white with them. A clear layer and a white one are a year.
fn ice_year(high: f32) -> f32 {
  let year = high / 1.42 + 0.18 * sin(1.9 * high + 0.6);
  let share = abs(fract(year) - 0.5) * 2;
  let own = chance(u32(i32(floor(year)) + 512));
  return smoothstep(0.36 + 0.24 * own, 0.10, share) * (0.60 + 0.40 * chance(u32(i32(floor(year)) + 777)));
}

// What the ice sees round it. Toward the lamp stands a bright window, light comes from above, and below it is deep blue. Straight
// ahead it is what lies behind everything.
fn ice_round(way: vec3f, sight: vec3f) -> vec3f {
  let lean = picture_way(turned(turn_of_piece, way));
  let seen_from = picture_way(turned(turn_of_piece, sight));
  let dark = samples[which].dark;
  let light = samples[which].light;
  let toward = dot(lean, picture.lamp.xyz);
  var sky = mix(dark * 0.7, light * 1.15, smoothstep(-0.65, 0.95, toward));
  sky += vec3f(1.55, 1.68, 1.72) * smoothstep(0.80, 0.90, toward);
  sky += light * 1.1 * pow(saturate(dot(lean, vec3f(0.780, -0.440, -0.445))), 7.0);
  let point = -seen_from.xy / max(picture.perspective, 0.01);
  let there = point + clamp(lean.xy / max(-lean.z, 0.2) + seen_from.xy, vec2f(-1.4), vec2f(1.4)) * 0.9;
  return mix(behind(there), sky, smoothstep(-0.92, -0.62, lean.z));
}

// The side that the eye looks in through, without the round edge that the light has made of it.
fn ice_side_in(speck: Speck) -> vec3f {
  let start = speck.place - speck.middle;
  var flat_in = speck.facing;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (dot(speck.facing, flat.xyz) > 0.6 && abs(flat.w - dot(start, flat.xyz)) < 0.002 * speck.each) { flat_in = flat.xyz; }
  }
  return flat_in;
}

// The side that a line of sight comes to inside a solid, and how far off that is, counted in `each`.
fn ice_side_out(speck: Speck, at: vec3f, way: vec3f) -> vec4f {
  var room = 1e9;
  var out = vec3f(0, 0, 1);
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let toward = dot(way, flat.xyz);
    let there = (flat.w / speck.each - dot(at, flat.xyz)) / max(toward, 1e-5);
    if (toward > 1e-5 && there < room) {
      room = there;
      out = flat.xyz;
    }
  }
  return vec4f(out, max(room, 0.0));
}

// What the line of sight has met so far: its light, and how much of what lies behind still shows.
struct IceSeen {
  light: vec3f,
  left: vec3f,
}

// The light that comes from a bubble of air in clear ice, and how much of what lies behind it hides. Near its rim it throws back
// all that comes to it. So it is silver there: bright above, where the light comes from, and dark below. Through its middle one
// looks out on the far side. The lamp stands in it twice, on the near wall and on the far one.
fn air_light(way: vec3f, out: vec3f) -> vec4f {
  let aside = sqrt(max(1 - dot(way, out) * dot(way, out), 0.0));
  let mirrored = picture_way(turned(turn_of_piece, reflect(way, out)));
  let faces = picture_way(turned(turn_of_piece, out));
  let dark = samples[which].dark;
  let light = samples[which].light;
  let above = smoothstep(-0.30, 0.75, dot(mirrored, vec3f(-0.487, 0.844, 0.225)));
  let below = pow(saturate(dot(mirrored, vec3f(0.640, -0.600, -0.480))), 3.0);
  let rim = smoothstep(0.62, 0.79, aside);
  let ring = mix(dark * 0.8, vec3f(1.02, 1.16, 1.20), above) + light * 1.1 * below;
  let spark = smoothstep(0.975, 0.992, dot(mirrored, picture.lamp.xyz)) + 0.55 * smoothstep(0.90, 0.99, dot(faces, vec3f(0.33, -0.40, 0.855)));
  let middle = mix(dark * 0.9, light * 0.55, 0.5 - 0.5 * dot(faces, vec3f(-0.5, 0.8, 0.2)));
  let bright = mix(middle, ring, rim) + vec3f(1.5, 1.6, 1.6) * spark * (1 - rim);
  return vec4f(bright, max(0.30 + 0.70 * rim, saturate(spark)));
}

// The bubbles of one stop, in a frame of cells on a plane through it. `flat` is the side that the eye looks in through.
fn ice_bubbles(at: vec3f, way: vec3f, flat: vec3f, each: f32, least: f32, bend: f32, nth: u32, pixel: f32, seen: ptr<function, IceSeen>) {
  let along = normalize(select(vec3f(-flat.y, flat.x, 0), vec3f(1, 0, 0), abs(flat.z) > 0.9));
  let up = cross(flat, along);
  let on_plane = vec2f(dot(at, along), dot(at, up)) / each + 0.37 * f32(nth % 7u);
  let cell = floor(on_plane);
  let some = chances(corner_seed(vec3i(vec2i(cell), i32(nth) * 5 + i32(100 * each))));
  let middle = cell + 0.5 + 0.40 * (some.xy - 0.5);
  let shift = (middle - on_plane) * each;
  let there = at + along * shift.x + up * shift.y;
  let much = ice_year(there.z + bend);
  if (some.z > least + (1 - least) * much) { return; }
  let size = fract(some.x * 13.7 + some.y * 7.9);
  let radius = each * mix(0.07, 0.24, size * size);
  let shows = smoothstep(0.55, 1.30, radius / pixel);
  if (shows <= 0) { return; }
  let between = there - at;
  let ahead = dot(between, way);
  let off = between - ahead * way;
  let aside = length(off) / radius;
  if (aside >= 1) { return; }
  let out = -off / radius - way * sqrt(max(1 - aside * aside, 0.0));
  let look = air_light(way, out);
  let hides = look.a * shows * smoothstep(1.0, 1 - clamp(1.2 * pixel / radius, 0.05, 0.9), aside);
  (*seen).light += (*seen).left * hides * look.rgb;
  (*seen).left *= 1 - hides;
}

// A crack that has healed: a flat, ragged face inside the ice, fringed at its edge. It flashes where it mirrors the lamp.
fn ice_crack(at: vec3f, way: vec3f, room: f32, middle: vec3f, flat: vec3f, wide: f32, pixel: f32, lamp: vec3f, light: vec3f) -> vec4f {
  let toward = dot(way, flat);
  let far = dot(middle - at, flat) / select(toward, 1e-4, abs(toward) < 1e-4);
  if (far < 0.02 || far > room) { return vec4f(0, 0, 0, -1); }
  let there = at + far * way - middle;
  let along = normalize(cross(flat, vec3f(0.2, 0.1, 1)));
  let up = cross(flat, along);
  let on = vec2f(dot(there, along), dot(there, up) * 2.1) / wide;
  let round = pow(pow(abs(on.x), 1.35) + pow(abs(on.y), 1.35), 0.74);
  if (round > 1.35) { return vec4f(0, 0, 0, -1); }
  let lobes = 0.20 * waves(vec3f(on * 1.6, 9.1) + 11 * flat).x + 0.07 * waves(vec3f(on * 6.5, 3.3)).y + 0.02 * waves(vec3f(on * 23, 3.3)).y;
  let inside = 1 + lobes - round;
  let rim = pixel / wide * 1.5;
  if (inside < 0) { return vec4f(0, 0, 0, -1); }
  let shows_rim = smoothstep(-0.25, 0.30, waves(vec3f(on * 2.3, 6.1)).z);
  let edge = smoothstep(max(rim, 0.012), 0.0, inside) * (0.25 + 0.75 * shows_rim);
  // The crack ran on in jolts, and has left a rib at each. Between them it is as smooth as glass.
  let from_start = length(on + vec2f(0.75, 0.30));
  let rib = 1 - abs(2 * fract(from_start * 6.5 + 0.5 * waves(vec3f(on * 1.9, 2.0)).x) - 1);
  let wavy = waves(vec3f(on * 2.1, 4.4)) + 0.5 * waves(vec3f(on * 5.3, 1.4));
  let leans = normalize(flat + 0.26 * wavy + 0.10 * (rib - 0.5) * vec3f(1, 1, 0));
  let mirrored = reflect(way, leans);
  let flash = smoothstep(0.80, 0.965, dot(mirrored, normalize(lamp + vec3f(0, 0, 0.55))));
  let open = smoothstep(0.55, 0.02, inside);
  let fine_rib = smoothstep(0.80, 1.0, rib) * smoothstep(3.0, 1.0, rim * 6.5);
  let hides = saturate(0.035 + 0.10 * open + 0.62 * flash * (0.35 + 0.65 * rib) + 0.16 * fine_rib + 0.62 * edge);
  let bright = light * 1.15 + vec3f(0.82, 1.0, 1.04) * (0.04 + 1.05 * flash + 0.22 * fine_rib + 0.42 * edge);
  return vec4f(bright, hides);
}

// Two cracks: where the middle of each lies, and which way it faces.
const CRACK_A = vec3f(-2.2, -1.5, 0.1);
const CRACK_A_FLAT = vec3f(-0.4703, -0.5110, 0.7195);
const CRACK_B = vec3f(1.7, -1.7, -1.9);
const CRACK_B_FLAT = vec3f(0.6180, -0.6880, 0.3800);

// A band of ash. It lies aslant, and is made of specks.
const ASH_FLAT = vec3f(0.2607, 0.1005, 0.9602);
const ASH_AT = -1.05;
const ASH_THICK = 0.17;

// A small stone that the ice has carried along: an egg with rough sides. Tells how far off it is, or less than 0.
const STONE = vec3f(-3.00, -2.72, -3.05);
const STONE_WIDE = vec3f(0.62, 0.46, 0.40);

fn ice_stone(at: vec3f, way: vec3f) -> f32 {
  let from_it = (at - STONE) / STONE_WIDE;
  let along = way / STONE_WIDE;
  let square = dot(along, along);
  let half = dot(from_it, along);
  let root = half * half - square * (dot(from_it, from_it) - 1);
  return select(-1.0, (-half - sqrt(max(root, 0.0))) / square, root > 0);
}

fn stone_light(there: vec3f, pixel: f32, lamp: vec3f, light: vec3f) -> vec3f {
  let on = (there - STONE) / STONE_WIDE;
  let rough = cloudy(there, 0.42, pixel, 0.62);
  let out = normalize(on / STONE_WIDE + 0.75 * rough);
  let vein = smoothstep(0.10, 0.02, abs(dot(on, vec3f(0.35, 0.5, 0.79)) + 0.12 * rough.y - 0.15));
  let wash = mix(vec3f(0.30, 0.165, 0.085) * (1 + 0.45 * rough.x), vec3f(0.62, 0.55, 0.46), vein);
  return wash * (light * 0.9 + vec3f(1.35, 1.30, 1.2) * pow(saturate(0.15 + 0.85 * dot(out, lamp)), 1.4) + 0.05);
}

fn icy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let each = speck.each;
  let eye = speck.eye;
  let lamp = speck.lamp;
  let pixel = speck.pixel / each;
  let at = speck.place / each;
  var top = at.z;
  if (!speck.goes_on) {
    for (var side = 0u; side < speck.sides.y; side += 1) {
      let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
      if (flat.z > 0.999) { top = (speck.middle.z + flat.w) / each; }
    }
  }
  let deep = top - at.z;
  let snow = snow_deep(at.xy);
  if (deep < snow) {
    if (deep < 0.01 || speck.facing.z > 0.9) {
      // The face that a person has come down to.
      let step = max(0.05, 1.5 * pixel);
      let here = snow_high(at.xy);
      let slope = vec2f(snow_high(at.xy + vec2f(step, 0)) - here, snow_high(at.xy + vec2f(0, step)) - here) / step;
      let hollow_there = smoothstep(0.02, -0.22, here);
      // A side that leans away from the lamp is lit by the sky alone, and is blue.
      let leans = normalize(vec3f(-slope * 2.4, 1));
      let away = saturate(2.2 * (lamp.z - dot(leans, lamp)));
      return snow_looked(speck, at, pixel, stuff.wash * (0.80 + 0.16 * here), leans, max(0.36 * hollow_there, 0.85 * away));
    }
    // Cut through, it shows how it was laid down, storm by storm.
    let beds = waves(vec3f(at.xy * 0.4, at.z * 7.5));
    let fine = waves(vec3f(at.xy * 0.7, at.z * 19.0)).x * smoothstep(0.05, 0.012, pixel);
    let wash = stuff.wash * (0.95 + 0.045 * beds.x + 0.05 * fine);
    return snow_looked(speck, at, pixel, wash, normalize(speck.facing + vec3f(0, 0, 0.34 + 0.06 * beds.y)), smoothstep(0.30, 1.0, deep / snow));
  }

  // The side that the eye looks in through, without its round edge.
  let start = (speck.place - speck.middle) / each;
  let flat_in = ice_side_in(speck);
  // A saw has cut it, and it has melted a little since. So it is smooth, with long soft waves.
  let wavy = waves(at * 0.8) + 0.35 * waves(at * 2.9);
  let uneven = normalize(mix(flat_in, speck.facing, 0.6) + 0.020 * wavy);
  var way = refract(-eye, uneven, 1 / ICE_BENDS);
  var set_out = start;
  var seen = IceSeen(vec3f(0), vec3f(1));
  let lower = (speck.middle.z) / each;
  var flat_now = flat_in;

  for (var leg = 0u; leg < 2u; leg += 1) {
    let side_out = ice_side_out(speck, set_out, way);
    let out = side_out.xyz;
    var room = side_out.w;
    // Going up, it comes to the snow first.
    var meets_snow = false;
    if (way.z > 0.02) {
      let there = (top - lower - 1.22 - set_out.z) / way.z;
      if (there < room) {
        room = max(there, 0.0);
        meets_snow = true;
      }
    }
    let first = set_out + vec3f(0, 0, lower);
    // The cracks and the ash lie at places of their own. Each comes in where it stands between two stops.
    let crack_a = ice_crack(first, way, room, CRACK_A, CRACK_A_FLAT, 2.9, pixel, lamp, ice_light(first, 2.0, lamp));
    let crack_b = ice_crack(first, way, room, CRACK_B, CRACK_B_FLAT, 2.5, pixel, lamp, ice_light(first, 3.0, lamp));
    let slant = dot(way, ASH_FLAT);
    let to_ash = (ASH_AT - dot(first, ASH_FLAT)) / select(slant, 1e-4, abs(slant) < 1e-4);
    let to_stone = ice_stone(first, way);
    let bend_here = ice_bend(first);
    let bend_there = ice_bend(first + room * way);
    // How much more or less snow lies over it than elsewhere.
    let under = 1.22 - snow_deep(first.xy + 0.3 * room * way.xy);
    var is_past_a = false;
    var is_past_b = false;
    var is_past_ash = to_ash < 0 || to_ash > room;
    let straight = max(abs(dot(way, flat_now)), 0.3);
    var gone = 0.0;
    let stops = select(5, ICE_STOPS, leg == 0u);
    let apart = select(1.4, ICE_APART, leg == 0u) / straight;
    for (var nth = 0; nth < stops; nth += 1) {
      let far = min((f32(nth) + 0.35) * apart, room);
      let step = far - gone;
      gone = far;
      let here = first + far * way;
      let down = under + (top - 1.22) - here.z;
      let light = ice_light(here, down, lamp);
      // Between two stops it is asked four times how white the ice is, or a layer would fall apart into steps.
      let bent = mix(bend_here, bend_there, far / max(room, 1e-3));
      let bend = here.z + bent;
      let falls = way.z * step;
      let much = (ice_year(bend - 0.125 * falls) + ice_year(bend - 0.375 * falls) + ice_year(bend - 0.625 * falls) + ice_year(bend - 0.875 * falls)) / 4;
      // Close to the cut side the lamp shines on the bubbles. Further in they are lost in the blue.
      let near_cut = select(0.04, exp(-far / 1.5), leg == 0u);
      let hazy = 1 - exp(-step * (0.075 + 1.35 * much * near_cut));
      seen.light += seen.left * hazy * (light * (0.62 + 0.5 * much) + vec3f(0.50, 0.76, 0.82) * much * near_cut);
      seen.left *= (1 - hazy) * exp(-step * ICE_TAKES);
      if (!is_past_ash && far >= to_ash) {
        is_past_ash = true;
        let there = first + to_ash * way;
        let long = min(ASH_THICK / max(abs(slant), 0.12), 1.2);
        let cloud = 0.62 + 0.55 * waves(there * 0.9).x + 0.35 * waves(there * 3.7).y;
        let at_cut = select(0.0, exp(-to_ash / 0.55), leg == 0u);
        var hides = 1 - exp(-long * (0.75 + 9.0 * at_cut) * max(cloud, 0.05));
        let grain = nearest_ball(there / 0.085);
        let speckled = smoothstep(0.42, 0.20, grain.w) * smoothstep(0.050, 0.018, pixel);
        hides = saturate(hides * (0.72 + 0.5 * speckled) + 0.30 * speckled);
        seen.light += seen.left * hides * mix(vec3f(0.060, 0.048, 0.040), vec3f(0.010, 0.008, 0.008), speckled) * (0.5 + 1.2 * light);
        seen.left *= 1 - hides;
      }
      if (!is_past_a && crack_a.a >= 0) {
        let to_crack = dot(CRACK_A - first, CRACK_A_FLAT) / dot(way, CRACK_A_FLAT);
        if (far >= to_crack) {
          is_past_a = true;
          seen.light += seen.left * crack_a.a * crack_a.rgb;
          seen.left *= 1 - crack_a.a;
        }
      }
      if (!is_past_b && crack_b.a >= 0) {
        let to_crack = dot(CRACK_B - first, CRACK_B_FLAT) / dot(way, CRACK_B_FLAT);
        if (far >= to_crack) {
          is_past_b = true;
          seen.light += seen.left * crack_b.a * crack_b.rgb;
          seen.left *= 1 - crack_b.a;
        }
      }
      if (to_stone > 0 && far >= to_stone && to_stone < room) {
        let there = first + to_stone * way;
        seen.light += seen.left * stone_light(there, pixel, lamp, light);
        seen.left = vec3f(0);
        break;
      }
      if (far >= room) { break; }
      if (leg == 0u) {
        ice_bubbles(here, way, flat_now, 0.62, 0.13, bent, u32(nth), pixel, &seen);
        ice_bubbles(here + 0.17 * way, way, flat_now, 0.21, 0.0, bent, u32(nth) + 40u, pixel, &seen);
        ice_bubbles(here + 0.31 * way, way, flat_now, 0.15, 0.0, bent, u32(nth) + 80u, pixel, &seen);
        ice_bubbles(here + 0.45 * way, way, flat_now, 0.12, 0.0, bent, u32(nth) + 120u, pixel, &seen);
      }
    }
    if (seen.left.b < 0.02) { break; }
    set_out += room * way;
    if (meets_snow) {
      let there = set_out + vec3f(0, 0, lower);
      seen.light += seen.left * vec3f(0.80, 0.97, 1.0) * (0.85 + 0.25 * waves(there * 1.7).x);
      seen.left = vec3f(0);
      break;
    }
    let leaves = refract(way, -out, ICE_BENDS);
    if (dot(leaves, leaves) > 0.5) {
      seen.light += seen.left * 0.92 * min(ice_round(leaves, speck.sight), vec3f(0.62));
      seen.left = vec3f(0);
      break;
    }
    way = reflect(way, out);
    flat_now = out;
  }
  // What is still in it has lost its way.
  seen.light += seen.left * vec3f(0.012, 0.090, 0.180);
  let mirrored = 0.02 + 0.98 * pow(1 - saturate(dot(uneven, eye)), 5.0);
  return clear_light(seen.light * (1 - mirrored), max(stuff.rough, 0.10), uneven);
}

// A bubble of air that is a form of its own.
fn airy(speck: Speck, plainly: Looked) -> Looked {
  return clear_light(air_light(-speck.eye, speck.facing).rgb * speck.stuff.wash, speck.stuff.rough, speck.facing);
}

// Clear ice out of which a piece has been cut, with bubbles and ice flowers in it. It is told in thousandths of a metre.
//
// The flowers: where the sun has shone into ice, it melts from within, in flat stars. All those of one crystal lie level with each
// other. Each tells its middle and its size, and which of the two crystals it lies in.
fn flower_at(nth: u32) -> vec4f {
  switch nth {
    case 0u: { return vec4f(-2.50, -0.55, 0.75, 1.20); }
    case 1u: { return vec4f(2.45, -0.75, 0.40, -1.05); }
    case 2u: { return vec4f(1.55, -1.65, -2.55, -0.80); }
    case 3u: { return vec4f(-1.35, -1.60, -2.05, 0.74); }
    case 4u: { return vec4f(-3.45, -0.90, -2.95, 0.85); }
    case 5u: { return vec4f(3.60, 0.20, -1.90, -0.74); }
    case 6u: { return vec4f(-0.95, 1.70, 1.55, 0.78); }
    default: { return vec4f(2.55, 2.10, 1.20, -0.90); }
  }
}
const MOST_FLOWERS = 8u;
const CRYSTAL_ONE = vec3f(-0.2009, -0.7233, 0.6607);
const CRYSTAL_TWO = vec3f(0.4217, -0.7029, 0.5729);
const SEAM = vec3f(0.8960, -0.1195, 0.4277);
const SEAM_AT = 0.95;

fn oval(at: vec2f, half: vec2f) -> f32 {
  return (length(at / half) - 1) * min(half.x, half.y);
}

// How far inside the rim of a flower a place lies, in shares of its size. It has six petals, and small lobes stand out from each.
fn flower_rim(on: vec2f, ferny: f32) -> f32 {
  let sector = TURN / 6;
  let turn = atan2(on.y, on.x + 1e-5);
  let own = turn - sector * round(turn / sector);
  let at = length(on) * vec2f(cos(own), abs(sin(own)));
  var far = oval(at - vec2f(0.60, 0), vec2f(0.40, mix(0.215, 0.105, ferny)));
  far = min(far, length(at) - 0.27);
  let slant = mat2x2f(0.60, -0.80, 0.80, 0.60);
  far = min(far, oval(slant * (at - vec2f(0.60, 0.10)), vec2f(mix(0.10, 0.20, ferny), 0.066)));
  far = min(far, oval(slant * (at - vec2f(0.76, 0.08)), vec2f(mix(0.08, 0.145, ferny), 0.056)));
  far = min(far, oval(slant * (at - vec2f(0.44, 0.09)), vec2f(mix(0.08, 0.19, ferny), 0.062)));
  return -far;
}

// One flower as the line of sight comes to it: its light, and how much of what lies behind it hides. `far` is how far off it is.
fn flower_seen(nth: u32, at: vec3f, way: vec3f, room: f32, pixel: f32, sight: vec3f, far: ptr<function, f32>) -> vec4f {
  let told = flower_at(nth);
  let size = abs(told.w);
  let flat = select(CRYSTAL_TWO, CRYSTAL_ONE, told.w > 0);
  let toward = dot(way, flat);
  let there = dot(told.xyz - at, flat) / select(toward, 1e-4, abs(toward) < 1e-4);
  if (there < 0.01 || there > room) { return vec4f(0); }
  let along = normalize(cross(flat, vec3f(0.31, 0.2, 0.93)));
  let from_middle = at + there * way - told.xyz;
  let on = vec2f(dot(from_middle, along), dot(from_middle, cross(flat, along))) / size;
  if (dot(on, on) > 1.1) { return vec4f(0); }
  *far = there;
  let fine = pixel / size;
  let inside = flower_rim(on, fract(f32(nth) * 0.618));
  // The vapour in it is a flat silver disc, and wanders slowly in the water.
  let wander = TURN * (picture.beat + 0.37 * f32(nth));
  let vapour = 0.155 - length(on - 0.07 * vec2f(cos(wander), sin(wander)));
  let shows = smoothstep(-0.6 * fine, 0.6 * fine, inside);
  if (shows <= 0 && vapour < 0) { return vec4f(0); }
  let mirrored = ice_round(reflect(way, select(flat, -flat, toward > 0)), sight);
  let line = smoothstep(max(0.035, 1.6 * fine), 0.25 * fine, inside);
  let vein = smoothstep(max(0.020, 1.2 * fine), 0.0, abs(inside - 0.085)) * 0.5;
  var light = vec3f(0.42, 0.74, 0.86) * (0.55 + 0.45 * smoothstep(1.0, 0.0, length(on - vec2f(-0.4, 0.5)))) + 0.35 * mirrored;
  light = mix(light, vec3f(1.12, 1.22, 1.24), 0.9 * line);
  var hides = shows * mix(0.40, 0.98, max(line, vein));
  let disc = smoothstep(-0.6 * fine, 0.6 * fine, vapour);
  let ring = smoothstep(max(0.030, 1.5 * fine), 0.0, vapour);
  let lean = dot(on, vec2f(-0.6, 0.8)) / 0.155;
  light = mix(light, mix(vec3f(0.55, 0.66, 0.70) * (0.75 + 0.75 * lean), vec3f(0.004, 0.020, 0.036), ring), disc);
  hides = max(hides, disc);
  return vec4f(light, hides);
}

// The bubbles of one stop, as `ice_bubbles` lays them out. The flow of the ice has drawn some of them out along its way.
const FLOWS = vec3f(0.8600, 0.2620, 0.4378);

fn air_bubbles(at: vec3f, way: vec3f, flat: vec3f, each: f32, least: f32, often: f32, nth: u32, pixel: f32, seen: ptr<function, IceSeen>) {
  let along = normalize(select(vec3f(-flat.y, flat.x, 0), vec3f(1, 0, 0), abs(flat.z) > 0.9));
  let up = cross(flat, along);
  let on_plane = vec2f(dot(at, along), dot(at, up)) / each + 0.41 * f32(nth % 7u);
  let cell = floor(on_plane);
  let some = chances(corner_seed(vec3i(vec2i(cell), i32(nth) * 5 + i32(100 * each) + 900)));
  let middle = cell + 0.5 + 0.34 * (some.xy - 0.5);
  let shift = (middle - on_plane) * each;
  let there = at + along * shift.x + up * shift.y;
  // Two layers hold more of them.
  let bent = there.z - 0.12 * there.x;
  let from_layers = vec2f(bent - 1.60, bent + 3.00) / 0.80;
  let near_layers = exp(-from_layers * from_layers);
  let much = saturate(least + near_layers.x + near_layers.y);
  if (some.z > often * much) { return; }
  let own = fract(some.x * 13.7 + some.y * 7.9);
  let radius = each * mix(0.08, 0.27, own * own);
  if (radius < 0.7 * pixel) { return; }
  let drawn = select(1.0, 1.7, fract(some.y * 91.7) > 0.70);
  let press = 1 / drawn - 1;
  let between = there - at;
  let from_it = between + FLOWS * dot(between, FLOWS) * press;
  let on_way = way + FLOWS * dot(way, FLOWS) * press;
  let square = dot(on_way, on_way);
  let off = from_it - on_way * dot(from_it, on_way) / square;
  let aside = length(off) / radius;
  if (aside >= 1) { return; }
  let round = -off / radius - on_way / sqrt(square) * sqrt(max(1 - aside * aside, 0.0));
  let out = normalize(round + FLOWS * dot(round, FLOWS) * press);
  let look = air_light(way, out);
  let hides = look.a * smoothstep(1.0, 1 - clamp(1.2 * pixel / radius, 0.03, 0.9), aside);
  (*seen).light += (*seen).left * hides * look.rgb;
  (*seen).left *= 1 - hides;
}

// Bubbles on a string. A crack that closed has left them. Each tells where it begins and where it ends.
fn string_at(nth: u32) -> array<vec3f, 2> {
  switch nth {
    case 0u: { return array(vec3f(-4.25, -1.95, -3.75), vec3f(0.70, -1.90, -3.35)); }
    case 1u: { return array(vec3f(0.70, 0.45, 1.95), vec3f(4.30, -0.55, 1.62)); }
    case 2u: { return array(vec3f(4.15, -1.95, -0.35), vec3f(4.05, -1.05, -3.70)); }
    default: { return array(vec3f(-4.30, 0.10, 1.85), vec3f(-1.05, -0.62, 2.05)); }
  }
}
const MOST_STRINGS = 4u;
const ON_A_STRING = 14.0;

fn string_seen(nth: u32, at: vec3f, way: vec3f, room: f32, pixel: f32, far: ptr<function, f32>) -> vec4f {
  let ends = string_at(nth);
  let long = distance(ends[0], ends[1]);
  let along = (ends[1] - ends[0]) / long;
  let between = at - ends[0];
  let same = dot(way, along);
  let run = (dot(along, between) - same * dot(way, between)) / max(1 - same * same, 0.01);
  let apart = long / ON_A_STRING;
  let bead = clamp(floor(run / apart), 0.0, ON_A_STRING - 1);
  let some = chances(nth * 131 + u32(bead) * 7 + 5);
  let share = (bead + 0.5) / ON_A_STRING;
  let aslant = normalize(cross(along, vec3f(0.3, 0.7, 0.5)));
  let middle = ends[0] + along * apart * (bead + 0.5) + aslant * (0.16 * sin(5.0 * share + f32(nth)) + 0.05 * (some.x - 0.5));
  let radius = apart * (0.17 + 0.27 * some.y) * (0.45 + 0.75 * sin(0.5 * TURN * share));
  let to_middle = middle - at;
  let ahead = dot(to_middle, way);
  let off = to_middle - ahead * way;
  let aside = length(off) / radius;
  if (aside >= 1 || ahead < 0 || ahead > room || radius < 0.7 * pixel) { return vec4f(0); }
  *far = ahead;
  let out = -off / radius - way * sqrt(max(1 - aside * aside, 0.0));
  let look = air_light(way, out);
  return vec4f(look.rgb, look.a * smoothstep(1.0, 1 - clamp(1.2 * pixel / radius, 0.03, 0.9), aside));
}

fn bubbly(speck: Speck, plainly: Looked) -> Looked {
  let each = speck.each;
  let pixel = speck.pixel / each;
  let lamp = speck.lamp;
  let flat_in = ice_side_in(speck);
  let start = (speck.place - speck.middle) / each;
  let lower = speck.middle / each;
  let wavy = waves((start + 3) * 0.55);
  let uneven = normalize(mix(flat_in, speck.facing, 0.75) + 0.012 * wavy);
  var way = refract(-speck.eye, uneven, 1 / ICE_BENDS);
  var set_out = start;
  var flat_now = flat_in;
  var seen = IceSeen(vec3f(0), vec3f(1));
  // The seam shows as a fine line where it comes to the outside.
  let seam_on = dot(SEAM, flat_in);
  let to_seam = abs(dot(start + lower, SEAM) - SEAM_AT) / sqrt(max(1 - seam_on * seam_on, 0.02));
  let on_seam = 0.55 * smoothstep(max(0.012, 1.0 * pixel), 0.2 * pixel, to_seam);
  seen.light += 0.62 * on_seam * vec3f(0.75, 0.95, 1.0);
  seen.left *= 1 - 0.62 * on_seam;
  for (var leg = 0u; leg < 3u; leg += 1) {
    let side_out = ice_side_out(speck, set_out, way);
    let room = side_out.w;
    let first = set_out + lower;
    // The nearest flower that the line of sight meets.
    var to_flower = 1e9;
    var flower = vec4f(0);
    for (var nth = 0u; nth < MOST_FLOWERS; nth += 1) {
      var far = 1e9;
      let look = flower_seen(nth, first, way, room, pixel * (1 + f32(leg)), speck.sight, &far);
      if (look.a > 0 && far < to_flower) {
        to_flower = far;
        flower = look;
      }
    }
    var to_string = 1e9;
    var beads = vec4f(0);
    for (var nth = 0u; nth < MOST_STRINGS; nth += 1) {
      var far = 1e9;
      let look = string_seen(nth, first, way, room, pixel * (1 + f32(leg)), &far);
      if (look.a > 0 && far < to_string) {
        to_string = far;
        beads = look;
      }
    }
    let seam_way = dot(way, SEAM);
    let seam_ahead = (SEAM_AT - dot(first, SEAM)) / select(seam_way, 1e-4, abs(seam_way) < 1e-4);
    var is_past_seam = seam_ahead < 0 || seam_ahead > room;
    let straight = max(abs(dot(way, flat_now)), 0.3);
    let stops = select(4, 11, leg == 0u);
    let apart = select(2.3, 0.70, leg == 0u) / straight;
    var gone = 0.0;
    for (var nth = 0; nth < stops; nth += 1) {
      let far = min((f32(nth) + 0.45) * apart, room);
      let step = far - gone;
      let here = first + far * way;
      let light = ice_light(here * vec3f(0.8, 0.8, 1), 0.95 * (2.5 - here.z), lamp);
      let hazy = 1 - exp(-step * 0.060);
      seen.light += seen.left * hazy * light;
      seen.left *= (1 - hazy) * exp(-step * ICE_TAKES * 0.90);
      if (!is_past_seam && far >= seam_ahead) {
        is_past_seam = true;
        let glance = pow(1 - abs(seam_way), 3.0);
        seen.light += seen.left * (0.045 + 0.30 * glance) * (light + 0.10);
        seen.left *= 1 - (0.045 + 0.30 * glance);
      }
      if (to_string > gone && to_string <= far) {
        seen.light += seen.left * beads.a * beads.rgb;
        seen.left *= 1 - beads.a;
      }
      if (to_flower > gone && to_flower <= far) {
        seen.light += seen.left * flower.a * flower.rgb;
        seen.left *= 1 - flower.a;
      }
      gone = far;
      if (far >= room) { break; }
      if (leg == 0u) {
        air_bubbles(here, way, flat_now, 1.18, 0.20, 0.62, u32(nth), pixel, &seen);
        air_bubbles(here + 0.30 * way, way, flat_now, 0.52, 0.10, 0.42, u32(nth) + 40u, pixel, &seen);
      } else {
        air_bubbles(here, way, flat_now, 1.30, 0.20, 0.62, u32(nth) + 90u * leg, 3 * pixel, &seen);
      }
    }
    if (seen.left.b < 0.02) { break; }
    set_out += room * way;
    let leaves = refract(way, -side_out.xyz, ICE_BENDS);
    if (dot(leaves, leaves) > 0.5) {
      seen.light += seen.left * 0.95 * min(ice_round(leaves, speck.sight), vec3f(0.75));
      seen.left = vec3f(0);
      break;
    }
    way = reflect(way, side_out.xyz);
    set_out -= 1e-4 * side_out.xyz;
    flat_now = side_out.xyz;
  }
  seen.light += seen.left * vec3f(0.012, 0.090, 0.180);
  let mirrored = 0.02 + 0.98 * pow(1 - saturate(dot(uneven, speck.eye)), 5.0);
  return clear_light(seen.light * (1 - mirrored), max(speck.stuff.rough, 0.08), uneven);
}

// Ice round one hollow, cut open. The wall of the hollow is smooth, and shines. It is told in thousandths of a metre, from the
// middle of the hollow.
const HOLLOW_WIDE = 0.55;
const HOLLOW_ROUND = 0.76;
// How far before its middle it is cut open.
const HOLLOW_CUT = 0.20;

fn hollowed(speck: Speck, plainly: Looked) -> Looked {
  let each = speck.each;
  let at = speck.place / each;
  let pixel = speck.pixel / each;
  let far = length(at);
  let is_wall = far < HOLLOW_WIDE + 0.004;
  let is_cut = at.z > HOLLOW_CUT - 0.002 && !is_wall;
  var steps = 0.0;
  // It is built of wedges, and they are not to be told apart. So a side of one is flat up to its edge.
  var out = vec3f(0, 0, 1);
  if (!is_cut) {
    var most = 0.0;
    for (var side = 0u; side < speck.sides.y; side += 1) {
      let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
      let same = dot(flat.xyz, speck.facing);
      if (same > most) {
        most = same;
        out = flat.xyz;
      }
    }
  }
  if (is_wall) {
    // It has grown and shrunk with the frost, so it is not quite even.
    let wavy = waves(at * 5.5) + 0.4 * waves(at * 14);
    out = normalize(-at / far + 0.045 * wavy);
    // Where it grew, it grew in steps, and each is a fine line.
    let height = 2.6 * wavy.x + 0.7 * waves(at * 27).y;
    let to_line = abs(fract(height) - 0.5) * 0.055;
    steps = 0.085 * smoothstep(max(0.0011, 1.6 * pixel), 0.2 * pixel, to_line) * smoothstep(0.0055, 0.0020, pixel);
  }
  let way = refract(-speck.eye, out, 1 / ICE_BENDS);
  // How long the way is through the ice, until it comes to the hollow or to the outside.
  let along = dot(at, way);
  let leaves = -along + sqrt(max(along * along - dot(at, at) + HOLLOW_ROUND * HOLLOW_ROUND, 0.0));
  var long = max(leaves, 0.0);
  let half = along * along - dot(at, at) + HOLLOW_WIDE * HOLLOW_WIDE;
  let meets_hollow = !is_wall && half > 0 && along < 0;
  if (meets_hollow) { long = min(long, -along - sqrt(half)); }
  let there = at + long * way;
  let behind_it = min(ice_round(way, speck.sight), vec3f(0.8));
  let takes = vec3f(9.0, 2.9, 1.15);
  // Fine bubbles lie in it, and a cloud where it has frozen last.
  let cloud = saturate(0.5 + 0.9 * cloudy(at + 0.35 * long * way, 0.30, pixel, 0.55).x);
  let own = vec3f(0.012, 0.180, 0.390) * (0.40 + 0.90 * cloud);
  var seen = IceSeen(vec3f(0), vec3f(1));
  var gone = 0.0;
  if (!is_wall) {
    for (var nth = 0u; nth < 4u; nth += 1) {
      let ahead = 0.035 + 0.075 * f32(nth);
      if (ahead > long) { break; }
      let through = exp(-(ahead - gone) * takes);
      seen.light += seen.left * own * (1 - through);
      seen.left *= through;
      gone = ahead;
      air_bubbles((at + ahead * way) * 8.5, way, out, 1.10, 0.30, 0.80, nth + 200u, pixel * 8.5, &seen);
      air_bubbles((at + (ahead + 0.03) * way) * 8.5, way, out, 0.46, 0.30, 0.80, nth + 240u, pixel * 8.5, &seen);
    }
  }
  let through = exp(-(long - gone) * takes);
  var light = seen.light + seen.left * (behind_it * through * 0.95 + own * (1 - through));
  if (meets_hollow) { light += vec3f(0.10, 0.17, 0.19) * smoothstep(0.0, 0.5, dot(normalize(there), vec3f(0, 0, 1))); }
  let straight = saturate(dot(out, speck.eye));
  let back = 0.02 + 0.98 * pow(1 - straight, 5.0);
  let mirrored = ice_round(reflect(-speck.eye, out), speck.sight);
  light = light * (1 - back) + mirrored * back + 0.03 * samples[which].light + steps * vec3f(0.42, 0.80, 0.95);
  // Where it is cut, a fine bright line runs along each edge.
  if (is_cut) {
    let aside = length(at.xy);
    let edge = min(abs(aside - sqrt(max(HOLLOW_WIDE * HOLLOW_WIDE - at.z * at.z, 0.0))), abs(aside - sqrt(max(HOLLOW_ROUND * HOLLOW_ROUND - at.z * at.z, 0.0))));
    light = mix(light, vec3f(0.80, 1.02, 1.08), 0.85 * smoothstep(max(0.012, 1.6 * pixel), 0.3 * pixel, edge));
  }
  // It lets a little of the light of the lamp come back, so shadows fall into it.
  return half_clear(light * 0.88, vec3f(0.075, 0.310, 0.480), select(0.30, 0.10, is_cut), 0.13, out);
}

// Light that comes through something, and the lamp that falls on it. `share` is how much of its outside is of a colour of its own.
fn half_clear(light: vec3f, wash: vec3f, share: f32, rough: f32, facing: vec3f) -> Looked {
  let least = max(light, vec3f(0.0005));
  let most = max(least.r, max(least.g, least.b));
  let both = mix(least / most * 0.28, wash, share);
  return Looked(both, rough, facing, most / (3 * max(both.r, max(both.g, both.b))), 0);
}

// A small clear crystal with flat sides. The eye goes in through one side, is thrown to and fro, and comes out through others. So
// each of its sides is as bright as what it leads to, and its edges are fine bright lines.
fn faceted(speck: Speck, plainly: Looked) -> Looked {
  let each = speck.radius;
  let pixel = speck.pixel / each;
  var at = (speck.place - speck.middle) / each;
  var front = speck.facing;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (dot(speck.facing, flat.xyz) > 0.6 && abs(flat.w / each - dot(at, flat.xyz)) < 0.004) { front = flat.xyz; }
  }
  var near_edge = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let same = dot(front, flat.xyz);
    if (same < 0.999) { near_edge = min(near_edge, (flat.w / each - dot(at, flat.xyz)) / sqrt(1 - same * same)); }
  }
  let first = at;
  var way = refract(-speck.eye, front, 1 / ICE_BENDS);
  let straight = saturate(dot(front, speck.eye));
  let back = 0.03 + 0.97 * pow(1 - straight, 5.0);
  var light = back * 1.3 * ice_round(reflect(-speck.eye, front), speck.sight);
  var left = 1 - back;
  for (var leg = 0; leg < 4; leg += 1) {
    var room = 1e9;
    var out = vec3f(0, 0, 1);
    for (var side = 0u; side < speck.sides.y; side += 1) {
      let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
      let toward = dot(way, flat.xyz);
      let there = (flat.w / each - dot(at, flat.xyz)) / max(toward, 1e-5);
      if (toward > 1e-5 && there < room) {
        room = there;
        out = flat.xyz;
      }
    }
    at += max(room, 0.0) * way;
    let leaves = refract(way, -out, ICE_BENDS);
    if (dot(leaves, leaves) > 0.5) {
      light += left * (0.55 * ice_round(leaves, speck.sight) + samples[which].light * 0.42 + vec3f(0.02, 0.05, 0.06));
      left = 0.0;
      break;
    }
    way = reflect(way, out);
    at -= 1e-4 * out;
  }
  light += left * samples[which].light * 0.8;
  // It has grown in steps, and they follow its sides. A soft light lies across it.
  let steps = 0.5 + 0.5 * sin(48 * near_edge + 2.5 * speck.same.x);
  light += samples[which].light * 0.30 * steps * steps * smoothstep(0.050, 0.018, pixel) * smoothstep(0.02, 0.2, near_edge);
  let wanders = 0.42 * sin(TURN * (picture.beat + 0.5 * speck.same.z));
  let across = dot(first, vec3f(0.62, 0.48, -0.62)) + 0.5 * speck.same.y + wanders;
  light += vec3f(0.30, 0.40, 0.43) * smoothstep(0.42, 0.0, abs(across)) * (0.35 + 0.65 * saturate(dot(front, speck.lamp)));
  let line = smoothstep(max(0.030, 1.25 * pixel), 0.15 * pixel, near_edge);
  light = mix(light * speck.stuff.wash, vec3f(0.95, 1.15, 1.20) * (0.40 + 0.75 * saturate(dot(front, speck.lamp) + 0.25)), 0.80 * line);
  return clear_light(light, 0.10, front);
}

// Glass of a volcano. It froze between bubbles, and burst with them. So all its sides are hollow, and it has knives for edges. It is
// told in hundred-thousandths of a metre. The bubbles that were round it, each with its radius:
const MOST_VESICLES = 8;

fn vesicle(nth: i32) -> vec4f {
  switch nth {
    case 0: { return vec4f(2.05, 1.02, 4.81, 4.400); }
    case 1: { return vec4f(1.55, -4.63, -2.16, 4.664); }
    case 2: { return vec4f(2.45, 3.42, -2.67, 3.960); }
    case 3: { return vec4f(-1.75, 4.41, 1.78, 4.224); }
    case 4: { return vec4f(-2.25, -3.90, 2.44, 4.180); }
    case 5: { return vec4f(-1.60, -0.18, -5.17, 4.620); }
    case 6: { return vec4f(6.10, 0.45, -0.70, 2.450); }
    default: { return vec4f(-6.40, -0.80, 0.50, 2.600); }
  }
}

fn shardy(speck: Speck, plainly: Looked) -> Looked {
  let each = speck.each;
  let pixel = speck.pixel / each;
  var at = speck.place / each;
  var out = speck.facing;
  var least = 0.06;
  for (var nth = 0; nth < MOST_VESICLES; nth += 1) {
    let ball = vesicle(nth);
    let between = ball.xyz - at;
    let far = abs(length(between) - ball.w);
    if (far < least && dot(speck.facing, between) > 0) {
      least = far;
      out = normalize(between);
    }
  }
  // Fine ripples ran over the wall while it was still soft.
  let wavy = waves(at * vec3f(1.3, 3.1, 3.1)) + 0.35 * waves(at * 7.0);
  out = normalize(out + 0.055 * wavy);
  // Right at an edge a wall may seem to face away. There it is seen from the side.
  let faces = dot(out, speck.eye);
  if (faces < 0.12) { out = normalize(out + (0.12 - faces) * speck.eye); }
  var way = refract(-speck.eye, out, 0.88);
  let straight = saturate(dot(out, speck.eye));
  let back = 0.035 + 0.965 * pow(1 - straight, 5.0);
  var light = back * ice_round(reflect(-speck.eye, out), speck.sight);
  var left = vec3f(1 - back);
  let takes = -log(clamp(speck.stuff.wash, vec3f(0.01), vec3f(0.99)));
  for (var leg = 0; leg < 3; leg += 1) {
    var room = 4.0;
    var side = -way;
    for (var nth = 0; nth < MOST_VESICLES; nth += 1) {
      let ball = vesicle(nth);
      let there = ball_ahead(at + 0.01 * way, way, ball);
      if (there < room) {
        room = there;
        side = normalize(ball.xyz - at - (there + 0.01) * way);
      }
    }
    left *= exp(-room * takes);
    at += room * way;
    let leaves = refract(way, -side, 1 / 0.88);
    if (dot(leaves, leaves) > 0.5) {
      light += left * (0.9 * ice_round(leaves, speck.sight) + vec3f(0.42, 0.37, 0.28));
      left = vec3f(0);
      break;
    }
    way = reflect(way, side);
  }
  light += left * vec3f(0.35, 0.24, 0.14);
  // A little of the lamp comes back from it as from anything brown.
  return half_clear(light * 0.95, vec3f(0.31, 0.115, 0.024), 0.45, 0.12, out);
}
