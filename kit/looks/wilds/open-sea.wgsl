// The open sea, far from any shore. The wind drives waves over it as it does over sand: each carries smaller ones on its back.
// Where a crest breaks, its foam stays behind it. Holes open in that and grow, until only a lace of it is left.

const DEEP_SEA = vec3f(0.012, 0.052, 0.088);
const BLUE_SEA = vec3f(0.03, 0.12, 0.175);
const THIN_SEA = vec3f(0.075, 0.24, 0.265);
const SKY_ON_SEA = vec3f(0.14, 0.29, 0.33);
const FOAM = vec3f(0.62, 0.69, 0.72);

// What the waves of one size do to a spot.
struct Surge {
  leans: vec2f,
  // How high the spot lies on the wave, from 0 to 1, and how much of the light comes through the thin water of a crest.
  high: f32,
  thin: f32,
  // How much foam lies there, from 0 to 1, and how much of a line the crest has.
  foam: f32,
  crest: f32,
}

// `strength`: how high the waves are there, from 0 to 1. `rough`: how steep they are in front. `breaks`: how much of a crest
// breaks there, from 0 to 1.
fn surge_at(wave: Crests, strength: f32, rough: f32, breaks: f32, pixel: f32) -> Surge {
  let fine = wave.many * pixel;
  let seen = smoothstep(0.35, 0.1, fine);
  let strong = saturate(wave.strong * strength - 0.06);
  // It rises slowly behind the crest and falls steeply in front of it, the way that the wind goes.
  let falls = 0.12 + 0.2 * strong;
  let top = 1 - falls;
  let up = saturate(wave.phase / top);
  let down = saturate((wave.phase - top) / falls);
  let is_front = band(wave.phase, top, 1, fine);
  let rises = rough * falls / top * (4 * up * up * (1.6 - up));
  let slope = seen * strong * mix(rises, -rough * 4 * down * (1 - down) - 0.2 * rough, is_front);
  let high = mix(up * up * up * (1.4 - 0.4 * up), (1 - down) * (1 - down), is_front) * strong;
  // Foam tumbles down in front of the crest, and lies ever thinner behind it.
  let fallen = mix(smoothstep(0.1, 1, up) * smoothstep(0.35, 0.9, up), smoothstep(1, 0.3, down), is_front);
  let foam = seen * fallen * saturate(breaks * strong * 1.6);
  let thin = seen * strong * smoothstep(0.62, 0.97, up) * (1 - is_front);
  let line = band(wave.phase, top - 0.6 * fine, top + 0.5 * fine, fine);
  // Too far off to be told apart, a crest that breaks makes the water around it a little lighter.
  let pale = (1 - seen) * 0.15 * breaks * strong;
  return Surge(slope * wave.way, mix(0.22 * strong, high, seen), thin, foam + pale, seen * strong * line);
}

// Foam in cells of one size, with a round hole in each. `much`: how much of the sea there is foam, from 0 to 1. `torn`: a number
// round 0, which makes its threads thicker here and tears them there. The first number is how much of the pixel it covers. The
// second is how much foam the next smaller cells have there: more within it, and less in a hole. So a rim of foam goes over
// into threads and drops, and as much of the sea is white at every width.
fn lace_in(much: f32, at: vec2f, turn: vec2f, torn: f32, pixel: f32) -> vec2f {
  let size = NEAR / (16 * length(turn));
  let seen = smoothstep(0.4, 0.16, pixel / size);
  let cell = plate_at(at, NEAR, turn);
  let middle = middle_at(at, NEAR, turn);
  let holds = saturate(much * (0.7 + 0.6 * cell.own));
  // The more foam there is, the rounder is a hole. An old one fills its cell up to the corners.
  let within = min(cell.edge, mix(1.9, 1.05, holds) * middle.w - length(middle.xy)) / size;
  let rim = 0.4 * (1 - sqrt(1 - holds)) - 0.012 + torn * smoothstep(0.0, 0.15, much);
  let net = saturate(0.5 + (rim - within) * size / pixel) * smoothstep(0.0, 0.04, much);
  let inner = saturate(0.5 + 4.5 * (rim - within));
  return vec2f(mix(much, net, seen), mix(much, inner, seen * smoothstep(0.0, 0.04, much)));
}

// Bubbles that drift on the water, each on a cell of its own. `share`: on how many cells there is one, from 0 to 1.
fn bubbles_on(under: vec3f, at: vec2f, turn: vec2f, share: f32, pixel: f32) -> vec3f {
  let one = middle_at(at, NEAR, turn);
  let dice = dice_of(one.z);
  let half = one.w * (0.4 + 0.55 * dice.y);
  let seen = step(dice.x, share) * smoothstep(0.7, 0.3, pixel / half);
  if seen <= 0 { return under; }
  let far = length(one.xy);
  // Its skin mirrors the sky at one side and the light on the ground of it at the other.
  let place = -one.xy / half;
  let skin = mix(under, SKY_ON_SEA, 0.3 + 0.25 * smoothstep(0.3, 1.0, far / half));
  let rim = line_in(abs(far - 0.93 * half), 0.05 * half, pixel);
  let glint = disc_in(half * length((place - vec2f(-0.42, 0.45)) * vec2f(1, 1.35)), 0.2 * half, pixel);
  let shine = 0.6 * smoothstep(0.35, 0.8, dot(place, vec2f(0.6, -0.75))) * smoothstep(0.98, 0.7, far / half);
  let look = mix(mix(skin, FOAM, max(0.75 * rim, shine * 0.6)), FOAM * 1.1, glint);
  return mix(under, look, seen * disc_in(far, half, pixel));
}

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  // A high resolution picture can still show several kilometres of water. Seen from
  // that far up, the broad swells and the patches between gusts carry its colour.
  let above = smoothstep(400, 2350, spot.across);
  let vast = vast_hills(spot, vec2f(0));
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  // Gusts come down in patches. There the waves are higher, and more of them break. Between them run smooth lanes.
  let gust = smoothstep(-0.45, 0.6, vast.z + 0.5 * wide.z);
  let smooth_lanes = vast_ridges(spot, 70 * wide.zw + 9 * fine.zw);
  let lane = smoothstep(0.8, 1.0, smooth_lanes.z - 0.25 * gust + 0.12 * fine.w);

  let swell = surge_at(vast_waves(spot, 26 * wide.zw), 0.8, 0.1, 0, pixel);
  let long_wave = few_waves(spot.at + 9 * fine.zw, WIDE, vec2f(4, 1), pixel);
  let breaks = smoothstep(0.3, 0.8, fine.w + 0.35 * gust);
  let great = surge_at(long_wave, 0.55 + 0.55 * gust, 0.22, breaks, pixel);
  var leans = swell.leans + great.leans;
  var high = 0.6 * (swell.high - 0.2) + 0.7 * (great.high - 0.2);
  var thin = 0.5 * great.thin;
  var foam = great.foam;
  var line = 0.0;
  let calm = 1 - 0.7 * lane;
  let some = many_hills(spot.at, WIDE, vec2f(15, 4), pixel);
  if pixel < 7 {
    let wave = many_waves(spot.at + 2.2 * some.zw, WIDE, vec2f(4, -1), pixel);
    let strength = calm * (0.45 + 0.65 * gust + 0.3 * wide.w);
    let one = surge_at(wave, strength, 0.34, smoothstep(0.3, 0.8, some.w + 0.4 * gust), pixel);
    leans += one.leans;
    high += 0.8 * (one.high - 0.2);
    thin = max(thin, 0.8 * one.thin);
    foam = max(foam, one.foam);
    line = max(line, one.crest);
  }
  if pixel < 1.8 {
    let wave = many_waves(spot.at + 0.6 * finer.zw + 0.1 * finest.zw, WIDE, vec2f(16, 3), pixel);
    let strength = calm * (0.7 + 0.35 * gust + 0.4 * finer.w);
    let one = surge_at(wave, strength, 0.36, smoothstep(0.45, 0.9, finer.z + 0.3 * gust), pixel);
    leans += one.leans;
    high += 0.6 * (one.high - 0.2);
    thin = max(thin, 0.6 * one.thin);
    foam = max(foam, 0.85 * one.foam);
    line = max(line, 0.8 * one.crest);
  }
  // How far the smallest things push whatever is told by them aside.
  var stirred = vec2f(0);
  if pixel < 0.45 {
    if pixel < 0.06 { stirred = 0.022 * many_hills(spot.close, NEAR, vec2f(29, 8), pixel).zw; }
    let wave = many_waves(spot.close + 0.16 * finest.zw + stirred, NEAR, vec2f(1, 0), pixel);
    let one = surge_at(wave, 0.75 + 0.5 * finest.w, 0.34, 0, pixel);
    leans += one.leans;
    high += 0.45 * (one.high - 0.2);
    thin = max(thin, 0.3 * one.thin);
    line = max(line, 0.6 * one.crest);
  }
  if pixel < 0.1 {
    // The skin of the water is never still: ripples as wide as a hand, and finer ones on those.
    let hands = many_waves(spot.close + 0.05 * finest.wz + stirred, NEAR, vec2f(4, 1), pixel);
    let fingers = many_waves(spot.close + 0.02 * finest.zw + 0.6 * stirred, NEAR, vec2f(16, -5), pixel);
    let first = surge_at(hands, 0.6 + 0.6 * finest.z, 0.34, 0, pixel);
    let second = surge_at(fingers, 0.5 + 0.7 * finest.w, 0.3, 0, pixel);
    leans += first.leans + second.leans;
    high += 0.6 * (first.high - 0.2) + 0.5 * (second.high - 0.2);
    line = max(line, 0.5 * max(first.crest, second.crest));
  }

  let swell_colour = mix(0.8 * high, 0.45 * (swell.high - 0.2), above);
  let depths = (0.25 * vast.w + 0.12 * wide.w) * (1 + above);
  var colour = mix(DEEP_SEA, BLUE_SEA, saturate(0.42 + swell_colour + depths - 0.2 * gust));
  colour = mix(colour, THIN_SEA, (0.6 - 0.36 * above) * thin);
  colour = mix(colour, SKY_ON_SEA, (0.4 - 0.25 * above) * lane);
  // A pen goes along the crests that do not break.
  colour *= 1 - 0.3 * line;

  // Where it is still, the sky shows in a net of light.
  if pixel < 0.12 {
    let near = smoothstep(0.12, 0.04, pixel);
    let net = few_ridges(spot.close + 0.1 * finest.zw + stirred, NEAR, vec2f(9, 4), pixel);
    let small = few_ridges(spot.close + 0.05 * finest.wz + stirred, NEAR, vec2f(31, -13), pixel);
    let shines = 0.5 * smoothstep(0.72, 0.95, net.z) + 0.4 * smoothstep(0.7, 0.95, small.z);
    colour = mix(colour, SKY_ON_SEA, near * shines);
  }

  // Old foam lies in long streaks along the wind.
  let streak = long_ridges(spot.at + 14 * fine.zw + 1.5 * finer.zw, WIDE, vec2f(24, -4), pixel);
  foam = max(foam, 0.42 * smoothstep(0.7, 1.0, streak.z + 0.15 * finer.z + 0.1 * gust) * smoothstep(0.15, 0.7, gust));
  // No patch of foam has a smooth rim.
  foam = saturate(foam * (1 + 0.55 * finer.w + 0.35 * finest.w) - 0.04);

  var white = foam * foam;
  if pixel < 2 && white > 0.002 {
    let at = spot.close + 0.9 * finer.zw + 0.14 * finest.zw + stirred;
    // Cells as wide as a room come first. The sea has pulled them long here and pressed them together there.
    let pulled = at + 3.6 * some.zw + 1.6 * finer.wz + 0.3 * finest.wz;
    var one = lace_in(white, pulled, vec2f(1, 0), 0.13 * finer.z + 0.05 * finest.z, pixel);
    if pixel < 0.6 { one = lace_in(one.y, at, vec2f(3, 1), 0.08 * finest.w, pixel); }
    if pixel < 0.13 { one = lace_in(one.y, at + 0.03 * finest.wz, vec2f(14, -5), 1.6 * stirred.x, pixel); }
    if pixel < 0.03 { one = lace_in(one.y, at, vec2f(61, 22), 0, pixel); }
    white = one.x;
    if pixel < 0.008 {
      let drift = saturate(1.4 * one.y);
      colour = bubbles_on(colour, at, vec2f(151, 64), 0.75 * drift, pixel);
      colour = bubbles_on(colour, at, vec2f(-389, 170), drift, pixel);
    }
  }
  if pixel < 0.008 { colour = bubbles_on(colour, spot.close + stirred, vec2f(47, -20), 0.09, pixel); }
  // A crest breaks into scattered points before it disappears. Give those points the
  // colour of the water between them as they recede, even on a finely drawn screen.
  white *= mix(1, 0.1, above);
  colour = mix(colour, FOAM, saturate(white));
  // From high up the strokes of the wind lie over all of it, as they do on the globe. Coming closer they give way to the waves.
  let own = max(smoothstep(14, 4, pixel), white) * (1 - 0.65 * above);
  return Ground(colour, 0.85, 1, leans * (1 - 0.6 * white) * (1 - 0.65 * above), own);
}
