// A beach. Two grounds share this file. The dry one lies higher up, with what the last high water has left there: weed, shells and
// wood, all along the lines where its waves ended. The wet one is where waves still run up. Each leaves a film of water with a
// rim of foam, and the next one lies over that as one scale of a fish lies over another.

const PALER = vec3f(1.14, 1.2, 1.3);
const SOAKED = vec3f(0.185, 0.146, 0.104);
const DAMP = vec3f(0.315, 0.258, 0.186);
const SKY_ON_FILM = vec3f(0.33, 0.4, 0.44);
const DARK_WEED = vec3f(0.07, 0.05, 0.022);
const GREEN_WEED = vec3f(0.105, 0.125, 0.035);
const GREY_WOOD = vec3f(0.4, 0.36, 0.3);

// The lines where waves have ended, told by a number that grows by one from each to the next.
struct Runs {
  // How far the spot lies behind its line, in metres, and how far before the next one.
  behind: f32,
  before: f32,
  // The same as a part of the way from the one to the other, and how far the eye can tell them apart.
  part: f32,
  seen: f32,
  // Three numbers from 0 to 1 that the wave has by chance.
  dice: vec3f,
}

fn runs_at(number: f32, grows: vec2f, pixel: f32) -> Runs {
  let steep = max(length(grows), 1e-3);
  let part = fract(number);
  let seen = smoothstep(4, 11, 1 / (steep * pixel));
  return Runs(part / steep, (1 - part) / steep, part, seen, dice_of(fract(0.618034 * floor(number) + 0.31)));
}

// Shells like a fan. Ribs run out from the hinge, and each year has left a line across them.
fn shells_on(under: Bed, at: vec2f, turn: vec2f, half: f32, share: f32, pixel: f32) -> Bed {
  let one = lying_at(at, NEAR, turn, half);
  let size = one.long * (0.55 + 0.45 * one.dice.y);
  let seen = smoothstep(1.4, 0.5, pixel / size);
  if one.dice.x >= share || seen <= 0 { return under; }
  let spot = vec2f(one.along * one.long, one.across) / size + vec2f(0.9, 0);
  let out = max(length(spot), 1e-3);
  let angle = atan2(spot.y, spot.x);
  let reach = max(1.85 - 0.62 * angle * angle, 0.1);
  let much = seen * saturate(0.5 + 0.8 * (reach - out) * size / pixel);
  let hides = seen * smoothstep(0.35, 0, out - reach);
  if hides <= 0 { return under; }
  let fine = 1 - lost(2.4 * pixel / size);
  let ribs = fine * smoothstep(0.15, 0.5, out);
  let years = fine * smoothstep(0.7, 1, fract(3.1 * out / reach + one.dice.y));
  // White, cream, rust or violet, and darker toward the hinge.
  var colour = mix(vec3f(0.66, 0.62, 0.55), vec3f(0.6, 0.47, 0.32), step(0.35, one.dice.z));
  colour = mix(colour, vec3f(0.5, 0.26, 0.17), step(0.62, one.dice.z));
  colour = mix(colour, vec3f(0.27, 0.22, 0.28), step(0.82, one.dice.z));
  colour *= (0.8 + 0.2 * out) * (1 + 0.14 * ribs * cos(16 * angle) - 0.24 * years);
  let outward = (spot.x * one.way + spot.y * one.aside) / out;
  let around = vec2f(-outward.y, outward.x);
  let falls = 0.15 + 1.1 * pow(min(out / reach, 1), 3);
  let leans = -falls * outward - 0.55 * ribs * sin(16 * angle) * around;
  let line = seen * band((out - reach) * size, -0.6 * pixel, 0.6 * pixel, pixel) * smoothstep(5, 14, size / pixel);
  return laid_on(under, colour, leans, much, hides, 0.7 * line);
}

// Wood that the sea has washed until it was grey.
fn wood_on(under: Bed, at: vec2f, turn: vec2f, half: f32, share: f32, pixel: f32) -> Bed {
  let one = lying_at(at, NEAR, turn, half);
  let seen = smoothstep(0.35, 0.12, pixel / one.long);
  if one.dice.x >= share || seen <= 0 { return under; }
  let wide = one.long * (0.06 + 0.07 * one.dice.y) * (1 - 0.4 * one.along * one.along);
  let across = one.across - 0.24 * one.long * (one.dice.z - 0.5) * (one.along * one.along - 0.4);
  let from_rim = min(wide - abs(across), (1 - abs(one.along)) * one.long);
  let hides = seen * smoothstep(-0.8 * wide, 0, from_rim);
  if hides <= 0 { return under; }
  let up = clamp(across / wide, -1, 1);
  let fibre = sin(34 * up + 5 * one.along + 9 * one.dice.y) + 0.6 * sin(71 * up - 8 * one.along);
  let colour = GREY_WOOD * (0.7 + 0.5 * one.dice.z) * (1 + 0.12 * fibre * (1 - lost(8 * pixel / wide)));
  let line = seen * band(from_rim, -0.5 * pixel, 0.7 * pixel, pixel) * smoothstep(3, 8, wide / pixel);
  return laid_on(under, colour, -1.3 * up * one.aside, seen * saturate(0.5 + from_rim / pixel), hides, 0.7 * line);
}

// Weed in a tangle of flat ribbons, with small bladders full of air. `much`: how much of the ground it hides there, from 0 to 1.
fn weed_on(under: Bed, much: f32, at: vec2f, pixel: f32) -> Bed {
  if much <= 0.01 { return under; }
  let seen = smoothstep(0.07, 0.02, pixel);
  if seen <= 0 { return Bed(mix(under.colour, DARK_WEED, 0.62 * much), under.leans, under.ink); }
  let wide = few_ridges(at, NEAR, vec2f(23, 10), pixel);
  let fine = few_ridges(at + 0.05 * wide.xy, NEAR, vec2f(-67, 41), pixel);
  let is_over = step(0.86 * fine.z, wide.z);
  let high = max(wide.z, 0.86 * fine.z);
  let starts = mix(0.98, 0.42, much);
  let covers = mix(0.62 * much, smoothstep(starts, starts + 0.1, high), seen);
  var colour = mix(DARK_WEED, GREEN_WEED, 0.7 * smoothstep(0.55, 0.95, high)) * (0.75 + 0.5 * is_over * high);
  var leans = mix(fine.xy * 0.04, wide.xy * 0.1, is_over);
  if pixel < 0.006 {
    let one = middle_at(at, NEAR, vec2f(-149, 67));
    let dice = dice_of(one.z);
    let half = 0.0035 + 0.0045 * dice.y;
    let far = length(one.xy);
    let is_there = step(dice.x, 0.45) * disc_in(far, half, pixel);
    colour = mix(colour, GREEN_WEED * (1.2 + 0.9 * (1 - far / half)), is_there);
    leans = mix(leans, one.xy / half, is_there);
  }
  return laid_on(under, colour, leans, covers, seen * smoothstep(starts - 0.16, starts, high), 0);
}

// Sand that a worm has laid down in a coil, as thick as a string.
fn casts_on(under: Bed, at: vec2f, share: f32, pixel: f32) -> Bed {
  let one = middle_at(at, NEAR, vec2f(23, 9));
  let dice = dice_of(one.z);
  let half = 0.016 + 0.016 * dice.y;
  let seen = smoothstep(1.2, 0.4, pixel / half);
  if dice.x >= share || seen <= 0 { return under; }
  let away = -one.xy;
  let far = max(length(away), 1e-4);
  let coil = 2 * fract(far / 0.0072 + 0.15915494 * atan2(away.y, away.x) + dice.z) - 1;
  let tells = 1 - lost(pixel / 0.0072);
  let rim = half * (0.85 + 0.2 * sin(3 * atan2(away.y, away.x) + 6 * dice.z));
  let colour = DAMP * (0.78 + 0.34 * tells * (1 - coil * coil));
  let leans = -away / far * (0.8 * far / half + 0.9 * tells * coil);
  return laid_on(under, colour, leans, seen * disc_in(far, rim, pixel), seen * smoothstep(1.5 * half, half, far), 0);
}

// The feet of a gull, one before the other, each with three toes.
fn gull_on(under: Bed, at: vec2f, much: f32, pixel: f32) -> Bed {
  let one = strewn_at(at, NEAR, vec2f(1, 1), 3.2);
  let is_there = much * step(one.dice.x, 0.6) * step(abs(one.along), 1) * step(0.12, one.edge) * smoothstep(0.02, 0.007, pixel);
  if is_there <= 0 { return under; }
  let along = 3.2 * one.along;
  let winds = one.across - 0.3 * sin(0.9 * along + 6 * one.dice.y);
  let foot = vec2f((fract(along / 0.17 + 0.25 * sign(winds)) - 0.35) * 0.17, abs(winds) - 0.032);
  var far = 1e3;
  for (var toe = -1; toe <= 1; toe += 1) {
    let way = vec2f(cos(0.62 * f32(toe)), sin(0.62 * f32(toe)));
    far = min(far, length(foot - clamp(dot(foot, way), 0, 0.05) * way));
  }
  let deep = is_there * line_in(far, 0.0036, pixel);
  return Bed(under.colour * (1 - 0.45 * deep), under.leans * (1 - deep), under.ink);
}

// Dry sand, with a line of what the sea has brought here and there.
fn dry_on(land: Land, broad: vec2f, spot: Spot) -> Ground {
  let pixel = spot.pixel;
  var bed = sand_on(land, broad, spot);
  bed.colour *= PALER;
  let number = 1.5 * land.fine.z + 0.5 * land.wide.w + 0.16 * land.finer.z;
  let runs = runs_at(number, 1.5 * land.fine.xy + 0.16 * land.finer.xy, pixel);
  let far = min(runs.behind, runs.before);
  let heaped = smoothstep(-0.3, 0.5, land.finer.w + 0.6 * land.fine.w);
  // Most of it lies right on the line, in heaps, and a little of it anywhere.
  let near = mix(0.05, smoothstep(1.3, 0.1, far + 0.4 * land.finest.z), runs.seen);
  if pixel < 0.02 { bed = gull_on(bed, spot.close, 1 - near, pixel); }
  bed = weed_on(bed, saturate(near * heaped * (0.75 + 0.5 * land.finest.w)), spot.close + 0.03 * land.finest.zw, pixel);
  if pixel < 0.05 { bed = shells_on(bed, spot.close, vec2f(41, -17), 0.045, 0.03 + 0.4 * near, pixel); }
  if pixel < 0.02 { bed = shells_on(bed, spot.close, vec2f(113, 52), 0.018, 0.04 + 0.45 * near, pixel); }
  if pixel < 0.2 { bed = wood_on(bed, spot.close, vec2f(5, 3), 0.42, 0.04 + 0.4 * near, pixel); }
  if pixel < 0.05 { bed = wood_on(bed, spot.close, vec2f(-25, 14), 0.1, 0.05 + 0.35 * near, pixel); }
  return Ground(bed.colour, 0, 1, bed.leans, bed.ink);
}

fn wet_on(land: Land, broad: vec2f, spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let number = 3.2 * land.fine.z + 0.5 * land.finer.z + 0.05 * land.finest.z;
  let runs = runs_at(number, 3.2 * land.fine.xy + 0.5 * land.finer.xy + 0.05 * land.finest.xy, pixel);
  // The film is deepest right behind its rim, and further back it has sunk into the sand.
  let film = mix(0.42, smoothstep(0.95, 0.05, runs.part) * (0.55 + 0.45 * runs.dice.x), runs.seen);
  var bed: Bed;
  bed.colour = mix(DAMP, SOAKED, 0.35 + 0.65 * film) * (1 + 0.1 * land.finer.w + 0.08 * land.finest.w);
  bed.leans = broad;
  // The water that runs back cuts small channels which meet on their way.
  if pixel < 0.3 {
    let rill = few_ridges(spot.close + 0.5 * land.finest.zw, NEAR, vec2f(4, -1), pixel);
    let small = few_ridges(spot.close + 0.12 * land.finest.wz, NEAR, vec2f(17, 6), pixel);
    let runs_back = max(smoothstep(0.72, 0.9, rill.z), 0.7 * smoothstep(0.76, 0.92, small.z)) * smoothstep(0.1, 0.6, runs.part);
    bed.colour = mix(bed.colour, SOAKED, 0.5 * runs_back);
    bed.leans -= runs_back * (0.12 * rill.xy + 0.03 * small.xy);
  }
  var shine = film;
  if pixel < 0.04 {
    // Here and there the waves have left ripples, and water stands between them.
    let lies = smoothstep(-0.1, 0.5, land.finer.w + 0.4 * land.finest.w);
    let wave = many_waves(spot.close + 0.06 * land.finest.zw, NEAR, vec2f(9, -4), pixel);
    let one = dune_at(wave, lies, 0.3, pixel);
    bed.leans += one.leans;
    bed.colour *= 1 + 0.18 * (one.high - 0.35);
    shine = mix(shine, saturate(1.5 * film) * (1 - one.high), lies);
  }
  bed.colour = mix(bed.colour, SKY_ON_FILM, 0.3 * shine);
  if pixel < 0.004 {
    let shows = smoothstep(0.004, 0.0012, pixel);
    let grain = grain_at(spot.close, 2048);
    let dice = dice_of(grain.own);
    bed.colour *= 1 + shows * (0.42 * (dice.z - 0.5) - 0.25 * smoothstep(0.0005, 0.0, grain.edge));
    bed.colour = mix(bed.colour, vec3f(0.55, 0.5, 0.42), 0.45 * shows * step(dice.x, 0.07));
    bed.leans -= shows * 0.35 * grain.way * smoothstep(0.0011, 0.0, grain.edge);
  }
  let near = runs.seen * smoothstep(1.1, 0.0, runs.behind);
  if pixel < 0.02 {
    bed = casts_on(bed, spot.close, 0.16 * (1 - near), pixel);
    bed = shells_on(bed, spot.close, vec2f(113, 52), 0.018, 0.05 + 0.25 * near, pixel);
  }
  if pixel < 0.05 { bed = shells_on(bed, spot.close, vec2f(41, -17), 0.045, 0.03 + 0.2 * near, pixel); }

  // The rim of foam is thick where the wave has ended, and torn to lace behind that.
  let wide = 0.35 + 1.1 * runs.dice.y;
  let edge = saturate(0.5 + runs.behind / pixel);
  var white = mix(0.07, 0.95 * edge * smoothstep(wide, 0.0, runs.behind) * (0.45 + 0.55 * runs.dice.z), runs.seen);
  white = saturate(white * (1 + 0.6 * land.finest.w) - 0.02);
  if pixel < 0.13 && white > 0.002 {
    var one = lace_in(white, spot.close + 0.05 * land.finest.wz, vec2f(14, -5), 0.05 * land.finest.w, pixel);
    if pixel < 0.03 { one = lace_in(one.y, spot.close, vec2f(61, 22), 0, pixel); }
    white = one.x;
    if pixel < 0.008 {
      bed.colour = bubbles_on(bed.colour, spot.close, vec2f(151, 64), 0.7 * saturate(1.4 * one.y), pixel);
      bed.colour = bubbles_on(bed.colour, spot.close, vec2f(-389, 170), saturate(1.4 * one.y), pixel);
    }
  }
  bed.colour = mix(bed.colour, FOAM * 1.12, saturate(white));
  return Ground(bed.colour, 0.06 + 0.22 * shine * (1 - white), 1, bed.leans * (1 - 0.6 * white), bed.ink * (1 - white));
}

fn wild(spot: Spot) -> Ground {
  let land = land_at(spot);
  let broad = 5 * land.wide.xy + 1.1 * land.fine.xy + 0.12 * land.finer.xy + 0.01 * land.finest.xy;
  if IS_WET { return wet_on(land, 0.4 * broad, spot); }
  return dry_on(land, broad, spot);
}
