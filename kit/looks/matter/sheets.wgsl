// Sheets that lie on each other and are glued together.
//
// The pattern is told in thousandths of a metre.

// Sheets of felt with bitumen between them, cut through. They lie level, one on the other. Grains of stone are pressed into
// the uppermost. `wash` is the colour of the felt.
fn tarred(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let place = speck.place / speck.each;
  let at = TURNED * place;
  let broad = crumbling(at / 3.1 + 3, pixel / 3.1, 2);
  let fine = crumbling(at / 0.34 + 7, pixel / 0.34, 3);
  // Which sheet it is, and how far up in it. A knife has dragged the bitumen over some of the felt.
  let thick = 1.9;
  let level = place.z / thick + 0.11 * broad.w + 0.025 * fine.w;
  let up = fract(level);
  let own = chances(u32(i32(floor(level)) + 64));
  let soft = 0.05 + pixel / thick;
  let cut = 1 - smoothstep(0.55, 0.80, abs(speck.facing.z));
  let bare = smoothstep(-0.35, -0.05, broad.w + 0.5 * fine.w + 0.25 * (own.x - 0.5));
  let felt = cut * bare * smoothstep(0.10, 0.10 + soft, up) * smoothstep(0.52, 0.52 - soft, up);

  // The felt is of short threads that lie level, anyhow.
  let threads = hills(place * vec3f(1.3, 1.3, 9.0) + 11 * own, pixel * 3.0);
  let thin = hills(place * vec3f(4.1, 4.1, 31.0) + 5 * own, pixel * 10.0);
  var wash = stuff.wash * (0.8 + 0.4 * own.y) * (1 + 0.45 * threads.w + 0.45 * thin.w);
  var lean = 0.05 * vec3f(threads.xy, 3 * threads.z) + 0.03 * vec3f(thin.xy, 3 * thin.z);
  // The bitumen has oozed out a little. It is black and shines where it is broken, and is dull where dust sticks to it.
  let swells = cos(TURN * (up - 0.80));
  let oozed = vec3f(0, 0, -0.55 * sin(TURN * (up - 0.80)) * cut) + (0.16 * broad.xyz + 0.13 * fine.xyz) * TURNED;
  wash = mix(vec3f(0.0135, 0.0120, 0.0110) * (1 + 0.5 * swells * cut), wash, felt);
  lean = mix(oozed, lean, felt);
  let dust = (1 - 0.6 * felt) * smoothstep(0.10, 0.60, 0.6 * broad.w + 0.6 * fine.w + 0.22 * (1 - cut));
  wash = mix(wash, vec3f(0.175, 0.150, 0.122) * (1 + 0.6 * fine.w), 0.75 * dust);
  let rough = mix(mix(0.34, 0.92, felt), 0.95, dust);
  let facing = normalize(speck.facing - level_with(lean, speck.facing));
  let sides = Looked(max(wash, vec3f(0.002)), rough, facing, 0, 0);
  let outer = smoothstep(0.72, 0.90, speck.facing.z);
  if (outer <= 0) { return sides; }
  let grit = gritted(place, pixel, speck.facing, broad, fine);
  return Looked(mix(sides.wash, grit.wash, outer), mix(rough, grit.rough, outer), normalize(mix(facing, grit.facing, outer)), 0, 0);
}

// The outer face of the uppermost sheet. Grains of slate and other stone are pressed into it side by side, so that the Sun
// does not make the bitumen brittle. Where rain has washed some of them away, their dents are left in the black.
fn gritted(place: vec3f, pixel: f32, facing: vec3f, broad: vec4f, fine: vec4f) -> Looked {
  let wide = 1.3;
  let far = Looked(vec3f(0.128, 0.127, 0.124) * (1 + 0.35 * broad.w), 0.80, normalize(facing - level_with(0.05 * broad.xyz * TURNED, facing)), 0, 0);
  let shows = smoothstep(0.7, 2.4, 0.60 * wide / pixel);
  if (shows <= 0) { return far; }
  let ball = packed_at(TURNED * place / wide + 40 + 0.04 * fine.xyz, 0.30, 0.96, 0.05);
  let flat = with_sides(ball);
  let own = chances(ball.own + 9);
  let inside = min(flat.inside, ball.inside) * ball.radius * wide;
  // Whole patches have lost theirs, and a few are gone everywhere.
  let gone = smoothstep(-0.03, 0.03, 0.62 * broad.w + 0.20 * fine.w + 0.62 * (own.z - 0.5) - 0.34);
  let here = smoothstep(-0.4 * pixel, max(0.7 * pixel, 0.05), inside) * (1 - gone);
  var stone = mix(vec3f(0.045, 0.049, 0.054), vec3f(0.075, 0.077, 0.080), own.y);
  stone = select(stone, mix(vec3f(0.115, 0.118, 0.120), vec3f(0.175, 0.172, 0.166), own.y), own.x > 0.34);
  stone = select(stone, mix(vec3f(0.24, 0.24, 0.235), vec3f(0.32, 0.31, 0.295), own.y), own.x > 0.70);
  stone = select(stone, vec3f(0.47, 0.455, 0.42), own.x > 0.945);
  stone *= 1 + 0.30 * fine.w;
  let rim = 1 - smoothstep(0.0, 0.34, inside);
  let round = normalize(ball.out * TURNED);
  let stone_lean = 0.42 * (2 * own - 1) * (1 - 0.5 * rim) + 0.10 * fine.xyz * TURNED - 0.75 * rim * rim * level_with(round, facing);
  // Bitumen between them, and the dents.
  let dent = gone * smoothstep(0.0, 0.5, inside);
  let black = vec3f(0.0150, 0.0135, 0.0125) * (1 + 0.6 * fine.w) + vec3f(0.050, 0.044, 0.037) * smoothstep(0.1, 0.6, broad.w + 0.5 * fine.w);
  let black_lean = 0.55 * dent * level_with(round, facing) * smoothstep(0.55, 0.15, inside) + 0.12 * fine.xyz * TURNED;
  let wash = mix(black * (1 - 0.35 * dent), stone * (1 - 0.35 * rim), here);
  let lean = mix(black_lean, stone_lean, here);
  let near = Looked(wash, mix(0.42, 0.72, here), normalize(facing - level_with(lean, facing)), 0, 0);
  return Looked(mix(far.wash, near.wash, shows), mix(far.rough, near.rough, shows), normalize(mix(far.facing, near.facing, shows)), 0, 0);
}
