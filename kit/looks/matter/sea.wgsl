// The sea, and what is clear and lives in it.
//
// Each of these is laid over what lies behind it, so a recipe names them for what is clear.

// A film that adds so much light to what lies behind it, and covers so much of that. The stage asks how straight the eye
// looks through a skin, and closes it where that is little. So the film is leant just as far as it has to cover. Where
// nothing solid stands behind it, it covers a little more.
fn film_of(light: vec3f, covers: f32, speck: Speck) -> Looked {
  let through = log(speck.stuff.clear);
  let straight = clamp(through / log(1 - clamp(covers, 0.001, 0.97)), 0.16, 1.0);
  let aside = speck.lamp - speck.eye * dot(speck.lamp, speck.eye) + vec3f(1e-5, 0, 0);
  let facing = normalize(straight * speck.eye + sqrt(1 - straight * straight) * normalize(aside));
  let most = max(light.r, max(light.g, max(light.b, 1e-4)));
  return Looked(0.04 * light / most, 1, facing, most / (0.12 * (1 - exp(through / straight))), 0);
}

// What lies behind everything, at the pixel that a speck is seen in.
fn far_behind(speck: Speck) -> vec3f {
  return behind(-picture_way(turned(turn_of_piece, speck.sight)).xy / max(picture.perspective, 0.01));
}

// How bright each colour is that a thin layer throws back. `thick` is in thousandths of a millimetre.
fn sheen(thick: f32, straight: f32) -> vec3f {
  let long = 2.9 * thick * sqrt(1 - 0.47 * (1 - straight * straight));
  return 0.5 - 0.5 * cos(TURN * long / vec3f(0.625, 0.535, 0.452));
}

// How high small waves stand at a place, and how steep they are there along both ways. Each lasts a whole number of times in
// a beat, so the sea ends each beat as it began.
fn swell_at(at: vec2f, most: u32) -> vec3f {
  var sum = vec3f(0);
  var place = at;
  var long = 13.0;
  var high = 0.62;
  for (var nth = 0u; nth < most; nth += 1) {
    let angle = 0.7 + 2.4 * f32(nth);
    let way = vec2f(cos(angle), sin(angle));
    let phase = TURN * (dot(way, place) / long - f32(1 + nth / 2) * picture.beat) + 1.7 * f32(nth);
    // Its crests are sharp, and its troughs are wide.
    let crest = high * exp(sin(phase) - 1);
    let steep = crest * cos(phase) * TURN / long;
    sum += vec3f(crest - 0.45 * high, steep * way);
    place -= 0.05 * long * steep * way;
    long *= 0.63;
    high *= 0.60;
  }
  return sum;
}

// How much light of the sky comes down through the waves to a place in the water. They gather it into sheets that slant down
// and sway.
fn beams_at(at: vec3f, deep: f32, pixel: f32) -> f32 {
  let sways = vec2f(sin(TURN * picture.beat), cos(TURN * picture.beat));
  let above = at.xy + vec2f(-0.42, 0.20) * deep;
  let broad = hills(vec3f(above / 6.4 + 0.07 * sways, 0.12 * sways.x + 3.1), pixel / 6.4);
  let fine = hills(vec3f(above / 2.6 - 0.08 * sways.yx, 0.14 * sways.y + 7.7), pixel / 2.6);
  let sheet = pow(saturate(1 - 1.7 * abs(broad.w + 0.30 * fine.w)), 5.0);
  return sheet * (0.5 + 0.9 * saturate(0.5 + 1.4 * fine.w)) + 0.30 * pow(saturate(1 - 1.8 * abs(fine.w)), 7.0);
}

// Water of the sea, in the shape of a block that was sawn out of it. Its upper side is the sea itself, with small waves. Below
// it one looks into the water: it takes the light, red first, and is lit by beams. The recipe says how long a hundredth of a
// metre is, in the field `wide`, and tells the colour of the water in its wash.
fn briny(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = (speck.place - speck.middle) / speck.each;
  let way = -speck.eye;
  // What little there is of it looks green, and what is deep looks blue.
  let near_top = stuff.wash * vec3f(1.1, 1.02, 0.86);
  let far_down = stuff.wash * vec3f(0.06, 0.20, 0.60);
  var half_size = vec3f(0);
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    half_size = max(half_size, step(vec3f(0.9), flat.xyz) * flat.w / speck.each);
  }
  let level = half_size.z - 0.75;
  let deepest = 2 * half_size.z;

  if (speck.goes_on) {
    // The bed lies on under the block until the cut is done, when nothing is left of it. Then it shows what is behind it.
    if (picture.rest <= 0) { return clear_light(far_behind(speck), 1, speck.eye); }
    // Further out the waves run less evenly, or one would see that they are the same few again and again.
    let far = smoothstep(10.0, 30.0, length(at.xy));
    let bent = at.xy + far * (9.0 * hills(vec3f(at.xy / 43.0, 9.3), pixel / 43.0).xy + 26.0 * hills(vec3f(at.xy / 160.0, 2.3), pixel / 160.0).xy);
    let rough = hills(vec3f(at.xy / 9.0, 5.3), pixel / 9.0);
    var sea = swell_at(bent, 6);
    sea = mix(sea, vec3f(0.5 * rough.w, 0.10 * rough.xy), 0.55 * far);
    // It lies calm once the block shows, so that nothing of it is seen through the water.
    let calm = shows_in_the_sea();
    let foam = 0.45 * foam_on(at.xy, sea.x, pixel) * (1 - calm);
    let facing = normalize(vec3f(-sea.yz * (1 - calm), 1));
    let wash = mix(stuff.wash * mix(0.80 + 0.45 * smoothstep(-0.4, 0.6, sea.x), 1.0, calm), vec3f(0.50, 0.80, 0.86), foam);
    return Looked(wash, mix(0.16, 0.7, foam), facing, 0.05, 0);
  }

  let toward = select(way, vec3f(1e-5), abs(way) < vec3f(1e-5));
  let ends = (sign(toward) * half_size - at) / toward;
  var out = min(ends.x, min(ends.y, ends.z));
  var gone = 0.0;
  var is_above = level + swell_at(at.xy, 6).x < at.z;
  let from_above = is_above;
  if (is_above) {
    // The eye comes in over the waves, and goes on until it meets them.
    let far = min(out, select(out, (at.z - level + 0.7) / max(-way.z, 1e-3), way.z < 0));
    var last = at.z - level - swell_at(at.xy, 6).x;
    for (var nth = 1; nth <= 9; nth += 1) {
      let there = at + way * far * f32(nth) / 9;
      let over = there.z - level - swell_at(there.xy, 6).x;
      if (over <= 0) {
        gone = far * (f32(nth) - 1 + last / max(last - over, 1e-4)) / 9;
        is_above = false;
        break;
      }
      last = over;
    }
    // There is only air between the waves and the upper side of the block.
    if (is_above) { return Looked(vec3f(0), 1, speck.eye, -1, 0); }
  }
  let hit = at + way * gone;
  // A line of sight that leads up ends at the waves.
  if (way.z > 0) { out = min(out, max(gone, (level - at.z) / way.z)); }

  let long = max(out - gone, 0.0);
  let steps = 8;
  var light = vec3f(0);
  var left = 1.0;
  for (var nth = 0; nth < steps; nth += 1) {
    let there = hit + way * long * (f32(nth) + 0.5) / f32(steps);
    let deep = max(level - there.z, 0.0);
    let share = saturate(deep / deepest);
    let own = mix(near_top, far_down, pow(share, 0.62));
    let takes = 1 - exp(-0.075 * long / f32(steps));
    light += left * takes * own * (0.50 + 2.7 * beams_at(there, deep, pixel) * (1 - share) * (1 - share));
    left *= 1 - takes;
  }
  // The far sides, seen through the water: the net of light on them, and their edges.
  let ended = hit + way * long;
  let deep_there = max(level - ended.z, 0.0);
  let net = beams_at(ended * 1.0, deep_there, pixel);
  light += left * mix(near_top, far_down, pow(saturate(deep_there / deepest), 0.7)) * (0.26 + 1.2 * net * net * exp(-deep_there / 9.0));
  let wide = 0.055 + 1.0 * pixel;
  let far_edge = edge_near(ended, half_size, wide) * step(ended.z, level);
  light += left * near_top * 0.9 * far_edge;
  // What is sharp has to cover. Else it is as far out of focus as what lies behind it.
  var covers = 0.5 * far_edge;

  if (from_above) {
    let sea = swell_at(hit.xy, 7);
    let sways = 0.12 * vec2f(sin(TURN * picture.beat), cos(TURN * picture.beat));
    let ripples = 0.09 * hills(vec3f(hit.xy / 1.9 + sways, 0.5), pixel / 1.9).xy + 0.05 * hills(vec3f(hit.xy / 0.7 - sways, 2.5), pixel / 0.7).xy;
    let facing = normalize(vec3f(-1.25 * sea.yz - ripples, 1));
    let straight = saturate(dot(facing, speck.eye));
    let throws = 0.05 + 0.90 * pow(1 - straight, 3.0);
    let sky = light_round(reflect(way, facing), 0.12);
    let foam = foam_on(hit.xy, sea.x, pixel);
    // A crest is thin, and the light comes through it.
    light = 0.72 * light + near_top * 0.42 * smoothstep(0.02, 0.55, sea.x);
    light = mix(light, min(sky, vec3f(2.2)), throws);
    light += vec3f(0.62, 0.70, 0.66) * pow(saturate(dot(reflect(way, facing), speck.lamp)), 150.0);
    light = mix(light, vec3f(0.72, 0.84, 0.86) * (0.45 + 0.6 * saturate(dot(facing, speck.lamp))), foam);
    covers = max(max(covers, 0.6 * throws), foam);
    // While it still lies in the sea it looks as that does.
    light = mix(light, stuff.wash, 0.7 * picture.kept);
    // Where the waves have been sawn, their edge catches the light.
    let rim = 1 - smoothstep(0.0, wide, min(half_size.x - abs(hit.x), half_size.y - abs(hit.y)));
    light += vec3f(0.42, 0.60, 0.62) * rim * smoothstep(0.9, 0.5, foam);
    covers = max(covers, rim);
  } else {
    // The sawn sides are as smooth as glass, with a line of light along each edge and along the waves.
    let facing = speck.facing;
    let straight = saturate(dot(facing, speck.eye));
    let throws = 0.02 + 0.55 * pow(1 - straight, 5.0);
    light = mix(light, min(light_round(reflect(way, facing), 0.1), vec3f(1.6)), throws);
    let along = level + swell_at(hit.xy, 6).x - hit.z;
    let brim = 1 - smoothstep(0.04, 0.10 + pixel, along);
    let edge = edge_near(hit, half_size, wide);
    light += vec3f(0.62, 0.86, 0.84) * brim + near_top * 0.8 * exp(-along / 0.35) + vec3f(0.42, 0.62, 0.66) * edge;
    covers = max(covers, max(brim, edge));
  }
  let comes = shows_in_the_sea();
  return film_of(light * comes, covers * comes, speck);
}

// How far a block of water has come out of the sea that it lies in. It does so while the picture goes from 11 to 6 of its
// reaches.
fn shows_in_the_sea() -> f32 {
  return smoothstep(0.09, 0.17, samples[which].reach);
}

// Whether a place on the outside of a block lies close to one of its edges, from 0 to 1.
fn edge_near(at: vec3f, half_size: vec3f, wide: f32) -> f32 {
  let away = half_size - abs(at);
  let least = min(away.x, min(away.y, away.z));
  let most = max(away.x, max(away.y, away.z));
  let second = away.x + away.y + away.z - least - most;
  return 1 - smoothstep(0.35 * wide, wide, second);
}

// Foam lies in torn patches, most of it behind the crests. From close by it is made of bubbles.
fn foam_on(at: vec2f, high: f32, pixel: f32) -> f32 {
  let sways = 0.25 * vec2f(sin(TURN * picture.beat), cos(TURN * picture.beat));
  let much = hills(vec3f((at + sways) / 11.0 + vec2f(0.35, 0.1), 1.3), pixel / 11.0).w;
  let torn = hills(vec3f((at + sways) / 1.7, 4.3), pixel / 1.7);
  let bent = at + 0.45 * torn.xy + sways;
  let net = mud(TURNED * vec3f(bent / 1.5, 0.4), pixel / 1.5).x;
  let bubbles = mud(TURNED * vec3f(bent / 0.34, 5.4), pixel / 0.34).x;
  let near = smoothstep(0.22, 0.06, pixel);
  let holds = smoothstep(0.05, 0.36, much + 0.12 * high + 0.22 * torn.w);
  let strands = 1 - smoothstep(0.010, 0.030 + 0.075 * holds, net);
  return saturate(strands * holds * mix(0.8, 0.5 + 0.8 * smoothstep(0.14, 0.02, bubbles), near));
}

// Where the chambers stand on a round lid of glass. They lie in rows that run out from its middle, sector by sector, and
// where two sectors meet, the rows fit in as well as they can. Tells how far away the nearest wall is and which way it lies,
// and how far the middle of the chamber. All of it is counted from the middle of one chamber to that of the next.
fn chamber_at(at: vec2f) -> vec4f {
  let wide = TURN / 9;
  let own = round(atan2(at.y, at.x) / wide);
  let beside = abs(atan2(at.y, at.x) - own * wide) * length(at) > 0.5 * wide * length(at) - 1.3;
  var nearest = vec2f(0);
  var least = 1e9;
  var wall = 1e9;
  var toward = vec2f(0);
  for (var again = 0; again < 2; again += 1) {
    for (var side = -1; side <= 1; side += 1) {
      if (side != 0 && !beside) { continue; }
      let turn = (own + f32(side)) * wide;
      let ahead = vec2f(cos(turn), sin(turn));
      let here = vec2f(dot(at, ahead), dot(at, vec2f(-ahead.y, ahead.x)));
      for (var up = -1; up <= 1; up += 1) {
        let row = round(here.y / 0.8660254) + f32(up);
        let shift = 0.5 * abs(row % 2);
        let column = floor(here.x - shift);
        for (var step = -1; step <= 2; step += 1) {
          let there = vec2f(column + shift + f32(step), row * 0.8660254);
          let sides = vec2f(there.x * sin(wide / 2) - there.y * cos(wide / 2), there.x * sin(wide / 2) + there.y * cos(wide / 2));
          if (there.x < 0.5 || sides.x < 0.10 || sides.y < 0.45) { continue; }
          let place = there.x * ahead + there.y * vec2f(-ahead.y, ahead.x);
          let between = at - place;
          if (again == 0) {
            if (dot(between, between) < least) {
              least = dot(between, between);
              nearest = place;
            }
          } else {
            let across = nearest - place;
            let apart = length(across);
            if (apart < 0.01) { continue; }
            let off = dot(at - (nearest + place) / 2, across / apart);
            if (off < wall) {
              wall = off;
              toward = -across / apart;
            }
          }
        }
      }
    }
  }
  return vec4f(wall, toward, sqrt(least));
}

// The light on a wall of glass with chambers in it, and how much of what lies behind that hides. `chamber` is as above. The
// walls between the chambers catch the light. Each chamber is closed by a sieve, which shows from close by.
fn chambers_lit(at: vec2f, below: vec2f, tint: vec3f, straight: f32, pixel: f32) -> vec4f {
  let shows = smoothstep(0.42, 0.16, pixel);
  let upper = chamber_at(at);
  let lower = chamber_at(below);
  let soft = 0.05 + 0.7 * pixel;
  let line = mix(0.34, 1 - smoothstep(0.045, 0.045 + soft, upper.x), shows);
  let deep = mix(0.30, 1 - smoothstep(0.03, 0.03 + 1.6 * soft, lower.x), shows);
  // The sieve: small holes in rings round the middle of each chamber.
  let fine = at / 0.21;
  let row = round(fine.y / 0.8660254);
  let hole = length(vec2f(fract(fine.x + 0.5 * abs(row % 2)) - 0.5, fine.y - row * 0.8660254));
  let sieve = smoothstep(0.060, 0.022, pixel) * (1 - smoothstep(0.20, 0.32, hole)) * smoothstep(0.10, 0.20, upper.x);
  let bright = 0.02 + 0.70 * line + 0.18 * deep * (1 - line) - 0.02 * sieve;
  return vec4f(tint * bright, 0.03 + 0.42 * line + 0.12 * deep);
}

// A round box of glass with two lids, as some diatoms have. Chambers cover it in rows that run out from the middle of each
// lid. A quarter of it is cut out, down to the lower lid, so one looks in. Its thin layers shimmer in the colours of oil on
// water. It is a solid with many sides that stands along z, and the recipe says in `wide` how wide a chamber is.
fn lidded(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = (speck.place - speck.middle) / speck.each;
  let way = -speck.eye;
  var high = 0.0;
  var radius = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (flat.z > 0.9) { high = flat.w / speck.each; }
    if (abs(flat.z) < 0.1) { radius = min(radius, flat.w / speck.each); }
  }
  let thick = 1.5;
  let glass = stuff.wash;

  var light = vec3f(0);
  var covers = 0.0;
  // First what lies furthest away: where the line of sight goes out again. Then the sides of the cut, and last the near side.
  let level = max(dot(way.xy, way.xy), 1e-6);
  let along = dot(at.xy, way.xy);
  let to_side = (-along + sqrt(max(along * along - level * (dot(at.xy, at.xy) - radius * radius), 0.0))) / level;
  let to_lid = (sign(way.z) * high - at.z) / select(way.z, 1e-5, abs(way.z) < 1e-5);
  let out = min(to_side, to_lid);
  for (var nth = 0; nth < 2; nth += 1) {
    let is_near = nth == 1;
    let there = at + way * select(out, 0.0, is_near);
    let around = atan2(there.y, there.x);
    let is_cut = abs(around + TURN / 4) < TURN / 8 && there.z > -high + 0.6;
    if (is_near) {
      // The two sides of the cut, where the glass is seen from its end.
      for (var side = -1; side <= 1; side += 2) {
        let turn = -TURN / 4 + f32(side) * TURN / 8;
        let ahead = vec2f(cos(turn), sin(turn));
        let across = vec2f(-ahead.y, ahead.x);
        let far = -dot(at.xy, across) / dot(way.xy, across);
        let place = at + way * far;
        let run = dot(place.xy, ahead);
        if (far < -0.01 || run < 0 || run > radius || abs(place.z) > high) { continue; }
        let inside = min(high - place.z, radius - run);
        let shown = 1 - smoothstep(thick - pixel, thick + pixel, inside);
        if (shown <= 0) { continue; }
        let stands = select(place.z, run, high - place.z < radius - run);
        let wall = abs(fract(stands) - 0.5);
        let cell = mix(0.6, smoothstep(0.30, 0.42, wall) + smoothstep(0.42, 0.18, inside) + smoothstep(thick - 0.32, thick - 0.12, inside), smoothstep(0.35, 0.12, pixel));
        light = mix(light, glass * (0.55 + 0.75 * saturate(cell)), shown);
        covers = mix(covers, 0.9, shown);
      }
    }
    if (is_cut) { continue; }
    let is_lid = abs(there.z) > high - 0.02;
    var facing = vec3f(there.xy / max(length(there.xy), 1e-4), 0);
    if (is_lid) { facing = vec3f(0, 0, sign(there.z)); }
    let straight = saturate(abs(dot(facing, speck.eye)));
    let steep = way / max(abs(dot(facing, way)), 0.25);
    var tint = sheen(0.42 + 0.10 * sin(length(there.xy) * 0.13 + 2.0) + 0.05 * waves(there / 11.0).x, straight);
    tint = glass * mix(vec3f(0.26, 0.60, 0.66), 1.40 * tint * vec3f(0.42, 0.84, 1.18), 0.62);
    var own = vec4f(0);
    if (is_lid) {
      own = chambers_lit(there.xy, there.xy + 0.9 * steep.xy, tint, straight, pixel / max(straight, 0.3));
      // Toward its rim the lid bends down, and the eye looks along it.
      let rim = smoothstep(radius - 3.5, radius - 0.3, length(there.xy));
      own = mix(own, vec4f(tint * 1.2, 0.6), 0.8 * rim);
    } else {
      // Round its side the lids have chambers too. Smooth bands hold them together.
      let run = around * radius;
      let band = 1 - smoothstep(0.36 * high, 0.36 * high + 0.3, abs(there.z));
      let row = round(there.z / 0.8660254);
      let cell = vec2f(fract(run + 0.5 * abs(row % 2)) - 0.5, there.z - row * 0.8660254);
      let walls = mix(0.4, smoothstep(0.30, 0.46, length(cell)), smoothstep(0.40, 0.15, pixel));
      let seams = 1 - smoothstep(0.06, 0.16 + pixel, min(abs(abs(there.z) - 0.36 * high), abs(there.z - 0.08 * high)));
      let bright = mix(0.20 + 0.7 * walls, 0.20 + 0.10 * sin(TURN * run * 1.5) * smoothstep(0.3, 0.1, pixel), band) + 1.1 * seams + 1.3 * pow(1 - straight, 3.0);
      own = vec4f(tint * bright, saturate(mix(0.12 + 0.3 * walls, 0.12, band) + 0.5 * seams + 0.6 * pow(1 - straight, 3.0)));
    }
    if (!is_near) { own *= 0.24; }
    // What it mirrors of the sky.
    if (is_near) {
      let sky = light_round(reflect(way, facing), 0.18);
      own += vec4f(min(sky, vec3f(1.5)) * tint * (0.10 + 0.55 * pow(1 - straight, 3.0)), 0);
    }
    light = light * (1 - own.a) + own.rgb;
    covers = 1 - (1 - covers) * (1 - own.a);
  }
  return film_of(light, covers, speck);
}

// A ball of lace, spun of glass, such as a radiolarian builds. Its far side shows through its holes. Its middle is the middle of
// its piece, and the recipe says in `wide` how wide a hole is.
fn laced(speck: Speck, plainly: Looked) -> Looked {
  let pixel = speck.pixel / speck.each;
  let radius = length(speck.place);
  let on = speck.place / radius;
  let beyond = on - 2 * dot(on, speck.eye) * speck.eye;
  let straight = abs(dot(on, speck.eye));
  let soft = 0.05 + 0.6 * pixel / max(straight, 0.3);
  let near = 1 - smoothstep(0.045, 0.045 + soft, mud(TURNED * on * radius / speck.each, pixel).x);
  let far = 1 - smoothstep(0.045, 0.045 + 1.5 * soft, mud(TURNED * beyond * radius / speck.each, pixel).x);
  let shows = smoothstep(0.55, 0.2, pixel);
  let line = mix(0.4, near, shows);
  let behind_it = mix(0.4, far, shows);
  let lit = 0.35 + 0.75 * saturate(0.3 + dot(on, speck.lamp));
  let rim = pow(1 - straight, 4.0);
  let light = speck.stuff.wash * (line * lit * 0.95 + 0.24 * behind_it * (1 - line) + 0.30 * rim);
  return film_of(light, 0.75 * line + 0.25 * behind_it * (1 - line) + 0.3 * rim, speck);
}

// The clear shell of a small animal. Colour lies in it in small spots, and gathers toward its rim. The recipe says in `wide` how
// far the spots lie apart, times five.
fn shelled(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let straight = saturate(dot(speck.facing, speck.eye));
  let rim = pow(1 - straight, 3.0);
  let spot = nearest_ball(at / 0.21);
  let spots = smoothstep(0.26, 0.12, spot.w + 0.06 * waves(at / 0.05).x) * smoothstep(0.10, 0.04, pixel);
  let lit = 0.45 + 0.75 * saturate(0.25 + dot(speck.facing, speck.lamp));
  let sky = light_round(reflect(-speck.eye, speck.facing), 0.14);
  let pale = mix(stuff.wash, vec3f(0.86, 0.95, 0.96), 0.55);
  var light = pale * (0.05 + 0.85 * rim) * lit + 0.08 * min(sky, vec3f(3.0));
  light += stuff.wash * (0.06 + 0.45 * spots * lit + 0.30 * rim);
  return film_of(light, 0.05 + 0.45 * rim + 0.45 * spots, speck);
}
