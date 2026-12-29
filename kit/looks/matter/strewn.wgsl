// Stones that lie loose, worn round or broken, each of a rock of its own.
//
// These patterns are told in thousandths of a metre.

// Which way a solid with flat sides faces where its edges have been worn round, over so wide a strip.
fn worn_facing(speck: Speck, wide: f32) -> vec3f {
  if (speck.goes_on) { return speck.facing; }
  let start = speck.place - speck.middle;
  var sum = vec3f(0);
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    sum += flat.xyz * exp(-(flat.w - dot(start, flat.xyz)) / wide);
  }
  return normalize(select(speck.facing, sum, speck.sides.y > 0u));
}

// A stone. Its rock has grains of a size of its own. Some rocks lie in bands, some have a white vein, and dust sticks to all.
fn stony(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each + 40 * speck.same;
  let some = chances(speck.own + 77);
  let coarse = mix(0.28, 1.00, some.x * some.x);
  let banded = smoothstep(0.50, 0.90, some.y);
  let mixed = mix(0.45, 1.00, some.z);

  var facing = worn_facing(speck, 0.10 * speck.radius);
  let broad = crumbling(at / 3.3 + 5, pixel / 3.3, 1);
  let fine = crumbling(at / 0.42 + 9, pixel / 0.42, 3);

  // The grains of the rock, pressed flat where it lies in bands.
  let layers = normalize(speck.same + vec3f(0.02, 0.01, 0.03));
  let level = dot(at, layers) + 0.16 * broad.w;
  let pressed = TURNED * (at + layers * level * 2.4 * banded) + 0.02 * fine.xyz;
  let grain = mud(pressed / coarse, pixel / coarse);
  let small = mud(pressed.yzx / (0.34 * coarse) + 3, pixel / (0.34 * coarse));
  let shows = smoothstep(1.0, 4.0, coarse / pixel);
  let shows_small = smoothstep(1.0, 4.0, 0.34 * coarse / pixel);
  let own = fract(grain.z * 7.31);
  var tone = mix(0.86, 1.22, grain.z);
  tone = select(tone, 0.24, own < 0.17);
  tone = select(tone, 1.75, own > 0.80);
  tone = mix(1.0, tone, mixed * shows) * (1 + 0.24 * mixed * shows_small * (small.z - 0.5));
  var wash = stuff.wash * tone * (1 + 0.16 * broad.w + 0.16 * fine.w);
  // Its bands, and the vein.
  let band = hills(vec3f(level / 1.15, 0.4, 0.7) + 11 * speck.same, max(pixel / 1.15, 0.05));
  wash *= 1 + 0.62 * banded * band.w;
  let vein = dot(at, normalize(speck.same.zxy + vec3f(0.01, 0.03, 0.02))) + 0.35 * broad.w + 0.05 * fine.w;
  let in_vein = step(0.70, fract(some.y * 5.7)) * (1 - smoothstep(0.16, 0.16 + max(0.05, pixel), abs(fract(vein / 7.3) - 0.5) * 7.3));
  wash = mix(wash, vec3f(0.70, 0.66, 0.58) * (1 + 0.2 * fine.w), 0.85 * in_vein);
  var rough = saturate(stuff.rough + 0.14 * fine.w + 0.10 * (own - 0.5));

  // Each grain is broken at a slant of its own, so that some of them flash.
  let slant = 2 * chances(u32(grain.z * 4096) + 7) - 1;
  var bumps = 0.16 * mixed * shows * slant + 0.05 * broad.xyz + 0.075 * fine.xyz;
  // Small pits, where a grain has been lost.
  let pit = lying_at(TURNED * at / 0.62 + 90, 0.30, 0.08, 0.34);
  let hole = smoothstep(0.0, 0.35, pit.inside) * smoothstep(1.5, 4.0, 0.22 / pixel);
  wash *= 1 - 0.42 * hole;
  bumps += 0.75 * hole * (pit.out * TURNED / pit.radius);

  // Dust and clay stick to it in patches, most of all in what is hollow.
  let dust = smoothstep(-0.08, 0.36, 0.55 * broad.w + 0.50 * fine.w + 0.30 * hole + 0.18 * speck.same.y);
  wash = mix(wash, vec3f(0.225, 0.155, 0.100) * (1 + 0.5 * fine.w), 0.72 * dust);
  rough = mix(rough, 0.94, dust);
  facing = normalize(facing - (bumps - facing * dot(bumps, facing)));
  return Looked(max(wash, vec3f(0.002)), rough, facing, 0, 0);
}
