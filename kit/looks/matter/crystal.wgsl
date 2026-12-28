// Crystals that stand by themselves, and what is broken out of a rock.

// Clear crystal with a grey depth, full of fine cracks and veils: quartz, ice.
fn glassy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let sight = speck.sight;
  let eye = speck.eye;
  let pixel = speck.pixel;
  let each = speck.each;
  let same = speck.same;
  var out = plainly;
  // The line of sight goes on inside. What it meets there is seen through the surface, and moves behind it.
  let inward = -eye;
  var veils = 0.0;
  var bright = 0.0;
  for (var nth = 1; nth <= 3; nth += 1) {
    let deep = place + inward * each * 0.11 * f32(nth);
    let cloud = cloudy(deep, each * 0.9, pixel * 2, 0.55);
    veils += smoothstep(0.1, 0.75, cloud.x + 0.35 * cloud.y) / f32(nth);
    bright += pow(saturate(1 - abs(cloud.z * 1.6)), 14.0) / f32(nth);
  }
  let fine = cloudy(place, each * 0.4, pixel, 0.62);
  out.wash = stuff.wash * (0.62 + 0.16 * same.y + 0.42 * veils) + vec3f(0.10, 0.11, 0.12) * bright;
  out.rough = saturate(stuff.rough + 0.10 * fine.x);
  out.facing = normalize(facing + 0.10 * fine + 0.05 * same);
  return out;
}

// Milky crystal that splits along flat steps, and shines all at once when they face the lamp: feldspar.
fn milky(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let pixel = speck.pixel;
  let each = speck.each;
  let same = speck.same;
  var out = plainly;
  let steps = normalize(same + 0.001);
  let level = dot(place, steps) / each;
  let fine = cloudy(place, each * 0.8, pixel, 0.6);
  // Thin streaks of another feldspar run through it, all one way.
  let streaks = smoothstep(0.55, 0.9, sin(34 * level + 4 * fine.x) * 0.5 + 0.5 + 0.25 * fine.y);
  out.wash = stuff.wash * (0.90 + 0.13 * fine.x + 0.10 * same.y) + 0.07 * streaks;
  out.rough = saturate(stuff.rough + 0.12 * fine.z);
  // It breaks along flat steps, so all of a grain shines at one moment.
  let flat = select(-steps, steps, dot(steps, facing) > 0);
  out.facing = normalize(mix(facing, flat, 0.22) + 0.07 * fine);
  return out;
}

// Dark sheets on sheets, like the pages of a book, that flash like metal: mica.
fn flaky(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let pixel = speck.pixel;
  let each = speck.each;
  let same = speck.same;
  var out = plainly;
  let sheets = normalize(same + 0.001);
  let level = dot(place, sheets) / each;
  let fine = cloudy(place, each * 0.7, pixel, 0.6);
  let lines = waves(vec3f(level * 60, 3.0, 7.0)).x * smoothstep(1.0, 3.0, each / 60 / pixel);
  let flat = select(-sheets, sheets, dot(sheets, facing) > 0);
  let on_edge = 1 - abs(dot(sheets, facing));
  out.wash = stuff.wash * (0.85 + 0.35 * lines * on_edge + 0.2 * fine.x);
  out.rough = mix(stuff.rough * 0.7, 0.6, on_edge * 0.6);
  out.facing = normalize(mix(facing, flat, 0.55 * (1 - 0.5 * on_edge)) + 0.05 * fine);
  return out;
}
