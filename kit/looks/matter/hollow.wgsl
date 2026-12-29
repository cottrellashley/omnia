// Holes in a clear crystal, and what one sees through them.

// The light that a way inside the sample leads to. Straight ahead it is what lies behind everything, at the point of the
// picture that the way comes to. Back toward the eye it is the sky round the lamp.
fn light_from(way: vec3f, sight: vec3f) -> vec3f {
  let right = into_sample(vec3f(1, 0, 0));
  let up = into_sample(vec3f(0, 1, 0));
  let lean = vec3f(dot(way, right), dot(way, up), dot(way, into_sample(vec3f(0, 0, 1))));
  let seen_from = vec2f(dot(sight, right), dot(sight, up));
  let point = -seen_from / max(picture.perspective, 0.01);
  let there = point + clamp(lean.xy / max(-lean.z, 0.2) + seen_from, vec2f(-1.4), vec2f(1.4)) * 0.9;
  let share = smoothstep(-0.75, 0.95, dot(there, normalize(picture.lamp.xy)) * 0.95 - 0.12 * dot(there, there));
  let ahead = mix(samples[which].dark, samples[which].light, share);
  let high = pow(saturate(0.5 + 0.5 * dot(lean, picture.lamp.xyz)), 9.0);
  let back = mix(samples[which].dark * 0.5, samples[which].light * 2.4 + 0.10, high);
  return mix(ahead, back, smoothstep(-0.3, 0.2, lean.z));
}

// Which way the eye looks on once it has gone through a round thing that bends the light so much.
fn through_round(way: vec3f, facing: vec3f, bends: f32) -> vec3f {
  let inside = refract(way, facing, bends);
  if (dot(inside, inside) < 0.5) { return reflect(way, facing); }
  let far_side = normalize(facing - 2 * dot(facing, inside) * inside);
  let out = refract(inside, -far_side, 1 / bends);
  return select(inside, out, dot(out, out) > 0.5);
}

// A hole in a clear crystal. One with flat sides is full of water, with a bubble in it that never rests: the eye goes in
// through one side, past the bubble, and out through another. What is round is a bubble of nothing but vapour.
fn hollow(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let facing = speck.facing;
  let sight = speck.sight;
  let eye = speck.eye;
  let pixel = speck.pixel;
  let own = speck.own;
  let sides = speck.sides;
  let radius = speck.radius;
  let lamp = into_sample(picture.lamp.xyz);
  if (sides.y == 0) {
    let light = light_from(through_round(-eye, facing, 1.5), sight);
    return Looked(stuff.wash * light / 5.2, stuff.rough, facing, 1.6 + stuff.glow, 0);
  }
  let start = speck.place - speck.middle;
  let thin = max(0.011 * radius, 0.9 * pixel);
  // The side that it goes in through, without the round edge that the light has made of it.
  var front = facing;
  for (var side = 0u; side < sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + sides.x + side]);
    if (dot(facing, flat.xyz) > 0.6 && abs(dot(start, flat.xyz) - flat.w) < 0.0006 * radius) { front = flat.xyz; }
  }
  // It has grown in fine steps, so its sides are not quite even.
  let steps = waves(vec3f(start.xy * 2.5, start.z * 21) / radius + 7 * f32(own % 97u));
  // What comes in flat is thrown back, all of it where it comes in flattest.
  let uneven = normalize(front + 0.009 * steps);
  var way = refract(-eye, uneven, 1.16);
  let enters = dot(way, way) > 0.5;
  let thrown = select(1.0, 0.006 + 0.994 * pow(1 - saturate(-dot(way, uneven)), 5.0), enters);
  if (!enters) { way = -eye; }
  var gone = 1e9;
  var back = -front;
  var near_edge = 1e9;
  var bottom = 1e9;
  for (var side = 0u; side < sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + sides.x + side]);
    if (flat.z < -0.01) { bottom = min(bottom, -flat.w / flat.z); }
    let room = flat.w - dot(start, flat.xyz);
    let same = dot(front, flat.xyz);
    if (same < 0.9999) { near_edge = min(near_edge, room / sqrt(1 - same * same)); }
    let toward = dot(way, flat.xyz);
    if (toward > 1e-5 && room / toward < gone) {
      gone = room / toward;
      back = flat.xyz;
    }
  }
  let leaves = start + gone * way;
  var far_edge = 1e9;
  for (var side = 0u; side < sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + sides.x + side]);
    let same = dot(back, flat.xyz);
    if (same < 0.9999) { far_edge = min(far_edge, (flat.w - dot(leaves, flat.xyz)) / sqrt(1 - same * same)); }
  }
  let out_way = refract(way, -back, 1 / 1.16);
  var light = light_from(select(way, out_way, dot(out_way, out_way) > 0.5), sight);
  // The far side throws some of the lamp back. Where two sides meet, a fine line is dark on one side and bright on the other.
  let mirrored = pow(saturate(dot(reflect(way, -back), lamp)), 6.0) * mix(0.25, 1.0, smoothstep(0.0, 0.55, far_edge / radius));
  light += (samples[which].light * 1.3 + 0.10) * mirrored * (1 + 0.5 * waves(vec3f(leaves.xy * 4, leaves.z * 26) / radius).x);
  // Glass bends blue more than red, so the line has a warm side and a cold one.
  let line = 1 - smoothstep(vec3f(0.2 * thin), vec3f(1.4 * thin), abs(far_edge - thin * vec3f(0.0, 0.12, 0.32)));
  light *= 1 - 0.50 * line * min(1.0, 0.011 * radius / thin);

  // The bubble. It dances about on a path that ends as it began.
  let chance_of = chances(own * 5 + 323);
  let clock = TURN * (picture.beat + chance_of);
  let dance = sin(clock) + 0.55 * sin(2 * clock.yzx + 1) + 0.35 * sin(5 * clock.zxy) + 0.2 * sin(9 * clock);
  let wide = radius * mix(0.20, 0.37, chance_of.x) * step(0.12, chance_of.z);
  let middle = radius * (vec3f(0.26, 0.26, 0.62) * (chance_of.yzx - 0.5) + 0.045 * dance);
  let between = middle - start;
  let along = dot(between, way);
  let aside = dot(between, between) - along * along;

  // Where the water could hold no more, a small cube has grown on the wall below.
  if (chance_of.y > 0.30) {
    let cube = radius * (0.085 + 0.05 * chance_of.x);
    let sway = 1.7 * chance_of.z + 0.3;
    let ahead = vec3f(cos(sway), sin(sway), 0);
    let beside = vec3f(-ahead.y, ahead.x, 0);
    let from_cube = start - vec3f(0.16 * radius * (chance_of.zx - 0.5) * 2, cube - bottom);
    let at = vec3f(dot(from_cube, ahead), dot(from_cube, beside), from_cube.z);
    var toward = vec3f(dot(way, ahead), dot(way, beside), way.z);
    toward = select(toward, vec3f(1e-6), abs(toward) < vec3f(1e-6));
    let comes = (-sign(toward) * cube - at) / toward;
    let goes = (sign(toward) * cube - at) / toward;
    let into = max(comes.x, max(comes.y, comes.z));
    if (into > 0 && into < min(goes.x, min(goes.y, goes.z)) && into < gone) {
      let hit = at + into * toward;
      let side = -sign(toward) * step(vec3f(into), comes);
      let faces = side.x * ahead + side.y * beside + vec3f(0, 0, side.z);
      let rims = cube - abs(hit) + abs(side) * cube;
      let rim = 1 - smoothstep(0.3, 1.0, min(rims.x, min(rims.y, rims.z)) / max(0.10 * cube, 1.3 * pixel));
      let bright = 0.35 + 1.1 * pow(saturate(0.5 + 0.5 * dot(faces, lamp)), 2.0);
      light = mix(light, (samples[which].light * 0.75 + 0.06) * bright, 0.62) + 0.30 * rim * (samples[which].light + 0.1);
    }
  }
  if (along > 0 && aside < wide * wide) {
    let there = start + (along - sqrt(wide * wide - aside)) * way;
    let round = (there - middle) / wide;
    let rim = sqrt(aside) / wide;
    var seen_there = light_from(through_round(way, round, 1.33), sight);
    // A second picture of the lamp stands on its far side, small and dim.
    seen_there += vec3f(4.4, 4.2, 3.9) * pow(saturate(dot(reflect(way, round), lamp)), 90.0);
    seen_there += samples[which].light * 1.5 * pow(saturate(dot(reflect(way, -round), lamp)), 8.0);
    // Through its middle one sees straight on.
    seen_there = mix(seen_there, light, 0.70 * (1 - smoothstep(0.35, 0.95, rim)));
    light = mix(seen_there, light, smoothstep(1 - 1.5 * pixel / wide, 1.0, rim));
  }
  light = mix(light, light_from(reflect(-eye, front), sight), thrown);
  let own_line = 1 - smoothstep(0.1 * thin, 1.2 * thin, near_edge);
  light = mix(light, light * 0.7 + samples[which].light * 0.8 * saturate(dot(facing, lamp) + 0.25), 0.7 * own_line * min(1.0, 0.011 * radius / thin));
  return Looked(stuff.wash * light / 5.2, stuff.rough, facing, 1.6 + stuff.glow, 0);
}
