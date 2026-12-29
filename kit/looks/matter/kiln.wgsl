// What a fire makes of clay: the baked ground of a brick, the sand that lies in it, the glass that ran in between, and the
// red crystals that grew in that glass.
//
// Everything that is clear here is worked out in the same way. The line of sight goes in, is bent, and runs on until it
// comes out again. What it meets out there gets the colour of so long a way.

// The side of a solid that a place lies on, without the round edge that the light has made of it.
fn side_under(speck: Speck) -> vec3f {
  let start = speck.place - speck.middle;
  var out = speck.facing;
  var least = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let away = abs(flat.w - dot(start, flat.xyz));
    if (away < least && dot(flat.xyz, speck.eye) > 0) {
      least = away;
      out = flat.xyz;
    }
  }
  return out;
}

// How far a way inside of a solid leads before it comes to a side, and which way that side faces.
fn side_ahead(speck: Speck, start: vec3f, way: vec3f) -> vec4f {
  var gone = 1e9;
  var out = way;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let toward = dot(way, flat.xyz);
    if (toward < 1e-5) { continue; }
    let there = (flat.w - dot(start, flat.xyz)) / toward;
    if (there < gone) {
      gone = there;
      out = flat.xyz;
    }
  }
  return vec4f(out, max(gone, 0.0));
}

// Clay that has been through a fire, from close by. Its hills, spots, holes and small sand are those of `fired`, so a piece
// that is cut out of a brick shows what the brick showed there. From nearer it is made of small plates of old clay that have
// melted together at their rims. Sparks of red crystal sit on them, and the walls of the holes shine. It is told in
// thousandths of a metre.
fn kiln(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let flat = side_under(speck);
  let skin = smoothstep(0.80, 0.97, flat.z);

  let slanted = TURNED * at;
  let wide_hills = hills_on_hills(slanted / 2.9 + 3, pixel / 2.9, 2, 0.30);
  let small_hills = hills_on_hills(TURNED * at.yzx / 0.31 + 7, pixel / 0.31, 2, 0.45);
  let broad = vec4f(wide_hills.xyz * TURNED, wide_hills.w);
  let fine = vec4f((small_hills.xyz * TURNED).zxy, small_hills.w);
  let hue = hills(slanted.zxy / 6.1 + 13, pixel / 6.1).w;
  let bent = at + 0.055 * fine.xyz * 0.25 + 0.05 * broad.xyz;

  let clay = stuff.wash * vec3f(1.10, 0.98, 0.93);
  var wash = clay * (1 + 0.34 * broad.w + 0.30 * fine.w);
  wash *= mix(vec3f(1.07, 0.94, 0.86), vec3f(0.94, 1.05, 1.12), 0.5 + 1.1 * hue);
  var rough = stuff.rough;
  var bumps = mix(0.04, 0.075, skin) * broad.xyz + mix(0.05, 0.075, skin) * fine.xyz;

  // The plates of old clay. They lie more or less flat, as they were pressed, and each leans a little its own way.
  let near = 1 - smoothstep(0.0045, 0.014, pixel);
  var deep = 0.0;
  if (near > 0) {
    let pressed = TURNED * (at * vec3f(1, 1, 1.45)) + 0.012 * fine.xyz;
    var size = 0.170;
    var weight = 1.0;
    for (var layer = 0; layer < 4; layer += 1) {
      let shows = near * smoothstep(1.6, 5.0, size / pixel);
      if (shows <= 0) { break; }
      let plate = mud(pressed / size + 3 * f32(layer) + 0.10 * fine.zxy, pixel / size);
      let own = 0.5 + 0.5 * sin(TURN * plate.z * vec3f(2, 3, 4) + vec3f(0.3, 1.7, 3.1) + 2 * f32(layer));
      // Between two plates the melt has drawn back, and left a dark cleft with round lips.
      let gap = 1 - smoothstep(0.0, 0.17, plate.x);
      let lip = smoothstep(0.10, 0.22, plate.x) * (1 - smoothstep(0.22, 0.42, plate.x));
      deep = max(deep, weight * gap * shows * mix(0.35, 1.0, own.y));
      wash *= 1 + shows * weight * (0.44 * (own.x - 0.5) + 0.12 * lip);
      wash = mix(wash, wash * vec3f(1.24, 0.76, 0.58), shows * weight * 0.9 * smoothstep(0.55, 0.75, own.y));
      wash = mix(wash, wash * vec3f(1.24, 1.14, 1.00), shows * weight * 0.6 * smoothstep(0.80, 0.92, own.z));
      bumps += shows * weight * 0.55 * (own - 0.5);
      rough -= shows * weight * 0.45 * smoothstep(0.70, 0.90, own.x);
      size *= 0.40;
      weight *= 0.62;
    }
    // Sparks of red.
    let spark = lying_at(at / 0.036 + 21, 0.42, 0.10, 0.40);
    let red = near * smoothstep(0.0, 0.25, spark.inside) * smoothstep(1.0, 3.0, 0.012 / pixel);
    wash = mix(wash, vec3f(0.78, 0.060, 0.026), 0.92 * red);
    rough = mix(rough, 0.24, red);
    bumps += red * 0.5 * (2 * chances(spark.own + 3) - 1);
  }
  wash *= 1 - 0.74 * deep;
  var facing = flat - (bumps - flat * dot(bumps, flat));

  // Spots where iron has melted.
  let spot = lying_at(bent / 2.7 + 40, 0.62, 0.05, 0.24);
  let shows_spot = smoothstep(1.0, 3.0, 0.3 / pixel);
  let stain = smoothstep(-0.9, 0.1, spot.inside + 0.35 * fine.w);
  let core = smoothstep(-0.05, 0.12, spot.inside + 0.30 * fine.w);
  wash *= 1 - 0.30 * stain * shows_spot;
  wash = mix(wash, vec3f(0.045, 0.026, 0.022) * (1 + 0.8 * fine.w), 0.92 * core * shows_spot);
  rough = mix(rough, 0.34, core * shows_spot);

  // Small sand. What is larger is a thing of its own from so near.
  let shows_sand = smoothstep(0.8, 2.6, 0.075 / pixel);
  let ball = lying_at((at + 0.003 * fine.xyz) / 0.25 + 160, 0.86, 0.18, 0.52);
  if (shows_sand > 0 && ball.inside > -0.05) {
    let grain = with_sides(ball);
    let edge = pixel / (0.25 * grain.radius);
    let here = smoothstep(-0.5 * edge, max(1.5 * edge, 0.06), grain.inside) * shows_sand;
    let some = chances(grain.own + 5);
    var quartz = mix(vec3f(0.50, 0.36, 0.26), vec3f(0.78, 0.66, 0.52), some.x);
    quartz = select(quartz, vec3f(0.44, 0.20, 0.10), some.y < 0.25);
    let veil = hills(at / 0.09 + 11 * some, pixel / 0.09);
    quartz *= 0.72 + 0.70 * smoothstep(-0.1, 0.5, veil.w);
    quartz = mix(quartz, clay, 0.55 * (1 - saturate(grain.inside)) + 0.10);
    let bare = mix(1.0, smoothstep(0.25, 0.65, some.z + 0.30 * broad.w), skin);
    wash = mix(wash, quartz, here * mix(0.30, 0.94, bare));
    rough = mix(rough, 0.12 + 0.2 * some.y, here * bare);
    let round = grain.out / grain.radius;
    let lean = round - flat * dot(round, flat);
    facing = mix(facing, flat + lean * 0.5 * (1 - smoothstep(0.0, 0.5, grain.inside)) + 0.20 * (some - 0.5) * bare + 0.10 * veil.xyz, here);
    let line = (1 - smoothstep(0.02 + edge, 0.16 + 2 * edge, abs(grain.inside - 0.02))) * shows_sand;
    wash *= 1 - 0.62 * line;
  }

  // Holes. The melt has run round their walls, so those are smooth and shine.
  for (var layer = 0; layer < 4; layer += 1) {
    var size = select(1.65, 0.46, layer == 1);
    var least = 0.05;
    if (layer == 2) { size = 0.115; }
    if (layer == 3) {
      // Round ones, which gas has blown. They open only where the clay has been cut.
      if (skin > 0.5) { break; }
      size = 0.31;
      least = 0.12;
    }
    let shows = smoothstep(0.8, 2.4, 0.22 * size / pixel);
    if (shows <= 0) {
      if (layer < 2) { wash *= 0.96; }
      continue;
    }
    // From near by a hole has a smooth rim, because the melt has drawn it round.
    let smooth_there = at + 0.05 * broad.xyz + 0.010 * near * fine.xyz * 0.25;
    let there = select(mix(bent, smooth_there, near), at + 0.004 * broad.xyz, layer > 1);
    let lies = lying_at(there * vec3f(1, 1, 1.7) / size + 160 * f32(layer + 1), 0.72, least, 0.40);
    let hole = hole_at(lies, flat, speck.eye, speck.lamp, max(0.05, 1.2 * pixel / (size * lies.radius)));
    if (hole.share <= 0) { continue; }
    let share = hole.share * shows;
    let wall = mix(vec3f(0.95, 0.72, 0.60), vec3f(1.65, 0.80, 0.46), select(near, 1.0, layer > 1));
    wash = mix(wash, clay * wall * hole.open * (1 + 0.45 * fine.w), share);
    rough = mix(rough, mix(0.9, 0.20, near), share);
    facing = mix(facing, hole.faces + 0.16 * fine.xyz, share);
  }
  return Looked(max(wash, vec3f(0.002)), clamp(rough, 0.05, 1.0), normalize(facing), 0, 0);
}

// How much light a way out of something clear leads to. What holds it lies behind it and below, and is as red as the wash.
// Before it and above is the studio. `place` is where the way comes out, 1 from the middle.
fn beyond(place: vec3f, way: vec3f, sight: vec3f, lamp: vec3f, wash: vec3f, pixel: f32) -> vec3f {
  let rag = hills(TURNED * place / 0.13 + 9, pixel / 0.13);
  let held = smoothstep(-0.10, 0.06, dot(place, vec3f(0, 0.64, -0.77)) + 0.006 * rag.w);
  // The clear thing gathers the light of the lamp on the wall that lies across from it.
  let lit = saturate(0.30 - 0.85 * dot(normalize(place), lamp));
  let plate = mud(TURNED * place / 0.055, max(pixel, 0.012) / 0.055);
  let ground = wash * (0.10 + 2.7 * lit * lit) * (1 + 0.55 * rag.w) * mix(0.78, 1.18, plate.z);
  return mix(round_about(way, sight, 0.2), ground, held);
}

// The colours of a film of air so thick, in thousandths of a millimetre, that is seen between two clear sides.
fn thin_film(thick: f32) -> vec3f {
  return (0.5 - 0.5 * cos(2 * TURN * thick / vec3f(0.64, 0.55, 0.48))) * vec3f(1.10, 0.90, 0.72);
}

// A clear grain that the fire has cracked. The cracks are curved sheets of air as thin as light is long, so they shine like
// silver from one side, and like a film of oil from another. The wash is the colour of what holds the grain.
fn crazed(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let size = speck.radius;
  let seed = speck.own * 31 + speck.sides.x * 7 + 5;
  let start = (speck.place - speck.middle) / size;
  let pixel = speck.pixel / size;
  let shape = worn_facing(speck, 0.13 * size);
  let moved = 9 * chances(seed);
  // Its skin has been worn, and has shallow hollows.
  let broad = hills(TURNED * start / 0.50 + moved, max(pixel, 0.06) / 0.50);
  let fine = hills_on_hills(TURNED * start / 0.085 + moved, pixel / 0.085, 2, 0.45);
  let uneven = normalize(shape - level_with((0.070 * broad.xyz + 0.0025 * fine.xyz) * TURNED, shape));

  let eye = speck.eye;
  let straight = saturate(dot(uneven, eye));
  let mirrored = 0.045 + 0.955 * pow(1 - straight, 5.0);
  var way = refract(-eye, uneven, 1 / 1.55);
  let far = side_ahead(speck, start * size, way);
  let gone = far.w / size;
  let leaves = start + gone * way;
  // The far side is round as well.
  var far_facing = vec3f(0);
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    far_facing += flat.xyz * exp(-(flat.w / size - dot(leaves, flat.xyz)) / 0.17);
  }
  let far_hills = hills(TURNED * leaves / 0.42 + moved, max(2 * pixel, 0.15) / 0.42);
  far_facing = normalize(far_facing);
  far_facing = normalize(far_facing - 0.08 * level_with(far_hills.xyz * TURNED, far_facing));
  let out = refract(way, -far_facing, 1.55);
  let is_out = dot(out, out) > 0.5;
  let white = vec3f(0.97, 0.955, 0.93);
  var light = beyond(leaves, select(reflect(way, far_facing), out, is_out), speck.sight, speck.lamp, stuff.wash, pixel) * pow(white, vec3f(gone));
  if (!is_out) {
    // It is thrown back, and comes out somewhere else.
    let again = reflect(way, far_facing);
    let next = side_ahead(speck, (leaves - 0.001 * far_facing) * size, again);
    let there = leaves + next.w / size * again;
    light = 0.92 * beyond(there, again, speck.sight, speck.lamp, stuff.wash, 2 * pixel);
  }

  // The cracks. Each is a piece of a large ball, and ends in a curved front.
  for (var nth = 0u; nth < 6; nth += 1) {
    let own = chances(seed + 131 + nth);
    let lies = normalize(2 * chances(seed + 57 + nth) - 1);
    let radius = mix(0.75, 2.1, own.x);
    let foot = lies * mix(-0.62, 0.52, own.y);
    let middle = foot + lies * radius;
    let between = middle - start;
    let along = dot(between, way);
    let half = radius * radius - dot(between, between) + along * along;
    if (half <= 0) { continue; }
    var ahead = along - sqrt(half);
    if (ahead < 0.01) { ahead = along + sqrt(half); }
    if (ahead < 0.01 || ahead > gone) { continue; }
    let there = start + ahead * way;
    let torn = hills(TURNED * there / 0.30 + 5 * own, pixel / 0.30);
    let extent = mix(0.30, 0.72, own.z);
    let inside = extent - distance(there, foot + 0.3 * (own - 0.5)) + 0.045 * torn.w;
    let share = smoothstep(0.0, max(0.012, 1.5 * pixel), inside);
    if (share <= 0) { continue; }
    // Fine ribs run from where it began to its front.
    let ribs = hills(vec3f(atan2(dot(there - foot, lies.yzx), dot(there - foot, lies.zxy)) * 5, 1.3 * length(there - foot), own.x * 9), max(6 * pixel, 0.03));
    let bends = normalize((there - middle) / radius + 0.045 * torn.xyz * TURNED + 0.014 * ribs.xyz);
    let level = abs(dot(way, bends));
    // Past this angle nothing gets through the air in it.
    let mirror = smoothstep(0.80, 0.66, level);
    let back = reflect(way, bends);
    let film = thin_film(0.10 + 0.75 * saturate(inside * 1.6) * (0.75 + 0.3 * torn.w) * level);
    let seen_there = round_about(select(back, refract(back, -back, 1.0), false), speck.sight, 0.25);
    let front = 1 - smoothstep(0.0, 0.05, inside);
    let holds = share * mix(0.20, 0.80, mirror);
    let silver = seen_there * mix(vec3f(1.0, 0.93, 0.84), 0.45 + 1.10 * film, 0.55) + 0.09 * film;
    light = mix(light, silver, holds) + share * front * 0.22 * white;
  }

  // Old bubbles, as small as dust, lie in sheets where a crack has healed long ago.
  for (var nth = 0u; nth < 2; nth += 1) {
    let lies = normalize(2 * chances(seed + 211 + nth) - 1);
    let ahead = (0.35 * (chance(seed + 5 + nth) - 0.5) - dot(start, lies)) / dot(way, lies);
    if (ahead < 0.01 || ahead > gone) { continue; }
    let there = start + ahead * way;
    let bubble = lying_at(there / 0.040 + 21, 0.50, 0.10, 0.40);
    let veil = hills(TURNED * there / 0.45 + 3, pixel / 0.45).w;
    let dots = smoothstep(0.0, 0.35, bubble.inside) * smoothstep(1.0, 3.0, 0.016 / pixel) * smoothstep(-0.05, 0.25, veil);
    light = mix(light, light * 0.35 + 0.25, 0.75 * dots);
  }

  light = mix(light, round_about(reflect(-eye, uneven), speck.sight, 0.10), mirrored);
  return clear_light(light, max(stuff.rough, 0.06), uneven);
}

// Glass that a fire has made of clay, round a bubble. The bubble is a ball about the middle of the piece, and `wide` is its
// radius. The glass ends at a second ball, which lies lower, so it is thick below and thin above. The wash is the colour that
// white light has after it has come through as much glass as the bubble is wide from its middle.
const GLASS_ENDS = vec4f(0, -0.20, -0.30, 1.50);

// Where a way first comes to a ball from inside or outside.
fn to_ball(at: vec3f, way: vec3f, ball: vec4f) -> f32 {
  let between = ball.xyz - at;
  let along = dot(between, way);
  let half = ball.w * ball.w - dot(between, between) + along * along;
  if (half <= 0) { return 1e9; }
  let near = along - sqrt(half);
  let far = along + sqrt(half);
  return select(select(1e9, far, far > 2e-3), near, near > 2e-3);
}

// Where two bubbles touch, the wall between them has opened. Tells the light from there, on the inner side of the wall.
fn through_windows(at: vec3f, eye: vec3f, light: vec3f, wash: vec3f, lamp: vec3f, pixel: f32) -> vec3f {
  var shown = light;
  for (var nth = 0u; nth < 6; nth += 1) {
    let some = chances(nth * 17 + 41);
    let high = 0.75 - 1.7 * (f32(nth) + 0.5) / 6;
    let angle = 2.4 * f32(nth) + 0.9 * some.x;
    let toward = vec3f(sqrt(1 - high * high) * vec2f(cos(angle), sin(angle)), high);
    let wide = mix(0.15, 0.29, some.y);
    let away = distance(at, toward);
    if (away > wide * 1.3) { continue; }
    let there = smoothstep(wide, wide - max(1.5 * pixel, 0.012), away);
    // The far wall of the next bubble.
    let radius = wide * mix(1.25, 1.8, some.z);
    let ball = vec4f(toward * (1 + sqrt(radius * radius - wide * wide) * 0.9), radius);
    let gone = to_ball(at, -eye, ball);
    let wall = normalize(ball.xyz - (at - min(gone, 4 * radius) * eye));
    let lit = saturate(0.35 + 0.65 * dot(wall, lamp));
    let deep = wash * wash * (0.10 + 0.95 * lit * lit) + 0.9 * pow(saturate(dot(reflect(-eye, wall), lamp)), 40.0);
    // Its rim is round and bright.
    let rim = smoothstep(0.055, 0.0, abs(away - wide - 0.012));
    shown = mix(shown, deep, there) * (1 - 0.35 * rim) + rim * (0.10 + 0.55 * saturate(dot(normalize(toward - at + 1e-4), lamp))) * wash;
  }
  return shown;
}

fn molten(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let eye = speck.eye;
  var at = speck.place / speck.each;
  let flat = side_under(speck);
  let taken = -log(clamp(stuff.wash, vec3f(0.01), vec3f(0.999)));
  // Its inner wall is as smooth as only something can be that was a drop once. Where it was broken open it has long waves.
  let is_wall = dot(flat, normalize(at)) < -0.80;
  let is_outside = distance(at, GLASS_ENDS.xyz) > GLASS_ENDS.w * 0.93 && dot(flat, at - GLASS_ENDS.xyz) > 0.80 * GLASS_ENDS.w;
  let long_waves = hills(TURNED * at / 0.80 + 3, pixel / 0.80);
  let ripples = hills(TURNED * at / 0.16 + 5, pixel / 0.16);
  var facing = flat;
  if (is_wall) {
    facing = normalize(-normalize(at) - 0.022 * level_with(long_waves.xyz * TURNED, flat));
    at = normalize(at);
  } else if (is_outside) {
    facing = normalize(normalize(at - GLASS_ENDS.xyz) - level_with((0.16 * long_waves.xyz + 0.10 * ripples.xyz) * TURNED, flat));
  } else {
    let run = length(at - vec3f(0.9, -0.6, 0.4));
    let jolts = sin(TURN * (2.6 * run * run + 0.5 * long_waves.w));
    facing = normalize(flat - level_with((0.05 * long_waves.xyz + 0.012 * ripples.xyz) * TURNED, flat) + 0.045 * jolts * level_with(normalize(at), flat));
  }

  let on_wall = at;
  let straight = saturate(dot(facing, eye));
  let mirrored = 0.04 + 0.96 * pow(1 - straight, 5.0);
  var way = refract(-eye, facing, 1 / 1.50);
  var light = vec3f(0);
  var left = 1 - mirrored;
  var far = 0.0;
  for (var nth = 0; nth < 4; nth += 1) {
    let to_wall = to_ball(at, way, vec4f(0, 0, 0, 1));
    let to_end = to_ball(at, way, GLASS_ENDS);
    let gone = min(min(to_wall, to_end), 3.0);
    at += gone * way;
    far += gone;
    var side = normalize(at - GLASS_ENDS.xyz);
    if (to_wall < to_end) { side = -normalize(at); }
    if (to_wall >= to_end) {
      let rag = hills(TURNED * at / 0.45 + 7, max(pixel, 0.03) / 0.45);
      side = normalize(side - 0.07 * level_with(rag.xyz * TURNED, side));
    }
    let leaves = refract(way, -side, 1.50);
    if (dot(leaves, leaves) > 0.5) {
      let back = 0.04 + 0.96 * pow(1 - saturate(dot(leaves, side)), 5.0);
      var there = round_about(leaves, speck.sight, 0.3);
      if (to_wall < to_end) {
        // It looks into the hollow, where light runs to and fro between golden walls.
        there = mix(there, stuff.wash * (0.35 + 0.75 * saturate(dot(leaves, speck.lamp) + 0.4)), 0.65);
      } else {
        // Red ground clings to it outside, thin enough for some light to come through.
        let grit = hills(TURNED * at / 0.34, max(pixel, 0.03) / 0.34).w;
        let covers = smoothstep(-0.25, 0.20, hills(TURNED * at / 0.7 + 17, pixel / 0.7).w);
        there = mix(there, vec3f(0.72, 0.24, 0.09) * (1 + 0.45 * grit) * (0.60 + 0.9 * saturate(0.3 - dot(side, speck.lamp))), 0.55 * covers);
      }
      light += left * (1 - back) * exp(-far * taken) * there;
      left *= back;
      if (left < 0.04) { break; }
    }
    way = reflect(way, side);
    at -= 2e-3 * side;
  }
  // Light that has lost its way in the glass comes out in its colour.
  light += stuff.wash * stuff.wash * 0.17 + left * exp(-far * taken) * samples[which].light * 0.5;

  // Small bubbles hang in it. Each is a dark ring with a bright middle.
  let inward = refract(-eye, facing, 1 / 1.50);
  for (var nth = 1; nth <= 3; nth += 1) {
    let deep = speck.place / speck.each + inward * 0.09 * f32(nth);
    if (dot(deep, deep) < 1.0) { continue; }
    let bubble = lying_at(deep / 0.21 + 31 * f32(nth), 0.34, 0.06, 0.30);
    let shows = smoothstep(0.0, 0.18, bubble.inside) * smoothstep(1.5, 4.0, 0.04 / pixel);
    let ring = smoothstep(0.55, 0.05, bubble.inside);
    let spot_at = saturate(dot(normalize(bubble.out + 0.001), speck.lamp));
    light = mix(light, light * mix(1.30, 0.35, ring) + 0.55 * pow(spot_at, 8.0), 0.8 * shows);
  }

  light = mix(light, round_about(reflect(-eye, facing), speck.sight, 0.10), mirrored);
  if (is_wall) { light = through_windows(on_wall, eye, light, stuff.wash, speck.lamp, pixel); }
  return clear_light(light, max(stuff.rough, 0.05), facing);
}

// Which of the three corners of a triangle a place leads to, and how far out it lies.
fn cornered(from_hill: vec2f) -> vec3f {
  var out = vec3f(0, 1, from_hill.y);
  let right = dot(from_hill, vec2f(0.866, -0.5));
  let left = dot(from_hill, vec2f(-0.866, -0.5));
  if (right > out.z) { out = vec3f(0.866, -0.5, right); }
  if (left > out.z) { out = vec3f(-0.866, -0.5, left); }
  return out;
}

// The light that comes from a red crystal: what its skin mirrors, and what comes through it. `taken` is what it takes from the
// light on a way as long as its radius, and `shine` how much of what it could mirror it does.
fn light_of_red(speck: Speck, facing: vec3f, taken: vec3f, shine: f32, deep: f32) -> vec3f {
  let size = speck.radius;
  let eye = speck.eye;
  let straight = saturate(dot(facing, eye));
  let steel = vec3f(0.200, 0.205, 0.215);
  let mirrored = steel + (1 - steel) * pow(1 - straight, 5.0);
  let sky = round_about(reflect(-eye, facing), speck.sight, 0.16);

  // The way through it. It bends light more than nearly anything else does, so most ways run about in it for long.
  var way = refract(-eye, facing, 1 / 2.9);
  let start = (speck.place - speck.middle) / size;
  var at = start;
  var far = deep;
  var left = 1.0;
  var light = vec3f(0);
  for (var nth = 0; nth < 5; nth += 1) {
    let next = side_ahead(speck, at * size, way);
    at += next.w / size * way;
    far += next.w / size;
    let leaves = refract(way, -next.xyz, 2.9);
    if (dot(leaves, leaves) > 0.5) {
      let back = 0.22 + 0.78 * pow(1 - saturate(dot(leaves, next.xyz)), 5.0);
      light += left * (1 - back) * exp(-far * taken) * (round_about(leaves, speck.sight, 0.3) * 1.3 + 0.16);
      left *= back;
      if (left < 0.04) { break; }
    }
    way = reflect(way, next.xyz);
    at -= 1e-4 * next.xyz;
  }
  light += left * exp(-far * taken) * 0.35;
  // Some light has come in all round and glows in it, most where it is thin and near its rim.
  let rim = smoothstep(0.50, 1.0, length(start.xy));
  light += exp(-0.75 * taken) * (0.30 + 0.45 * rim) * (0.65 + 0.35 * dot(facing, speck.lamp));
  return 1.2 * light * (1 - mirrored) + shine * sky * mirrored * vec3f(0.97, 0.98, 1.0);
}

// How a flat face leans where it grew step by step, and how much of the last number is the rise of a step. Each hill of steps is a
// set of triangles in each other. On the lower side all of them are turned round.
fn steps_on(at: vec2f, over: f32, own_of: u32, pixel: f32) -> vec3f {
  let wander = hills(vec3f(at / 0.55, 2 * over) + 3, pixel / 0.55);
  var lean = 0.012 * wander.xy;
  var line = 0.0;
  for (var nth = 0u; nth < 3; nth += 1) {
    let own = chances(own_of + nth * 71 + u32(over + 2));
    let hill = select(vec2f(0.10, -0.06), 1.3 * (own.xy - 0.5), nth > 0u);
    let corner = cornered((at - hill) * vec2f(over, 1));
    let across = mix(0.055, 0.12, own.z);
    let there = fract(corner.z / across + 0.12 * wander.w);
    let thin = clamp(1.4 * pixel / across, 0.05, 0.5);
    let riser = smoothstep(1 - 2 * thin, 1 - thin, there) * (1 - smoothstep(1 - thin, 1.0, there));
    let shows = (1 - smoothstep(0.30, 0.62, corner.z)) * smoothstep(1.5, 4.0, across / pixel);
    lean += vec2f(corner.x * over, corner.y) * (0.42 * riser + 0.010) * shows;
    line = max(line, riser * shows);
  }
  return vec3f(lean, line);
}

// A crystal that is blood red where light comes through it, and like polished steel where light glances off. The wash is the
// colour that white light has after a way as long as `wide`. On its flat faces it grew step by step, and each step has three
// corners.
fn ruddy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let size = speck.radius;
  let pixel = speck.pixel / size;
  let start = (speck.place - speck.middle) / size;
  let taken = -log(clamp(stuff.wash, vec3f(0.002), vec3f(0.999))) * size / speck.each;
  let flat = side_under(speck);
  var facing = flat;
  var line = 0.0;
  if (abs(flat.z) > 0.95) {
    let steps = steps_on(start.xy, select(-1.0, 1.0, flat.z > 0), speck.own * 13, pixel);
    facing += vec3f(steps.xy, 0);
    line = steps.z;
  } else {
    // Fine lines run along its sides.
    facing += vec3f(0, 0, 0.05 * hills(vec3f(0.3, 0.7, start.z / 0.045), pixel / 0.045).z);
  }
  // Its edges are a hair's breadth round, and catch the light.
  facing = normalize(facing + 0.9 * (speck.facing - flat));
  let light = light_of_red(speck, facing, taken, 1.0, 0.0) + line * 0.05 * stuff.wash;
  return clear_light(light, max(stuff.rough, 0.10), facing);
}

// The same crystal from so near that its atoms show. On its flat faces they lie in a net with three corners, and on its sides in
// rows on rows. Oxygen lies outside, and iron shows golden in some of the gaps. `wide` is how far two atoms lie apart.
fn layered(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let flat = side_under(speck);
  let shows = 1 - smoothstep(0.10, 0.34, pixel);
  var facing = normalize(flat + 0.9 * (speck.facing - flat));
  // However small a piece is, it lies on the whole crystal, and that is red all the way down.
  let taken = -log(clamp(stuff.wash, vec3f(0.002), vec3f(0.999))) * 1.75;
  if (abs(flat.z) > 0.9 && shows < 1) {
    // Single layers end here and there, and draw fine lines on the wide ones.
    let steps = steps_on(at.xy / 74 + vec2f(0.1, 0.45), 1.0, 7, pixel / 74) + steps_on(at.xy / 74 - vec2f(0.55, 0.25), 1.0, 29, pixel / 74);
    facing = normalize(facing + 0.8 * (1 - shows) * vec3f(steps.xy, 0));
  }
  var light = light_of_red(speck, facing, taken, 0.13, 0.50);
  if (shows > 0) {
    var here = vec2f(0);
    var iron = 0.0;
    var along = vec3f(1, 0, 0);
    var up = vec3f(0, 1, 0);
    if (abs(flat.z) > 0.9) {
      // The nearest of the atoms of a net with three corners.
      let row = round(at.y / 0.8660);
      for (var nth = -1; nth <= 1; nth += 1) {
        let line = row + f32(nth);
        let shift = 0.5 * (line - 2 * floor(line / 2));
        let middle = vec2f(round(at.x - shift) + shift, 0.8660 * line);
        let away = at.xy - middle;
        if (nth == -1 || dot(away, away) < dot(here, here)) { here = away; }
      }
      // Every third gap has no iron in it.
      let gap = at.xy - vec2f(0.5, 0.2887);
      let line = round(gap.y / 0.8660);
      let shift = 0.5 * (line - 2 * floor(line / 2));
      let nth = round(gap.x - shift);
      let away = gap - vec2f(nth + shift, 0.8660 * line);
      let sort = nth + line * 2 - floor(line / 2);
      iron = smoothstep(0.22, 0.10, length(away)) * step(0.5, sort - 3 * floor(sort / 3));
    } else {
      along = normalize(cross(vec3f(0, 0, 1), flat));
      up = cross(flat, along);
      let line = round(at.z / 0.7892);
      let across = dot(at, along) - 0.5 * (line - 2 * floor(line / 2));
      here = vec2f(across - round(across), (at.z - 0.7892 * line) * 1.15);
    }
    let out = length(here) / 0.56;
    let ball = normalize(flat * sqrt(max(1 - out * out, 0.06)) + (along * here.x + up * here.y) / 0.56);
    let dark = smoothstep(0.62, 1.02, out);
    facing = normalize(mix(facing, ball, 0.85 * shows));
    let lit = 0.30 + 0.85 * saturate(dot(ball, speck.lamp));
    let shine = pow(saturate(dot(reflect(-speck.eye, ball), speck.lamp)), 24.0);
    let atoms = vec3f(0.66, 0.040, 0.020) * lit * (1 - 0.94 * dark) + vec3f(1.0, 0.50, 0.12) * iron * 0.95 + 0.35 * shine;
    light = mix(light, light * 0.12 + atoms, 0.95 * shows);
  }
  return clear_light(light, mix(max(stuff.rough, 0.10), 0.26, shows), facing);
}
