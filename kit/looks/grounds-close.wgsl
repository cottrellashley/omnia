// What each sort of ground is made of, for an eye close by: blades, crumbs, stones, grains and boards. It comes in while the
// smallest of them grow larger than a pixel, and leads on to the sample of that ground that opens in the end. A flat roof
// under gravel takes its stones from here too.
//
// Each function hands over what the wash of its ground is multiplied by. On the whole that is 1. So a ground gets neither
// brighter nor darker while it shows more, and what a pixel cannot show is not there. None of them reads the noise more than
// five times, and from further away nobody reads anything.

// A place among things as small as grains.
struct CloseUp {
  // The corner that it counts from, in metres, and how far on from there it lies. A number on a chip has seven figures. So
  // a place that lies thousands of metres out has steps of half a millimetre, and here it would show. A corner is a whole
  // number, and stands some 100 m away.
  corner: vec2f,
  on: vec2f,
  // How wide a pixel is, in metres.
  pixel: f32,
}

// Where it lies among grains of such a size, for `hills` and `mud`. Both begin again after a few grains, and on the ground
// the eye would find that out. So it cuts through them aslant, and no two places of it are alike. Each `sort` has grains of
// its own.
fn among(here: CloseUp, size: vec2f, sort: f32) -> vec3f {
  let far = TURNED * vec3f(here.corner / size, sort);
  return far - 24 * floor(far / 24) + TURNED * vec3f(here.on / size, 0);
}

// The same for what is long and lies along a way.
fn along_way(here: CloseUp, way: vec2f, size: vec2f, sort: f32) -> vec3f {
  let turn = mat2x2f(way.y, way.x, -way.x, way.y);
  return among(CloseUp(turn * here.corner, turn * here.on, here.pixel), size, sort);
}

// How far grains of such a size are seen, from 0 to 1. They come in while one grows from 1 pixel to 4.
fn seen_as(size: f32, here: CloseUp) -> f32 {
  return 1 - smoothstep(0.25, 0.9, here.pixel / size);
}

// Another chance out of the one that a cell has, from 0 to 1. It goes up and down and never jumps. For a pixel that lies on
// two cells has a number between theirs, and that changes with the least move of the eye.
fn by_turns(at: f32) -> f32 {
  return abs(2 * fract(at) - 1);
}

// Blades that lie over each other every way, light where they catch the light, and dark between them. `long` is how long
// one is, in metres.
fn blades(here: CloseUp, long: f32) -> vec3f {
  let near = seen_as(0.009, here);
  if near == 0 { return vec3f(1); }
  let tufts = hills(among(here, vec2f(0.19), 41), here.pixel / 0.19);
  let size = vec2f(0.0052, long);
  let pixel = here.pixel / size.x;
  let low = hills(along_way(here, vec2f(0.82, 0.57), size, 42), pixel).w;
  let middle = hills(along_way(here, vec2f(-0.5, 0.866), size, 43), pixel).w;
  let high = hills(along_way(here, vec2f(0.26, 0.966), size, 44), pixel).w;
  var seen = vec3f(0.5, 0.56, 0.6) + 0.35 * smoothstep(-0.2, 0.5, low);
  seen = laid_over(seen, vec3f(0.96, 0.98, 0.9), middle, -0.06 + 0.12 * tufts.x);
  seen = laid_over(seen, vec3f(1.1, 1.08, 0.98), high, 0.02 - 0.5 * tufts.w);
  // Here and there one is dry.
  seen = mix(seen, vec3f(1.9, 1.5, 1.35), 0.6 * smoothstep(0.5, 0.62, high - 0.4 * middle));
  return mix(vec3f(1), seen / vec3f(0.812, 0.824, 0.783), near);
}

fn laid_over(under: vec3f, colour: vec3f, high: f32, bar: f32) -> vec3f {
  let light = 0.72 + 0.62 * smoothstep(bar, bar + 0.65, high);
  return mix(under, colour * light, smoothstep(bar - 0.05, bar + 0.1, high));
}

// Bare earth: lumps, crumbs with dark holes between them, and a stone here and there.
fn crumbs(here: CloseUp) -> vec3f {
  let near = seen_as(0.03, here);
  if near == 0 { return vec3f(1); }
  let lumps = hills(among(here, vec2f(0.05), 45), here.pixel / 0.05).w;
  let fine = hills(among(here, vec2f(0.012), 46), here.pixel / 0.012).w;
  let sand = hills(among(here, vec2f(0.0025), 47), here.pixel / 0.0025).w;
  let some = mud(among(here, vec2f(0.045), 48), here.pixel / 0.045);
  var seen = vec3f((1 + 0.3 * lumps) * (1 + 0.3 * fine) * (1 + 0.16 * sand));
  seen *= 1 - 0.42 * smoothstep(0.22, 0.6, -(lumps + 0.5 * fine));
  let stone = smoothstep(0.8, 0.82, some.z) * smoothstep(0.1, 0.15, some.x + 0.03 * fine);
  seen = mix(seen, vec3f(1.16, 1.22, 1.34) * (0.92 + 0.8 * some.x + 0.1 * sand), stone);
  return mix(vec3f(1), seen, near);
}

// Loose stones, large ones and small ones between them.
fn loose_stones(here: CloseUp, size: f32) -> vec3f {
  let near = seen_as(size, here);
  if near == 0 { return vec3f(1); }
  let large = mud(among(here, vec2f(size), 49), here.pixel / size);
  let small = mud(among(here, vec2f(0.45 * size), 50), here.pixel / (0.45 * size));
  let grain = hills(among(here, vec2f(0.12 * size), 51), here.pixel / (0.12 * size)).w;
  let is_large = smoothstep(0.38, 0.42, large.z) * smoothstep(0.06, 0.09, large.x);
  let between = stone(small, 0.72);
  let seen = mix(between, stone(large, 1), is_large) * (1 + 0.1 * grain);
  return mix(vec3f(1), seen / vec3f(0.632, 0.622, 0.609), near);
}

// One stone, warm or cool by chance, brighter on top and dark all round.
fn stone(one: vec4f, light: f32) -> vec3f {
  let tone = 0.75 + 0.55 * by_turns(5.3 * one.z);
  let warm = mix(vec3f(0.95, 1, 1.07), vec3f(1.09, 1, 0.88), by_turns(11.7 * one.z));
  // At its very edge the pattern goes over from one stone to the next, and so would the tone. It is dark there.
  return light * mix(vec3f(0.42), warm * tone * (1.12 - 0.35 * one.y), smoothstep(0.045, 0.19, one.x));
}

// The stones in the tar of a road. Some lie deeper than others, so less of them shows.
fn stones_in_tar(here: CloseUp) -> vec3f {
  let near = seen_as(0.015, here);
  if near == 0 { return vec3f(1); }
  let one = mud(among(here, vec2f(0.013), 52), here.pixel / 0.013);
  let grain = hills(among(here, vec2f(0.003), 53), here.pixel / 0.003).w;
  let deep = 0.3 * by_turns(5.3 * one.z);
  let shows = smoothstep(0.0, 0.1, one.x - deep + 0.05 * grain);
  let pale = smoothstep(0.8, 0.84, one.z);
  let tone = mix(vec3f(1.12, 1.1, 1.08), vec3f(1.95, 1.9, 1.78), pale) * (0.85 + 0.3 * one.z);
  let seen = mix(vec3f(0.82, 0.83, 0.86), tone, shows) * (1 + 0.13 * grain);
  return mix(vec3f(1), seen / vec3f(0.925, 0.925, 0.94), near);
}

// Stone or concrete that many feet go over: sand in it, stains on it, and what somebody has spat out, trodden flat.
fn worn_stone(here: CloseUp) -> vec3f {
  let near = seen_as(0.02, here);
  if near == 0 { return vec3f(1); }
  let sand = mud(among(here, vec2f(0.0026), 54), here.pixel / 0.0026);
  let grit = mud(among(here, vec2f(0.012), 55), here.pixel / 0.012);
  let stains = hills(among(here, vec2f(0.12), 56), here.pixel / 0.12).w;
  let spots = mud(among(here, vec2f(0.4), 57), here.pixel / 0.4);
  var seen = (0.93 + 0.14 * sand.z) * mix(0.93, 1.01, smoothstep(0.04, 0.2, sand.x)) * (1 + 0.08 * stains);
  let pit = smoothstep(0.88, 0.9, grit.z) * smoothstep(0.3, 0.2, grit.y);
  let fleck = smoothstep(0.12, 0.1, grit.z) * smoothstep(0.35, 0.25, grit.y);
  seen *= 1 - 0.3 * pit + 0.12 * fleck;
  seen *= 1 - 0.34 * smoothstep(0.66, 0.68, spots.z) * smoothstep(0.066, 0.05, spots.y + 0.012 * stains);
  return vec3f(mix(1, seen / 0.97, near));
}

// A joint between two slabs: a narrow groove, and the edges that the mason drew his iron along. It is told how far the spot
// lies from the middle of the joint, and how wide all of that is, in metres.
fn groove(here: CloseUp, from_middle: f32, wide: f32) -> f32 {
  let near = seen_as(0.3 * wide, here);
  if near == 0 { return 1; }
  let deep = 1 - smoothstep(0.1 * wide, 0.1 * wide + max(here.pixel, 0.05 * wide), from_middle);
  return mix(1, mix(1.12, 0.45, deep), near * (1 - step(0.5 * wide, from_middle)));
}

// Sand: small ripples, grains, and a shell or a stone here and there.
fn grains(here: CloseUp) -> vec3f {
  let near = seen_as(0.05, here);
  if near == 0 { return vec3f(1); }
  let ripples = hills(along_way(here, vec2f(0.8, 0.6), vec2f(0.055, 0.3), 58), here.pixel / 0.055).w;
  let sand = hills(among(here, vec2f(0.0024), 59), here.pixel / 0.0024).w;
  let some = mud(among(here, vec2f(0.09), 60), here.pixel / 0.09);
  var seen = vec3f((1 + 0.12 * ripples) * (1 + 0.16 * sand));
  let shell = smoothstep(0.88, 0.9, some.z) * smoothstep(0.24, 0.27, some.x);
  seen = mix(seen, vec3f(1.05, 1.07, 1.16) + 0.7 * some.x, shell);
  return mix(vec3f(1), seen, near);
}

// Rock that was pressed in layers, with glints in it and lichen on it.
fn layers_of_rock(here: CloseUp) -> vec3f {
  let near = seen_as(0.03, here);
  if near == 0 { return vec3f(1); }
  let layers = hills(along_way(here, vec2f(0.9, 0.44), vec2f(0.02, 0.24), 61), here.pixel / 0.02).w;
  let fine = hills(among(here, vec2f(0.004), 62), here.pixel / 0.004).w;
  // It is made of grains of its own, dark ones and pale ones.
  let mineral = mud(along_way(here, vec2f(0.9, 0.44), vec2f(0.0045, 0.011), 67), here.pixel / 0.0045);
  let patches = hills(among(here, vec2f(0.16), 63), here.pixel / 0.16).w;
  var seen = vec3f((1 + 0.3 * layers) * (1 + 0.12 * fine));
  let pale = smoothstep(0.88, 0.92, mineral.z) - smoothstep(0.14, 0.1, mineral.z);
  seen *= 0.96 + 0.3 * pale * smoothstep(0.05, 0.12, mineral.x);
  let lichen = smoothstep(0.36, 0.44, patches + 0.1 * fine + 0.1 * layers);
  seen = mix(seen, vec3f(1.2, 1.3, 1.1) * (1 + 0.25 * fine), 0.75 * lichen);
  return mix(vec3f(1), seen / 0.965, near);
}

// The grain of a board that is so wide. `own` tells a place across it and along it, in metres. Two nails hold it down on
// every beam.
fn grain_of_wood(here: CloseUp, own: vec2f, wide: f32) -> vec3f {
  let near = seen_as(0.016, here);
  if near == 0 { return vec3f(1); }
  let chance = strewn(vec3i(i32(floor(own.x / wide)), 3, 9));
  let at = vec3f(own.x, own.y + 9 * chance.x, chance.y);
  let lines = hills(TURNED * (at / vec3f(0.009, 0.42, 0.13)), here.pixel / 0.009).w;
  let fine = hills(TURNED * (at / vec3f(0.0022, 0.09, 0.17)), here.pixel / 0.0022).w;
  var seen = vec3f((1 + 0.34 * lines) * (1 + 0.16 * fine));
  let from_nail = vec2f(abs(fract(own.x / wide) - 0.5) * wide - 0.3 * wide, (fract(own.y / 1.2) - 0.5) * 1.2);
  let nail = 1 - smoothstep(0.006, 0.006 + max(here.pixel, 0.002), length(from_nail));
  seen = mix(seen, vec3f(0.4, 0.38, 0.36), 0.8 * nail);
  return mix(vec3f(1), seen, near);
}

// Paint on a hard court, rough with sand and worn by many feet.
fn painted_floor(here: CloseUp) -> vec3f {
  let near = seen_as(0.012, here);
  if near == 0 { return vec3f(1); }
  let sand = hills(among(here, vec2f(0.004), 68), here.pixel / 0.004).w;
  let worn = mud(among(here, vec2f(0.011), 69), here.pixel / 0.011);
  let bare = smoothstep(0.9, 0.93, worn.z) * smoothstep(0.1, 0.2, worn.x);
  return mix(vec3f(1), vec3f((1 + 0.2 * sand) * (1 - 0.35 * bare)), near);
}

// Leaves by the thousand, each with a tone of its own, dark where one looks in between them.
fn leaves(here: CloseUp, size: f32) -> vec3f {
  let near = seen_as(size, here);
  if near == 0 { return vec3f(1); }
  let long = vec2f(size, 1.8 * size);
  let upper = mud(along_way(here, vec2f(0.8, 0.6), long, 64), here.pixel / size);
  let lower = mud(along_way(here, vec2f(-0.6, 0.8), long, 65), here.pixel / size);
  let veins = hills(among(here, vec2f(0.1 * size), 66), here.pixel / (0.1 * size)).w;
  let is_upper = smoothstep(0.42, 0.46, upper.z) * smoothstep(0.05, 0.09, upper.x);
  let seen = mix(leaf(lower, 0.66), leaf(upper, 1.1), is_upper) * (1 + 0.08 * veins);
  return mix(vec3f(1), seen / vec3f(0.7, 0.705, 0.65), near);
}

fn leaf(one: vec4f, light: f32) -> vec3f {
  let tone = mix(vec3f(0.8, 0.9, 0.9), vec3f(1.24, 1.16, 0.95), by_turns(6.1 * one.z));
  return light * mix(vec3f(0.5), tone * (1.12 - 0.1 * smoothstep(0.3, 0.42, one.x)), smoothstep(0.045, 0.2, one.x));
}
