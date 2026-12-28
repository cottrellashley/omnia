// Bare rock that nothing wears down: craters of every size, the young ones bright with rays round them, and dark plains
// where lava stood.
fn bare_rock(spot: Spot) -> Skin {
  return struck(spot, Struck(vec3f(0.27, 0.252, 0.23), vec3f(0.088, 0.083, 0.08), vec3f(0.3, 0.294, 0.285), 1));
}

// A ground that has been struck for as long as it is there.
struct Struck {
  // The colours of its high ground, of its plains, and of the dust that a strike throws out.
  high: vec3f,
  plain: vec3f,
  dust: vec3f,
  // 1 where lava stood in its lowest parts, and 0 where none ever did.
  lava: f32,
}

// It takes 6 readings of the bricks, and looks at 8 cells for each of 7 sizes of crater, so 56 in all.
fn struck(spot: Spot, ground: Struck) -> Skin {
  let wide = hills_on_hills(1.35 * spot.at + 7.7, 1.35 * spot.pixel, 2, 0.16);
  let rough = hills_on_hills(11 * spot.at, 11 * spot.pixel, 4, 0.17);
  let plains = ground.lava * smoothstep(0.06, 0.2, wide.w + 0.05 * rough.w);
  var leans = (0.085 - 0.06 * plains) * rough.xyz;
  var bright = 0.0;
  var often = 2.6;
  for (var size = 0u; size < 7; size += 1) {
    // A crater of less than about three pixels across would only glitter.
    let seen = saturate(2 - 11 * spot.pixel * often);
    if seen <= 0 { break; }
    // Lava drowned the craters that were there before it. Only what fell later shows on the plains, and that is small.
    let left = mix(1.0, 0.62 * smoothstep(1, 4, f32(size)), plains);
    if left > 0 {
      // No rim is a true circle, so the ground is bent a little before it is asked.
      let one = craters(often * (spot.at + 0.0016 * wide.xyz) + 0.009 * rough.xyz, often, size);
      leans += seen * left * one.xyz;
      bright += seen * mix(left, 1.0, 0.5) * one.w;
    }
    often *= 2.35;
  }
  let paint = mix(ground.high, ground.plain, 0.92 * plains);
  let old = 1 + 0.3 * wide.w + 0.24 * rough.w;
  var skin = matt(paint * max(old, 0.3) * (1 + 0.55 * min(bright, 0)) + ground.dust * max(bright, 0));
  skin.leans = leans;
  return skin;
}
