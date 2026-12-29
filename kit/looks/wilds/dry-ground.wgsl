// Dry land where few stones lie: sand that the wind has laid down, bare earth, and earth under low bushes. They lie in patches
// beside each other and beside stones. So all of them share their hills, their dry beds and their tones, and where one ends
// nobody sees a line.

const FINE_SAND = vec3f(0.44, 0.35, 0.24);
const RED_GRAINS = vec3f(0.385, 0.265, 0.165);
const COARSE_SAND = vec3f(0.33, 0.262, 0.19);
const PALE_CRUST = vec3f(0.4, 0.32, 0.23);
const WARM_CRUST = vec3f(0.3, 0.215, 0.145);
const LIVING_CRUST = vec3f(0.17, 0.135, 0.105);
const IN_EARTH = vec3f(0.06, 0.042, 0.03);
const DRY_STALK = vec3f(0.5, 0.42, 0.28);
const GREY_LEAF = vec3f(0.23, 0.235, 0.155);
const DULL_LEAF = vec3f(0.12, 0.137, 0.062);
const DEAD_TWIG = vec3f(0.25, 0.2, 0.145);
// A bush as tall as a man, from above, together with its shadow.
const TALL_BUSH = vec3f(0.055, 0.066, 0.032);

// Something that has come this way, and left the marks of its feet in two rows with the line of its tail between them.
fn track_on(under: Bed, at: vec2f, much: f32, pixel: f32) -> Bed {
  let one = strewn_at(at, NEAR, vec2f(2, -1), 2.2);
  let along = 2.2 * one.along;
  let is_there = much * step(one.dice.x, 0.55) * step(abs(one.along), 1) * step(0.06, one.edge) * smoothstep(0.012, 0.004, pixel);
  if is_there <= 0 { return under; }
  let winds = one.across - 0.16 * sin(1.7 * along + 6 * one.dice.y) - 0.03 * sin(6.3 * along);
  let side = sign(winds);
  let beat = 0.026;
  let nth = along / beat + 0.25 * side;
  let foot = vec2f((fract(nth) - 0.5) * beat, abs(winds) - 0.021);
  let deep = max(line_in(length(foot * vec2f(1, 0.6)), 0.0042, pixel), 0.45 * line_in(abs(winds), 0.0016, pixel)) * is_there;
  var bed = under;
  bed.colour *= 1 - 0.42 * deep;
  bed.leans += 0.5 * is_there * smoothstep(0.012, 0.005, length(foot)) * foot / 0.008;
  return bed;
}

// Sand in long tongues, as the wind lays it behind whatever stops it. Between them lie the coarse grains that it cannot carry.
fn sand_on(land: Land, broad: vec2f, spot: Spot) -> Bed {
  let pixel = spot.pixel;
  let tongue = long_ridges(spot.at + 30 * land.wide.zw + 3 * land.fine.zw, WIDE, vec2f(12, 4), pixel);
  let streak = long_ridges(spot.at + 4 * land.fine.zw + 0.5 * land.finer.zw, WIDE, vec2f(60, 20), pixel);
  let lies = 0.45 * land.vast.z + 0.5 * land.wide.z + 1.1 * (tongue.z - 0.35) + 0.5 * (streak.z - 0.35) + 0.15 * land.finer.z;
  let deep = smoothstep(-0.55, 0.2, lies);
  var bed: Bed;
  bed.colour = mix(FINE_SAND, RED_GRAINS, 0.55 * smoothstep(-0.3, 0.6, land.vast.w + 0.4 * land.wide.w));
  bed.colour = mix(mix(COARSE_SAND, GRIT, 0.5), bed.colour, 0.2 + 0.8 * deep) * (1 + 0.1 * land.fine.w + 0.08 * land.finer.w);
  bed.colour = mix(bed.colour, WASHED, 0.6 * washed_at(land));
  bed.leans = broad + 1.4 * tongue.xy + 0.35 * streak.xy;
  if pixel < 0.4 {
    // Close to the ground the wind sorts it. What is fine and pale lies in thin streaks behind whatever shelters it.
    let thin = long_ridges(spot.at + 0.8 * land.finer.zw + 0.1 * land.finest.zw, WIDE, vec2f(270, 90), pixel);
    let pale = thin.z - 0.35 + 0.35 * land.finest.w;
    bed.colour *= mix(vec3f(1), vec3f(1.2, 1.24, 1.3), pale);
    bed.leans += 0.13 * thin.xy;
  }
  // It lies in low waves, 20 m apart, then in waves of a few steps, and in ripples as wide as a hand.
  var open_sand = 1.0;
  if pixel < 7 {
    let wave = many_waves(spot.at + 4 * land.fine.zw, WIDE, vec2f(4, 1), pixel);
    let one = dune_at(wave, smoothstep(0.1, 0.45, 0.45 * land.vast.z + 0.6 * land.wide.z + 0.2 * land.fine.w), 0.36, pixel);
    open_sand -= one.steep;
    bed.leans += one.leans;
    bed.ink = 0.4 * one.crest;
    bed.colour *= 1 + 0.12 * (one.high - 0.35);
  }
  if pixel < 1 {
    let wave = many_waves(spot.at + 0.35 * land.finer.zw, WIDE, vec2f(33, -5), pixel);
    let one = dune_at(wave, open_sand * smoothstep(0.45, 0.2, abs(lies + 0.2 + 0.3 * land.fine.w)), 0.36, pixel);
    bed.leans += one.leans;
    bed.colour *= 1 + 0.16 * (one.high - 0.35);
  }
  if pixel < 0.04 {
    let ripple = many_waves(spot.close + 0.05 * land.finest.zw, NEAR, vec2f(10, 2), pixel);
    let one = dune_at(ripple, open_sand * smoothstep(0.1, 0.7, deep + 0.3 * land.finest.w), 0.42, pixel);
    bed.leans += one.leans;
    bed.colour *= 1 + 0.2 * (one.high - 0.35);
  }
  if pixel < 0.012 { bed = track_on(bed, spot.close, open_sand, pixel); }
  if pixel < 0.004 {
    let shows = smoothstep(0.004, 0.0012, pixel);
    let grain = grain_at(spot.close, 2048);
    let dice = dice_of(grain.own);
    bed.colour *= 1 + shows * (0.4 * (dice.z - 0.5) - 0.3 * smoothstep(0.0005, 0.0, grain.edge));
    bed.colour = mix(bed.colour, vec3f(0.07, 0.055, 0.05), 0.6 * shows * step(0.96, dice.x));
    bed.colour = mix(bed.colour, vec3f(0.68, 0.61, 0.5), 0.5 * shows * step(dice.x, 0.08));
    bed.leans -= shows * 0.5 * grain.way * smoothstep(0.0011, 0.0, grain.edge);
  }
  // Stones stick out of it, the more the thinner it lies.
  let bare = 1 - 0.85 * deep;
  if pixel < 0.0028 {
    let grain = grain_at(spot.close, 1024);
    bed.colour = mix(bed.colour, stone_of(dice_of(grain.own)), 0.6 * bare * smoothstep(0.0028, 0.001, pixel) * step(0.35, dice_of(grain.own).x));
  }
  bed = small_stones_on(bed, vec3f(0.4, 0.3, 0.1 + 0.25 * crowd_at(land, vec2f(0), land.fine.w)) * bare, 0.4, land, spot);
  return blocks_on(bed, vec2f(0.02, -0.05), vec2f(0.38, 0.34), 0.4, land, spot);
}

// Bare earth: a crust that has cracked as it dried, with rills that the last rain has cut and dark skins of what lives on it.
fn earth_on(land: Land, broad: vec2f, spot: Spot) -> Bed {
  let pixel = spot.pixel;
  let rill = few_ridges(spot.at + 14 * land.fine.zw + 1.6 * land.finer.zw, WIDE, vec2f(7, -3), pixel);
  let small_rill = few_ridges(spot.at + 1.7 * land.finer.zw + 0.2 * land.finest.zw, WIDE, vec2f(29, 13), pixel);
  let runs = max(washed_at(land), max(smoothstep(0.66, 0.82, rill.z), 0.8 * smoothstep(0.7, 0.86, small_rill.z + 0.12 * land.fine.w)));
  let lives = (1 - runs) * smoothstep(-0.05, 0.5, 0.6 * land.wide.w + 0.5 * land.fine.z + 0.4 * land.finer.z + 0.25 * land.finest.z);
  var bed: Bed;
  bed.colour = mix(WARM_CRUST, PALE_CRUST, smoothstep(-0.6, 0.7, land.vast.w + 0.6 * land.fine.w + 0.3 * land.finer.w));
  bed.colour = mix(bed.colour, LIVING_CRUST, 0.42 * lives);
  bed.colour = mix(bed.colour, WASHED, 0.75 * runs) * (1 + 0.1 * land.finer.z + 0.08 * land.finest.z);
  bed.leans = broad - 1.1 * runs * (rill.xy + 0.35 * small_rill.xy);
  // Where nothing has walked for long the crust is whole. Its cracks are closer the closer one looks.
  let whole = (1 - runs) * smoothstep(-0.5, 0.25, 0.5 * land.fine.w + 0.6 * land.finer.z - 0.3 * lives + 0.2 * land.finest.w);
  var crack = 0.0;
  var deep = 0.0;
  if pixel < 0.35 {
    let one = cake_on(plate_at(spot.close + 0.09 * land.finest.zw, NEAR, vec2f(7, 4)), 0.744, 0.03 * whole, 0.1, pixel);
    crack = one.crack;
    deep = one.crack * one.deep;
    bed.colour *= 1 + whole * (0.14 * (one.dice.x - 0.5) + 0.08 * one.rim);
    bed.leans += whole * one.leans;
    bed.ink = 0.5 * one.line * whole;
  }
  if pixel < 0.065 {
    let one = cake_on(plate_at(spot.close + 0.012 * land.finest.wz, NEAR, vec2f(38, -19)), 0.141, 0.007 * whole, 0.26, pixel);
    crack = max(crack, one.crack);
    deep = max(deep, one.crack * one.deep);
    bed.colour *= 1 + whole * (0.2 * (one.dice.x - 0.5) + 0.14 * one.rim);
    bed.leans += whole * one.leans;
    bed.ink = max(bed.ink, 0.4 * one.line * whole);
  }
  if pixel < 0.006 {
    // Close by it is all crumbs, and air has left small holes in the crust.
    let shows = smoothstep(0.006, 0.0016, pixel);
    let crumb = grain_at(spot.close + 0.0015 * land.finest.zw, 1024);
    let dice = dice_of(crumb.own);
    bed.colour *= 1 + shows * (0.34 * (dice.x - 0.5) - 0.24 * smoothstep(0.0012, 0.0, crumb.edge));
    bed.leans += shows * (0.4 * (dice.yz - 0.5) - 0.4 * smoothstep(0.0015, 0.0, crumb.edge) * crumb.way);
    let bubble = middle_at(spot.close, NEAR, vec2f(330, 120));
    let hole = disc_in(length(bubble.xy), 0.0021 * dice_of(bubble.z).y, pixel) * step(0.78, dice_of(bubble.z).x);
    crack = max(crack, 0.8 * shows * hole * whole);
  }
  bed.colour = mix(bed.colour, mix(0.5 * bed.colour, IN_EARTH, smoothstep(0.05, 0.6, deep)), crack);
  bed.leans *= 1 - crack;
  bed.ink *= 1 - crack;
  if pixel < 1.2 { bed = ants_on(bed, land, spot); }
  // Clods where it is broken, and few stones, more of them in the rills.
  let loose = 0.1 + 0.3 * (1 - whole);
  if pixel < 0.02 {
    let plate = whole_plate_at(spot.close, NEAR, vec2f(-104, 47), pixel);
    let one = lump_on(plate, 0.0526, loose, 0.8, 0.45, pixel);
    bed = laid_on(bed, mix(WARM_CRUST, PALE_CRUST, one.dice.y) * (0.72 + 0.4 * one.high), one.leans, one.much, one.hides, 0.35 * one.line);
  }
  bed = small_stones_on(bed, vec3f(0.14, 0.1, 0.05) + vec3f(0.4, 0.3, 0.08) * runs, 0.4, land, spot);
  if pixel < 0.012 {
    bed = stalk_on(bed, spot.close + 0.02 * land.finest.zw, vec2f(13, 6), 0.17, 0.5, pixel);
    bed = stalk_on(bed, spot.close, vec2f(-31, 44), 0.05, 0.4, pixel);
  }
  return bed;
}

// Dry stalks that lie where they fell, `half` as long as they are.
fn stalk_on(under: Bed, at: vec2f, turn: vec2f, half: f32, share: f32, pixel: f32) -> Bed {
  let one = lying_at(at, NEAR, turn, half);
  let bend = 0.12 * half * (one.dice.y - 0.5) * one.along * one.along;
  let far = abs(one.across - bend);
  let thick = 0.0011 + 0.0012 * one.dice.z;
  let is_there = step(one.dice.x, share) * step(abs(one.along), 1) * smoothstep(0.012, 0.004, pixel);
  let much = is_there * line_in(far, thick, pixel);
  let hides = 0.7 * is_there * smoothstep(5 * thick, thick, far);
  let colour = mix(DEAD_TWIG, DRY_STALK, step(0.3, one.dice.z)) * (0.8 + 0.4 * one.dice.y);
  return laid_on(under, colour, one.aside * clamp((one.across - bend) / thick, -1, 1), much, hides, 0);
}

// Ants keep a round place clear about their door, and paths lead away from it.
fn ants_on(under: Bed, land: Land, spot: Spot) -> Bed {
  let pixel = spot.pixel;
  let one = middle_at(spot.at + 0.2 * land.finer.zw, WIDE, vec2f(13, 6));
  let dice = dice_of(one.z);
  let is_there = step(dice.x, 0.3) * smoothstep(1.2, 0.4, pixel);
  if is_there <= 0 { return under; }
  let half = 0.8 + 1.4 * dice.y;
  let far = length(one.xy) + 0.1 * land.finest.z;
  let clear = is_there * smoothstep(half + 0.2, half - 0.15, far);
  var bed = under;
  bed.colour = mix(bed.colour, PALE_CRUST * 1.12, 0.8 * clear);
  bed.leans = mix(bed.leans, 0.2 * land.finest.xy, 0.7 * clear);
  // Three paths, each as wide as two hands.
  let around = atan2(one.y, one.x) * 0.15915494 * 3 + dice.z + 0.08 * land.finer.w * far;
  let beside = abs(fract(around) - 0.5) * 2.0943951 * far;
  let path = is_there * line_in(beside, 0.06, pixel) * smoothstep(3.6 * half, 1.2 * half, far) * step(half - 0.2, far);
  bed.colour = mix(bed.colour, PALE_CRUST * 1.08, 0.65 * path);
  // What they carry up lies in a ring round the door.
  let ring = is_there * smoothstep(0.34, 0.22, far);
  bed.leans += ring * 0.55 * one.xy / max(far, 0.02) * sign(far - 0.09);
  bed.colour = mix(bed.colour * (1 - 0.25 * is_there * smoothstep(0.5, 0.3, far) * (1 - ring)), PALE_CRUST * 1.2, 0.7 * ring);
  bed.colour = mix(bed.colour, IN_EARTH, is_there * disc_in(length(one.xy), 0.03, pixel));
  return bed;
}

// The colour of a leaf, or of a whole bush: dull green, or grey with the fine hairs that keep the sun off. `grey`: how many are.
fn leaf_of(dice: vec3f, grey: f32) -> vec3f {
  return mix(DULL_LEAF, GREY_LEAF, saturate(grey + 0.6 * (dice.y - 0.5))) * (0.78 + 0.44 * dice.x);
}

// One low bush: a dome of small leaves on thin twigs.
struct Bush {
  // The way from its middle to the spot, how far its rim lies from its middle there, and how wide it is, all in metres.
  away: vec2f,
  rim: f32,
  half: f32,
  // How far one sees it as a thing of its own, from 0 to 1.
  seen: f32,
  // How far out the spot lies on it, from 0 in its middle to 1 at its rim.
  out: f32,
  // A number from 0 to 1 that it has by chance.
  own: f32,
}

// The bush on the plate of a spot. None is wider than its plate has room for. `widest`: how far one reaches from its middle at most,
// in metres. `share`: on how many of the plates one stands.
fn bush_at(at: vec2f, round: f32, turn: vec2f, widest: f32, share: f32, ragged: f32, pixel: f32) -> Bush {
  let one = middle_at(at, round, turn);
  let dice = dice_of(one.z);
  let around = atan2(-one.y, -one.x);
  // No bush is round. It has arms, and each has others.
  let half = min(widest, 1.05 * one.w) * (0.5 + 0.5 * dice.y) * step(dice.x, share);
  let arms = 0.14 * cos(2 * around + 40 * dice.x) + 0.09 * cos(3 * around - 9 * dice.z) + 0.05 * cos(7 * around + 23 * dice.y);
  let rim = half * (1 + arms + ragged);
  let seen = smoothstep(0.55, 0.2, pixel * 16 * length(turn) / round);
  return Bush(-one.xy, rim, half, seen, length(one.xy) / max(rim, 1e-4), one.z);
}

// The leaves of a bush, `half` as long as they are, one to each plate. A leaf is there as a whole or not at all, so the rim of a
// bush is made of leaves. `light`: how much light gets to them. `reach`: how far out they grow, as a part of the bush. `share`: how many
// of them are left.
fn leaves_of(under: Bed, bush: Bush, at: vec2f, turn: vec2f, half: f32, light: f32, grey: f32, reach: f32, share: f32, shows: f32, pixel: f32) -> Bed {
  let one = lying_at(at, NEAR, turn, half);
  let middle = (bush.away - one.along * one.long * one.way - one.across * one.aside) / bush.rim;
  let is_there = shows * step(length(middle) + 0.3 * (one.dice.z - 0.5), reach) * step(abs(one.along), 1) * step(one.dice.x, share);
  if is_there <= 0 { return under; }
  let wide = 0.5 * one.long * sqrt(saturate(1 - one.along * one.along)) * (1 - 0.3 * one.along);
  let from_rim = wide - abs(one.across);
  let across = clamp(one.across / max(wide, 1e-5), -1, 1);
  // The two halves of a leaf stand up a little, so one of them is lighter.
  var colour = leaf_of(fract(one.dice.zxy * 7.7), grey) * light * (1 + 0.12 * sign(across));
  colour = mix(colour, 1.4 * colour + 0.02, line_in(abs(one.across), 0.035 * half, pixel));
  let leans = 0.45 * across * one.aside + 0.8 * (fract(one.dice.xy * 5.3) - 0.5) + 0.85 * middle;
  let much = is_there * saturate(0.5 + from_rim / pixel);
  let hides = is_there * smoothstep(-0.32 * half, 0, from_rim);
  let line = 0.35 * is_there * band(from_rim, -0.4 * pixel, 0.9 * pixel, pixel) * smoothstep(10, 30, half / pixel);
  return laid_on(under, colour, leans, much, 0.85 * hides, line);
}

// Low bushes stand on the ground in two sizes. Where two of them meet, each ends where it goes down below the other. This is the one
// that a spot shows, if there is any. `shares`: on how many of their places there is a small one, and a large one.
fn upper_bush(shares: vec2f, land: Land, spot: Spot) -> Bush {
  let ragged = 0.14 * land.finest.z;
  let small = bush_at(spot.close + 0.05 * land.finest.wz, NEAR, vec2f(6, -3), 0.42, shares.x, ragged, spot.pixel);
  let large = bush_at(spot.at + 0.3 * land.finer.zw, WIDE, vec2f(170, 60), 1.0, shares.y, ragged, spot.pixel);
  if large.out < small.out { return large; }
  return small;
}

// How far a spot lies within the rim of a bush, in metres.
fn within(bush: Bush) -> f32 {
  return (1 - bush.out) * bush.rim;
}

fn is_dead(bush: Bush) -> bool {
  return fract(bush.own * 67.7) > 0.88;
}

// Whether a bush hides all that lies below it.
fn hides_all(bush: Bush, pixel: f32) -> bool {
  return bush.seen >= 1 && !is_dead(bush) && within(bush) > 0.15 * bush.half + 0.05 + pixel;
}

fn bush_on(under: Bed, bush: Bush, grey: f32, land: Land, spot: Spot) -> Bed {
  let pixel = spot.pixel;
  let from_it = within(bush);
  if bush.half <= 0 || bush.seen <= 0 || from_it < -0.3 * bush.half - 0.06 { return under; }
  var bed = under;
  let is_dead = is_dead(bush);
  let dice = fract(bush.own * vec3f(5.3, 19.1, 23.7));
  let own_grey = grey + 0.5 * (dice.y - 0.5);
  // Closer its leaves stand in clumps with shade between them, and each clump is made of sprigs.
  let clumped = smoothstep(0.05, 0.018, pixel);
  var clump = Cushion(vec2f(0), 0.55, vec3f(0.5));
  if clumped > 0 {
    clump = cushion_at(spot.close + 0.02 * land.finest.wz, vec2f(52, -21), 0.6, pixel);
    if pixel < 0.02 {
      let sprig = cushion_at(spot.close + 0.012 * clump.dice.xy, vec2f(170, 62), 0.55, pixel);
      clump.leans += sprig.leans;
      clump.high = 0.6 * clump.high + 0.4 * sprig.high;
    }
  }
  let from_rim = from_it + clumped * 0.075 * (clump.high - 0.6);
  let shows = smoothstep(0.0075, 0.003, pixel);
  let body = saturate(0.5 + (from_rim - 0.1 * shows * bush.half) / max(pixel, 0.06 * bush.half));
  var colour = select(leaf_of(dice, own_grey), DEAD_TWIG, is_dead) * (0.62 + 0.5 * sqrt(saturate(from_rim / bush.rim)));
  colour *= mix(1, (0.5 + 0.85 * clump.high) * (0.85 + 0.3 * clump.dice.x), clumped);
  // Under its leaves it is dark, and nothing is there but twigs.
  colour *= 1 - 0.55 * shows;
  let far = max(length(bush.away), 1e-4);
  let way = bush.away / far;
  let leans = (1 - 0.5 * shows) * (way * smoothstep(0.0, 0.9, bush.out) + clumped * clump.leans);
  let hides = bush.seen * smoothstep(-0.3 * bush.half, 0.05 * bush.half, from_rim);
  bed = laid_on(bed, colour, leans, bush.seen * body * select(1.0, 1 - 0.6 * shows, is_dead), hides, 0);
  if shows <= 0 || from_rim < -0.05 { return bed; }

  // Its arms run out from the middle, and part in two half way.
  let forks = step(0.42 * bush.half, far);
  let arm = atan2(way.y, way.x) * 0.15915494 * (8 + floor(5 * dice.x)) * (1 + forks) + 0.35 * sin(9 * far / bush.half + 6 * dice.y) + 0.12 * land.finest.w;
  let aside = (fract(arm) - 0.5) * 6.2831853 / ((8 + floor(5 * dice.x)) * (1 + forks)) * far;
  let thick_there = 0.0014 + 0.009 * bush.half * saturate(1.05 - bush.out) / (1 + forks);
  let is_twig = shows * step(bush.out, 0.8 + 0.3 * fract(0.618 * floor(arm)));
  let across = vec2f(-way.y, way.x) * clamp(aside / thick_there, -1, 1);
  bed = laid_on(bed, DEAD_TWIG * (0.7 + 0.5 * fract(0.37 * floor(arm))), across, is_twig * line_in(abs(aside), thick_there, pixel), 0.6 * is_twig * smoothstep(3 * thick_there, thick_there, abs(aside)), 0);
  // Its leaves lie in three layers. Those below lie in the shade of those above, and so do those between two clumps.
  let left = select(0.94, 0.12, is_dead);
  let lit = 0.55 + 0.75 * clump.high;
  bed = leaves_of(bed, bush, spot.close + 0.011 * land.finest.zw, vec2f(290, 110), 0.0105, 0.6 * lit, own_grey, 1.04, left, shows, pixel);
  bed = leaves_of(bed, bush, spot.close - 0.013 * land.finest.zw, vec2f(-190, 260), 0.0115, 0.85 * lit, own_grey, 0.98, left, shows, pixel);
  return leaves_of(bed, bush, spot.close + 0.007 * land.finest.zw, vec2f(120, -270), 0.012, 1.1 * lit, own_grey, 0.4 + 0.5 * clump.high, left, shows, pixel);
}

// Bushes as tall as a man stand on it too. Each is a thing of its own, and is drawn once it is some pixels wide. From further off
// the ground shows their crowns, or it would turn dark and green at once.
fn far_bushes_on(under: Bed, share: f32, land: Land, spot: Spot) -> Bed {
  let much = saturate(log2(spot.pixel / 0.13) / 3.2);
  if much <= 0 { return under; }
  let size = 4.06;
  let one = middle_at(spot.at + 0.3 * land.finer.wz, WIDE, vec2f(-26, 91));
  let dice = dice_of(one.z);
  let seen = smoothstep(0.6, 0.25, spot.pixel / size);
  let half = 1.6 * (0.75 + 0.35 * dice.y);
  let covers = much * mix(0.52 * share, step(dice.x, share) * disc_in(length(one.xy), half, spot.pixel), seen);
  return Bed(mix(under.colour, TALL_BUSH * (0.8 + 0.4 * dice.z), covers), under.leans, under.ink);
}

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let land = land_at(spot);
  let washed = washed_at(land);
  let broad = 13 * land.vast.xy + 6 * land.wide.xy + 1.3 * land.fine.xy + 0.14 * land.finer.xy + 0.01 * land.finest.xy - 3 * washed * land.bed.xy;
  if IS_SAND {
    let bed = sand_on(land, broad, spot);
    return Ground(bed.colour, 0, 1, bed.leans, bed.ink);
  }
  // Bushes stand closest along the dry beds, where some water is left deep down.
  let beside = 4 * washed * (1 - washed);
  let thick = saturate(0.45 + 0.5 * land.fine.w + 0.35 * land.wide.z + 0.3 * land.vast.w + 0.4 * beside - 0.6 * washed);
  let grey = saturate(0.5 + 0.7 * land.vast.z + 0.5 * land.fine.z);
  let shares = vec2f(0.2 + 0.7 * thick, 0.15 + 0.75 * thick);
  var bush: Bush;
  if HAS_BUSHES && pixel < 1.2 { bush = upper_bush(shares, land, spot); }
  var bed: Bed;
  // Nobody sees what lies under the middle of a bush.
  if !hides_all(bush, pixel) {
    bed = earth_on(land, broad, spot);
    bed = blocks_on(bed, vec2f(0.01, -0.05), vec2f(0.2, 0.2), 0.4, land, spot);
  }
  if HAS_BUSHES {
    // From afar one sees no single one, but how much of the ground they cover all together.
    let unseen = shares * smoothstep(vec2f(0.2), vec2f(0.55), pixel * vec2f(1.118, 0.469));
    bed.colour = mix(bed.colour, 0.8 * leaf_of(vec3f(0.5), grey), 0.36 * (1 - (1 - unseen.x) * (1 - unseen.y)));
    bed = bush_on(bed, bush, grey, land, spot);
    bed = far_bushes_on(bed, 0.5 + 0.6 * thick, land, spot);
  }
  return Ground(bed.colour, 0, 1, bed.leans, bed.ink);
}
