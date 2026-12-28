// Glass with flat sides, and the light that runs about in it.
//
// The line of sight goes in through one side, and is bent there. Then it runs on from side to side. A side that it meets
// too flat throws all of it back, and any other lets most of it out. So near its edges a pane shows what lies beside it and
// behind it many times over, and it has taken more colour there, because the way through it was longer.
//
// All of this is told in thousandths of a metre. The recipe says how long one of them is, in the field `wide`.

// How much it bends red, green and blue light.
const BENDS = vec3f(1.521, 1.525, 1.532);
// Its wash is the colour that white light has after so long a way through it.
const FAR_THROUGH = 20.0;
// So many sides are met before the rest of the light is lost.
const MOST_SIDES = 8;

// What lies round a clear thing in one way. Straight ahead it is what lies behind everything. To the sides, and back toward
// the eye, it is the studio with its lamps.
fn round_about(way: vec3f, sight: vec3f, rough: f32) -> vec3f {
  let lean = picture_way(turned(turn_of_piece, way));
  let seen_from = picture_way(turned(turn_of_piece, sight));
  let point = -seen_from.xy / max(picture.perspective, 0.01);
  let there = point + clamp(lean.xy / max(-lean.z, 0.2) + seen_from.xy, vec2f(-1.4), vec2f(1.4)) * 0.9;
  return mix(behind(there), from_way(lean, rough) + screen_over(lean), smoothstep(-0.80, -0.30, lean.z));
}

// Over the piece hangs a white screen with straight sides, and its middle is the brightest. Tells how much of its light comes
// from one way as the eye sees it.
fn screen_over(lean: vec3f) -> vec3f {
  let at = (lean.xz / max(lean.y, 0.05) - vec2f(-0.10, -0.12)) / vec2f(0.46, 0.33);
  let sides = smoothstep(vec2f(1.06), vec2f(0.94), abs(at));
  let light = samples[which].light;
  let white = mix(vec3f(1), light / max(light.r, max(light.g, light.b)), 0.7);
  return white * 0.90 * sides.x * sides.y * step(0.05, lean.y) * (0.18 + 0.82 * exp(-1.9 * dot(at, at)));
}

// A shell that has broken out of an edge: a ball that is missing there, with its radius as the last number. It is wide and
// flat, because the middle of the ball lies far outside.
const OUTSIDE = 0.88;

fn shell_at(nth: u32, speck: Speck) -> vec4f {
  let some = chances(speck.own * 31 + nth * 977 + 11);
  let angle = TURN * (f32(nth) + 0.8 * some.x) / 5;
  let out = vec3f(cos(angle), sin(angle), 0);
  let up = select(-1.0, 1.0, some.y < 0.7);
  var high = 0.0;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (flat.z * up > 0.9) { high = flat.w / speck.each; }
  }
  var gone = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let toward = dot(out, flat.xyz);
    if (toward > 0.2) { gone = min(gone, (flat.w / speck.each - up * high * flat.z) / toward); }
  }
  let radius = mix(1.5, 4.4, some.z * some.z);
  return vec4f(vec3f(out.xy * gone, up * high) + OUTSIDE * radius * normalize(vec3f(out.xy, up)), radius);
}

// How far along a line it is to a ball that it comes to from outside.
fn ball_ahead(at: vec3f, way: vec3f, ball: vec4f) -> f32 {
  let between = ball.xyz - at;
  let along = dot(between, way);
  let half = ball.w * ball.w - dot(between, between) + along * along;
  if (half <= 0 || along <= 0) { return 1e9; }
  let near = along - sqrt(half);
  return select(1e9, near, near > 1e-4);
}

// The way out through the hollow side of a shell. The crack ran on in jolts from the place that was hit, and has left a
// ripple at each.
fn shell_side(at: vec3f, ball: vec4f, pixel: f32) -> vec3f {
  let out = (ball.xyz - at) / ball.w;
  let hit = ball.xyz - OUTSIDE * ball.w * normalize(vec3f(normalize(ball.xy), sign(ball.z)));
  let run = at - hit;
  let far = length(run) / (0.5 * ball.w);
  let level = run / max(length(run), 1e-4);
  let wavy = hills(at / 1.1, pixel / 1.1);
  let ripple = sin(TURN * (5.0 * pow(far, 1.4) + 0.35 * wavy.w)) * smoothstep(0.25, 0.6, far) * smoothstep(0.6, 0.2, pixel / (0.07 * ball.w));
  return normalize(out + 0.16 * ripple * (level - out * dot(level, out)) + 0.05 * wavy.xyz);
}

// A side that is flat, as it really is there. The two faces of a pane are as even as still water. Where it has broken, a side
// has long soft waves, and fine ribs where the crack was checked. Near the face that it began at it is torn into blades.
fn side_there(at: vec3f, flat: vec3f, pixel: f32, small: bool) -> vec3f {
  // A splinter is hollow on one side and round on the other.
  if (small) { return normalize(flat + (3.4 * flat.y + 2.2 * flat.z) * (at - flat * dot(at, flat))); }
  if (abs(flat.z) > 0.8) { return normalize(flat + 0.0012 * hills(at / 5.1, pixel / 5.1).xyz * vec3f(1, 1, 0)); }
  let along = normalize(vec3f(-flat.y, flat.x, 0));
  let up = cross(flat, along);
  let run = dot(at, along);
  let own = 5 * flat.x + 3 * flat.y;
  // Read as if from afar, so that no more than the long waves are in it.
  let broad = hills(vec3f(run / 5.7, at.z / 4.3, own), max(pixel / 4.3, 0.16));
  // What is finer than the pixels can show is not even read.
  var ribs = 0.0;
  if (pixel < 0.2) { ribs = hills(vec3f((run + 0.09 * at.z * at.z) / 0.31, at.z / 5.5, own + 2), 1.5 * pixel / 0.31).x; }
  let begins = smoothstep(1.6, 2.95, at.z + 1.3 * broad.w);
  var torn = vec2f(0);
  if (pixel < 0.055 && begins > 0) { torn = hills(vec3f((run + 0.35 * at.z) / 0.11, at.z / 1.7, own + 4), 2 * pixel / 0.11).xy; }
  return normalize(flat + along * (0.075 * broad.x + 0.010 * ribs + 0.15 * begins * torn.x) + up * (0.075 * broad.y + 0.03 * begins * torn.y));
}

// What lies on the outer face: how much of a place it covers, its colour, how rough it makes it, and how it leans there. What
// is clear, like a drop, covers nothing. `through` is what it does to the light that comes through.
struct Dirt {
  covers: f32,
  wash: vec3f,
  rough: f32,
  lean: vec2f,
  through: f32,
}

// Lines side by side, each with as much in it as it likes, from none to one.
fn wiped(across: f32) -> f32 {
  let line = floor(across);
  let own = u32(i32(line) + 8192);
  return mix(chance(own), chance(own + 1), smoothstep(0.0, 1.0, across - line));
}

// Somebody has wiped the face, and has left a film of grease in long streaks. Tells how much of it there is at a place, where
// `much` is how much there is round about.
fn film_at(at: vec2f, much: f32, pixel: f32) -> f32 {
  let run = 0.90 * at.x + 0.436 * at.y;
  let across = 0.90 * at.y - 0.436 * at.x + 0.035 * run * run;
  let broad = wiped(across / 0.23 + 0.3 * sin(run / 1.7));
  let fine = mix(0.5, wiped(across / 0.047 + 0.4 * sin(run / 0.9) + 400), smoothstep(0.8, 0.3, pixel / 0.047));
  return much * smoothstep(0.15, 0.95, 0.6 * broad + 0.4 * fine);
}

// From close by the film is made of tiny drops, one to each cell of a frame or none. This is the one that a place lies deepest
// in. Where there is little grease they are few.
fn drop_at(at: vec2f, each: f32, much: f32) -> Lying {
  let base = floor(at / each - 0.5);
  var best = Lying(vec3f(1), 1, -1e9, 0);
  for (var nth = 0; nth < 4; nth += 1) {
    let cell = base + vec2f(vec2i(nth & 1, nth >> 1));
    let own = corner_seed(vec3i(vec2i(cell), i32(4000 * each)));
    let some = chances(own);
    let middle = cell + 0.5 + 0.62 * (some.xy - 0.5);
    if (some.z > 1.5 * film_at(middle * each, much, 0)) { continue; }
    let size = fract(some.x * 13.7 + some.y * 7.9);
    let radius = mix(0.07, 0.46, size * size);
    let out = at / each - middle;
    let inside = 1 - length(out) / radius;
    if (inside > best.inside) { best = Lying(vec3f(out, 0), radius, inside, own); }
  }
  return best;
}

fn dirt_on(at: vec2f, rough: f32, pixel: f32, lamp: vec3f) -> Dirt {
  var dirt = Dirt(0, vec3f(0.36, 0.40, 0.43), rough, vec2f(0), 1);
  let clouds = hills(vec3f(at / 3.9 + vec2f(0.55, 0.30), 1.3), pixel / 3.9).w;
  let much = smoothstep(-0.15, 0.60, clouds + 0.45 * smoothstep(3.2, 0.4, length(at - vec2f(0.5, 0.2))));
  let film = film_at(at, much, pixel);
  let near = 1 - smoothstep(0.0022, 0.0060, pixel);
  dirt.covers = 0.07 * film * (1 - 0.8 * near);
  dirt.rough = mix(rough, 0.34, saturate(0.75 * film) * (1 - near));
  if (near > 0 && much > 0.02) {
    for (var nth = 0; nth < 2; nth += 1) {
      let each = select(0.047, 0.019, nth == 1);
      let drop = drop_at(at, each, much);
      let shows = near * smoothstep(1.0, 3.0, each * drop.radius / pixel);
      let here = smoothstep(0.0, clamp(1.4 * pixel / (each * drop.radius), 0.10, 1.0), drop.inside) * shows;
      if (here <= 0) { continue; }
      // Each is a lens. It shows what is behind it upside down, with a dark rim.
      let aside = drop.out.xy / drop.radius;
      let rim = dot(aside, aside);
      dirt.lean = mix(dirt.lean, 0.75 * aside, here);
      dirt.through = mix(dirt.through, (1 - 0.75 * rim * rim) * (1 - 0.65 * dot(aside, normalize(lamp.xy))), here);
      dirt.rough = mix(dirt.rough, 0.13, here);
    }
  }
  // Hairs of light: fine scratches.
  let bent = at + 0.10 * vec2f(sin(at.y), cos(at.x));
  let scars = scratched(bent, 3.7, 0.0085, 0.65, pixel) + scratched(bent.yx + 5.1, 1.3, 0.0050, 0.50, pixel);
  dirt.covers = max(dirt.covers, 0.30 * saturate(scars.x));
  dirt.lean += 0.35 * scars.yz;
  // Dust.
  for (var nth = 0; nth < 3; nth += 1) {
    let each = select(select(0.90, 0.27, nth == 1), 0.071, nth == 2);
    let dust = dusted_at(at / each + 7.7 * f32(nth), select(0.45, 0.30, nth == 0), 0.012, select(0.11, 0.045, nth == 0));
    let radius = each * dust.radius;
    let shows = smoothstep(0.25, 1.2, radius / pixel);
    if (shows <= 0) { continue; }
    let some = chances(dust.own + 9);
    let ragged = 0.35 * hills(vec3f(at / (1.3 * radius), some.x * 9), pixel / radius).w;
    let here = smoothstep(0.0, clamp(pixel / radius, 0.12, 1.0), dust.inside + ragged) * shows;
    dirt.wash = mix(dirt.wash, mix(vec3f(0.55, 0.51, 0.45), vec3f(0.06, 0.055, 0.05), step(0.72, some.y)) * (0.6 + 0.6 * some.z), here);
    dirt.covers = max(dirt.covers, 0.92 * here);
    dirt.rough = mix(dirt.rough, 0.9, here);
    dirt.lean = mix(dirt.lean, 0.8 * dust.out.xy / dust.radius, here);
  }
  return dirt;
}

// A small bubble that was caught in the glass, with its radius as the last number. The first lies close under the middle of the
// outer face, and the others anywhere.
fn bubble_at(nth: u32, speck: Speck, high: f32) -> vec4f {
  if (nth == 0) { return vec4f(0.21, -0.13, high - 0.46, 0.066); }
  let some = 2 * chances(speck.own * 13 + nth * 401 + 11) - 1;
  let wide = speck.radius / speck.each;
  return vec4f(vec2f(0.52, 0.36) * some.xy * wide, 0.6 * some.z * high, 0.05 + 0.055 * abs(some.x));
}

// Light that comes through something clear. It is told in `glow`, which has room for all of it, and the wash holds no more than
// its colour. What the lamp makes of so faint a wash is taken away beforehand.
fn clear_light(light: vec3f, rough: f32, facing: vec3f) -> Looked {
  let least = max(light, vec3f(0.0005));
  let wash = 0.04 * least / max(least.r, max(least.g, least.b));
  let faces = picture_way(turned(turn_of_piece, facing));
  let lit = thrown(wash, 1, faces, vec3f(0, 0, 1), 1, 1) - thrown(vec3f(0), 1, faces, vec3f(0, 0, 1), 1, 1);
  let left = max(least - lit, 0.15 * least);
  return Looked(wash, rough, facing, max(left.r, max(left.g, left.b)) / 0.12, 0);
}

fn glass(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let each = speck.each;
  let eye = speck.eye;
  let pixel = speck.pixel / each;
  let taken = -log(clamp(stuff.wash, vec3f(0.01), vec3f(0.999))) / FAR_THROUGH;
  // What is small is a splinter, and is whole.
  let small = speck.radius < 2.5 * each;
  var at = (speck.place - speck.middle) / each;

  // The side that the eye looks in through, without the round edge that the light has made of it.
  var front = speck.facing;
  var near_edge = 1e9;
  var high = 0.0;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (dot(speck.facing, flat.xyz) > 0.6 && abs(flat.w / each - dot(at, flat.xyz)) < 0.002) { front = flat.xyz; }
    if (flat.z > 0.9) { high = flat.w / each; }
  }
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let same = dot(front, flat.xyz);
    if (same < 0.9999) { near_edge = min(near_edge, (flat.w / each - dot(at, flat.xyz)) / sqrt(1 - same * same)); }
  }

  var shell_0 = vec4f(0, 0, 0, -1);
  var shell_1 = shell_0;
  var shell_2 = shell_0;
  var shell_3 = shell_0;
  var shell_4 = shell_0;
  if (!small) {
    shell_0 = shell_at(0, speck);
    shell_1 = shell_at(1, speck);
    shell_2 = shell_at(2, speck);
    shell_3 = shell_at(3, speck);
    shell_4 = shell_at(4, speck);
  }
  let bubble_0 = bubble_at(0, speck, high);
  let bubble_1 = bubble_at(1, speck, high);
  let bubble_2 = bubble_at(2, speck, high);

  // Where a shell has broken out, the eye goes on until it comes to the hollow side that is left.
  var uneven = normalize(mix(side_there(at, front, pixel, small), speck.facing, smoothstep(0.09, 0.0, near_edge)));
  var is_face = front.z > 0.9 && !small;
  var is_shell = false;
  for (var nth = 0; nth < 5; nth += 1) {
    var ball = shell_0;
    if (nth == 1) { ball = shell_1; }
    if (nth == 2) { ball = shell_2; }
    if (nth == 3) { ball = shell_3; }
    if (nth == 4) { ball = shell_4; }
    let between = at - ball.xyz;
    let inside = ball.w * ball.w - dot(between, between);
    if (inside <= 0 || ball.w <= 0) { continue; }
    let along = dot(between, -eye);
    at -= eye * (sqrt(along * along + inside) - along);
    uneven = shell_side(at, ball, pixel);
    is_shell = true;
  }
  var is_gone = false;
  if (is_shell) {
    is_face = false;
    for (var side = 0u; side < speck.sides.y; side += 1) {
      let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
      if (flat.w / each - dot(at, flat.xyz) < -0.001) { is_gone = true; }
    }
  }
  if (is_gone) {
    // There is nothing left of it here, so nothing may shine either. It turns away from the lamp, to where the studio is dark.
    let past = round_about(-eye, speck.sight, 0.5);
    let away = normalize(eye - 1.2 * (speck.lamp - eye * dot(speck.lamp, eye)));
    return clear_light(past - thrown(vec3f(0), 1, picture_way(turned(turn_of_piece, away)), vec3f(0, 0, 1), 1, 1), 1, away);
  }

  let place_on_face = at.xy;

  // What is thrown back at once, and what goes in.
  let straight = saturate(dot(uneven, eye));
  let mirrored = 0.04 + 0.96 * pow(1 - straight, 5.0);
  let up_there = picture_way(turned(turn_of_piece, reflect(-eye, uneven)));
  var light = mirrored * screen_over(up_there);
  var way = refract(-eye, uneven, 1 / BENDS.g);
  var left = 1 - mirrored;
  var far = 0.0;
  for (var nth = 0; nth < MOST_SIDES; nth += 1) {
    var gone = 1e9;
    var out = vec3f(0);
    for (var side = 0u; side < speck.sides.y; side += 1) {
      let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
      let toward = dot(way, flat.xyz);
      let there = (flat.w / each - dot(at, flat.xyz)) / max(toward, 1e-5);
      if (toward > 1e-5 && there < gone) {
        gone = there;
        out = flat.xyz;
      }
    }
    var ball = vec4f(0);
    if (!small) {
      let to_0 = ball_ahead(at, way, shell_0);
      let to_1 = ball_ahead(at, way, shell_1);
      let to_2 = ball_ahead(at, way, shell_2);
      let to_3 = ball_ahead(at, way, shell_3);
      let to_4 = ball_ahead(at, way, shell_4);
      if (to_0 < gone) { gone = to_0; ball = shell_0; }
      if (to_1 < gone) { gone = to_1; ball = shell_1; }
      if (to_2 < gone) { gone = to_2; ball = shell_2; }
      if (to_3 < gone) { gone = to_3; ball = shell_3; }
      if (to_4 < gone) { gone = to_4; ball = shell_4; }
    }
    var bubble = vec4f(0);
    if (!small && nth < 3) {
      let to_0 = ball_ahead(at, way, bubble_0);
      let to_1 = ball_ahead(at, way, bubble_1);
      let to_2 = ball_ahead(at, way, bubble_2);
      if (to_0 < gone) { gone = to_0; bubble = bubble_0; }
      if (to_1 < gone) { gone = to_1; bubble = bubble_1; }
      if (to_2 < gone) { gone = to_2; bubble = bubble_2; }
    }
    gone = max(gone, 0.0);
    at += gone * way;
    far += gone;
    if (bubble.w > 0) {
      // It goes on through the bubble, or slides off its side.
      let inward = (bubble.xyz - at) / bubble.w;
      let within = refract(way, -inward, BENDS.g);
      if (dot(within, within) < 0.5) {
        way = reflect(way, inward);
        at -= 1e-4 * inward;
        continue;
      }
      at += 2 * bubble.w * dot(inward, within) * within;
      let outward = (at - bubble.xyz) / bubble.w;
      way = refract(within, -outward, 1 / BENDS.g);
      at += 1e-4 * outward;
      continue;
    }
    var side_out = vec3f(0);
    // At each side the light from one pixel is spread a little wider, so there is less to be told apart.
    let spread_there = pixel * (1.6 + 3 * f32(nth));
    if (ball.w > 0) { side_out = shell_side(at, ball, spread_there); } else { side_out = side_there(at, out, spread_there, small); }
    if (dot(side_out, way) < 0.01) { side_out = normalize(side_out + way * (0.02 - dot(side_out, way))); }
    let leaves = refract(way, -side_out, BENDS.g);
    if (dot(leaves, leaves) > 0.5) {
      let back = 0.04 + 0.96 * pow(1 - saturate(dot(leaves, side_out)), 5.0);
      let red = refract(way, -side_out, BENDS.r);
      let blue = refract(way, -side_out, BENDS.b);
      let ahead = round_about(leaves, speck.sight, 0.12);
      let round = vec3f(round_about(red, speck.sight, 0.12).r, ahead.g, select(ahead.b, round_about(blue, speck.sight, 0.12).b, dot(blue, blue) > 0.5));
      light += left * (1 - back) * exp(-far * taken) * round;
      left *= back;
      if (left < 0.05) { break; }
    }
    way = reflect(way, side_out);
    at -= 1e-4 * out;
  }
  // What is still in it has lost its way.
  light += left * exp(-far * taken) * mix(samples[which].dark, samples[which].light, 0.35);
  light /= 1 + 0.14 * max(light.r, max(light.g, light.b));

  // What has broken is not as smooth as the two faces of a pane.
  let rough = max(stuff.rough, select(select(select(0.12, 0.0, is_face), 0.18, is_shell), 0.32, small));
  if (!is_face) { return clear_light(light, rough, uneven); }

  // While it still lies in the wall, a dark room is behind it, and what shows is the sky that it mirrors.
  let sky = samples[which].light * (0.34 + 0.05 * dot(place_on_face, vec2f(-0.3, 0.6)) * each / speck.radius);
  let dirt = dirt_on(place_on_face, rough, pixel, speck.lamp);
  let covers = dirt.covers * (1 - 0.6 * picture.kept);
  var look = clear_light(mix(light * dirt.through, sky, picture.kept) * (1 - covers), dirt.rough, normalize(uneven + vec3f(dirt.lean, 0)));
  // The dirt on it is lit by the lamp like anything else. So the light that comes through is shared out anew.
  let through = look.glow * 0.12;
  look.wash = mix(look.wash, dirt.wash, covers);
  look.glow = through / (3 * max(look.wash.r, max(look.wash.g, look.wash.b)));
  return look;
}
