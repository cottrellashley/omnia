// What a winter lays over the grounds of `grounds.wgsl`: snow over all that is land, and ice over all that is water. From far
// off both look as they do in the picture of the globe. Closer by snow lies in drifts, and ice is made of plates. Over that
// plain ice whoever draws the ground lays `FROZEN`, the ground of the kit that has floes and open cracks, once it is built.

// A ground in its winter. `point`: where the spot lies in the picture, as `winter.wgsl` in the kit asks for it, and `pixel`:
// how wide a pixel is there, in widths of the picture.
fn in_winter(ground: Ground, spot: Spot, point: vec3f, pixel: f32) -> Ground {
  // Water is told by how smooth it is, as `wet_in` has it.
  let wet = saturate((ground.gloss - 0.3) / 0.4);
  var seen = ground;
  if wet < 1 {
    let much = (1 - wet) * in_patches(snow_lies(point, pixel), spot);
    if much > 0 { seen = under_snow(seen, much, spot); }
  }
  if wet > 0 {
    let much = wet * ice_lies(point, pixel);
    if much > 0 { seen = under_ice(seen, much, spot); }
  }
  return seen;
}

// Whether a sort is one of ice, at every time of the year. No winter has to lay any over it.
fn is_ice(look: u32) -> bool {
  return look == ICE || look == PACK_ICE || look == ICE_FLOES;
}

// How much of a spot of water that ground of ice covers.
fn frozen(spot: Spot, point: vec3f, pixel: f32) -> f32 {
  return in_patches(ice_lies(point, pixel), spot);
}

// How much of a spot is white where so much of the ground round it is. Snow comes and melts in patches. Where years pass too
// fast to be followed there are none.
fn in_patches(share: f32, spot: Spot) -> f32 {
  if share <= 0 || share >= 1 { return share; }
  let patchy = (1 - winter.dated.evened) * (soft(spot, 64, 31) + 0.5 * soft(spot, 8, 32));
  return saturate(share + 4 * share * (1 - share) * patchy);
}

fn under_snow(ground: Ground, much: f32, spot: Spot) -> Ground {
  let drift = drifts_at(spot);
  // From far off a wood stands out of the snow and stays dark, as on the globe. Close by each tree is drawn by itself, and the
  // ground under it is white.
  let far = smoothstep(WHOLE_WOODS.x, WHOLE_WOODS.y, spot.pixel);
  let close = max(ground.colour, WHITE_SNOW * (1 + 0.05 * drift.z)) * grains_of_snow(spot);
  let white = mix(close, snowed(ground.colour, 1), far);
  return Ground(
    mix(ground.colour, white, much),
    ground.gloss * (1 - much),
    ground.much,
    mix(ground.leans, 0.2 * ground.leans + drift.xy, much),
    ground.ink * (1 - much),
  );
}
// From the first of these widths of a pixel a wood begins to be told as a whole, in metres, and from the second it is.
const WHOLE_WOODS = vec2f(0.6, 3);

fn under_ice(ground: Ground, much: f32, spot: Spot) -> Ground {
  let floe = mud(vec3f(spot.at / FLOE, 0.6), spot.pixel / FLOE);
  let lies = on_floe(much, floe, spot.pixel / FLOE);
  // Each plate is made of smaller ones, which have frozen to each other. Along their edges they are pressed up, and what has
  // torn since is dark.
  let part = mud(vec3f(spot.at / PART, 1.6), spot.pixel / PART);
  let seam = smoothstep(0.05, 0.0, part.x) * (1 - lost(spot.pixel / PART * 6));
  let tear = smoothstep(0.022, 0.0, floe.x) * (1 - lost(spot.pixel / FLOE * 12));
  var colour = WHITE_ICE * (0.93 + 0.14 * floe.z) * (0.97 + 0.06 * part.z) * (1 - 0.10 * seam);
  colour = mix(colour, TORN_ICE, 0.45 * tear);
  let drift = drifts_at(spot);
  return Ground(
    mix(ground.colour, colour * grains_of_snow(spot), lies),
    mix(ground.gloss, 0.12, lies),
    ground.much,
    mix(ground.leans, 0.8 * drift.xy, lies),
    ground.ink * (1 - lies),
  );
}
// How wide a plate of ice is, and how wide its parts are, in metres.
const FLOE = 128.0;
const PART = 16.0;
const TORN_ICE = vec3f(0.23, 0.38, 0.47);

// The wind lays snow in drifts, longer along its way than across. How steep they are along the two axes of the pattern of the
// ground, and how high, from about -1 to 1.
fn drifts_at(spot: Spot) -> vec3f {
  let wide = drift_of(spot.at, 32, spot.pixel, 0.31);
  let some = drift_of(spot.at, 4, spot.pixel, 0.77);
  let fine = drift_of(spot.close, 0.5, spot.pixel, 0.53);
  return vec3f(0.055 * wide.xy + 0.05 * some.xy + 0.05 * fine.xy, 0.6 * wide.z + 0.4 * some.z + 0.3 * fine.z);
}

// Those of one size, in metres across. The two axes along the wind and across it are told in whole numbers, so they close where
// the pattern of the ground comes again.
fn drift_of(at: vec2f, size: f32, pixel: f32, sort: f32) -> vec3f {
  let one = hills(vec3f((2 * at.x + at.y) / 4, 2 * at.y - at.x, 0) / size + vec3f(0, 0, sort), 2 * pixel / size);
  return vec3f(0.5 * one.x - one.y, 0.25 * one.x + 2 * one.y, one.w);
}

// Close by, snow is a skin of grains, and here and there one of them throws the light back.
fn grains_of_snow(spot: Spot) -> f32 {
  let shows = 1 - smoothstep(0.0015, 0.005, spot.pixel);
  if shows <= 0 { return 1; }
  let dice = strewn(vec3i(vec2i(floor(spot.close * 384)), 77));
  return 1 + shows * (0.12 * (dice.y - 0.5) + 0.35 * step(0.975, dice.x));
}
