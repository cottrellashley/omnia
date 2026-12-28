// Sheets that lie on each other and are glued together.
//
// The pattern is told in thousandths of a metre.

// Sheets of felt with bitumen between them, cut through. They lie level, one on the other, and the uppermost is covered with
// bitumen too. `wash` is the colour of the felt.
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
  return Looked(max(wash, vec3f(0.002)), rough, facing, 0, 0);
}
