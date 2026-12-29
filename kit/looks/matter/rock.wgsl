// Broken rock, as it lies about in stones.
//
// The pattern is told in the width of one of its crystals. The recipe says how long that is, in the field `wide`.

// One of the crystals that fill a rock. They have grown until they met.
struct Crystal {
  // The way from its middle to the place, and how far it is to the next one, both in cells.
  out: vec3f,
  edge: f32,
  own: u32,
}

// The crystal that a place lies in, one to each cell of a frame. Some have grown faster than others.
fn crystal_at(place: vec3f) -> Crystal {
  let base = floor(place - 0.5);
  var best = Crystal(vec3f(0), 0, 0);
  var least = 9.0;
  var second = 9.0;
  for (var nth = 0; nth < 8; nth += 1) {
    let cell = base + vec3f(vec3i(nth & 1, (nth >> 1) & 1, nth >> 2));
    let own = corner_seed(vec3i(cell));
    let some = chances(own);
    let out = place - cell - 0.5 - 0.70 * (some - 0.5);
    let far = length(out) - 0.34 * fract(some.x * 13.7 + some.y * 7.9);
    if (far < least) {
      second = least;
      least = far;
      best = Crystal(out, 0, own);
    } else {
      second = min(second, far);
    }
  }
  best.edge = second - least;
  return best;
}

// A stone of rock. `wash` is the colour of the mineral that there is most of. A pale rock has clear quartz and a little black
// mica beside it, and a dark one has more that is black. Some rocks lie in bands. Where a stone has been struck it shows a
// hollow of fresh rock, and dust has stayed in what lies deep.
fn rocky(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let some = chances(speck.own + 77);
  let place = TURNED * (speck.place / speck.each);
  let at = place + 60 * speck.same;
  // How large the stone is, told in crystals. What belongs to the stone and not to its rock is told in this.
  let long = speck.radius / speck.each;
  let whole = place / long + 7 * speck.same;
  let mark = pixel / long;

  let shape = worn_facing(speck, mix(0.035, 0.12, some.x) * speck.radius);
  let broad = crumbling(whole / 0.62, mark / 0.62, 2);
  let fine = crumbling(at / 0.55 + 9, pixel / 0.55, 3);

  // Its bands, and the crystals pressed flat in them.
  let banded = smoothstep(0.45, 0.95, some.y);
  let layers = normalize(speck.same + vec3f(0.02, 0.01, 0.03));
  let level = dot(at, layers) + 0.10 * long * broad.w;
  let bends = hills(at / 0.45 + 3, pixel / 0.45);
  let within = at + layers * level * 1.1 * banded + 0.045 * bends.xyz * 0.45 + 0.006 * fine.xyz;
  let band = hills(vec3f(level / 4.5, 0.4, 0.7) + 11 * speck.same, max(pixel / 4.5, 0.05)).w;

  // One crystal, and in some places a smaller one that has grown between the large.
  var crystal = crystal_at(within);
  var size = 1.0;
  let little = crystal_at(within / 0.36 + 31);
  if (fract(f32(little.own & 1023u) * 0.618) < 0.34) {
    crystal = little;
    size = 0.36;
  }
  let own = chances(crystal.own + 9);
  let shows = smoothstep(1.0, 4.0, size / pixel);
  let near = smoothstep(1.5, 5.0, 0.07 * size / pixel);
  let edge = crystal.edge * size;
  let slant = 2 * own - 1;

  // How much of each mineral there is follows from how pale the rock is, and from the band.
  let pale = smoothstep(0.03, 0.30, dot(stuff.wash, vec3f(0.3, 0.5, 0.2)));
  // A rough rock is of sand that has been pressed together, and nearly all of it is of one colour.
  let of_sand = smoothstep(0.62, 0.72, stuff.rough);
  let black = mix(0.46, 0.11, pale) * (1 + 0.9 * banded * band) * (1 - 0.8 * of_sand);
  let clear = 0.30 * pale * (1 - 0.4 * of_sand);
  let is_black = own.x < black;
  let is_clear = !is_black && own.x > 1 - clear;
  let mean = stuff.wash * (1 - black - clear) + vec3f(0.036, 0.032, 0.028) * black + vec3f(0.40, 0.385, 0.36) * stuff.wash * clear * 1.6;

  // Most crystals split along flat sheets, and across them. Each lies at a slant of its own, so that some of them flash. Where
  // a sheet ends there is a step. Some are twins of many thin layers, which throw the light back in stripes.
  let along = normalize(slant + vec3f(0.01, 0.02, 0.03));
  let aside = normalize(cross(along, slant.yzx + vec3f(0.3, 0.1, 0.2)));
  let inner = crystal.out * size;
  let sheets = dot(inner, along) / 0.085 + 0.30 * fine.w + 0.35 * bends.w;
  let steps = near * (smoothstep(0.0, 0.16, fract(sheets)) - fract(sheets));
  let split = fract(dot(inner, aside) / 0.19 + 0.10 * fine.w);
  let crack = near * smoothstep(0.045, 0.015, abs(split - 0.5)) * smoothstep(-0.05, 0.15, bends.y * 0.3 + 0.4 * fine.w);
  let stripes = near * step(0.5, own.y) * (2 * smoothstep(0.35, 0.65, abs(2 * fract(dot(inner, aside) / 0.048) - 1)) - 1);
  var tint = stuff.wash * mix(0.80, 1.22, own.y) * mix(vec3f(1.05, 0.97, 0.90), vec3f(0.97, 1.0, 1.04), own.z);
  tint *= (1 + 0.20 * fine.w + 0.16 * steps + 0.045 * stripes) * (1 - 0.32 * crack);
  var rough = mix(0.55, 0.36, near) * mix(0.8, 1.2, own.z);
  var tilt = 0.26 * slant + 0.34 * steps * along + 0.05 * stripes * aside + 0.06 * fine.xyz;
  if (is_clear) {
    // Quartz has no sheets. It is broken in shells, and the eye looks down into it.
    let deep = crumbling(within / 0.24 + 5 - 0.10 * speck.eye * TURNED, pixel / 0.24, 2);
    tint = mix(vec3f(0.40, 0.385, 0.36), stuff.wash, 0.35) * mix(0.55, 1.05, saturate(0.5 + 0.9 * deep.w + 0.4 * slant.y));
    rough = 0.16;
    tilt = 0.16 * slant + 0.15 * deep.xyz;
  } else if (is_black) {
    // Mica lies in thin leaves, and shines like metal where they are flat.
    let leaves = dot(inner, along) / 0.022;
    let torn = near * (fract(leaves + fine.w) - 0.5);
    tint = mix(vec3f(0.030, 0.027, 0.024), vec3f(0.115, 0.070, 0.036), own.y * own.y) * (1 + 0.8 * torn);
    rough = 0.24;
    tilt = 0.40 * slant + 0.22 * torn * along + 0.04 * fine.xyz;
  }
  var wash = mix(mean * (1 + 0.5 * banded * band * (0.3 - pale)), tint, shows);
  rough = mix(0.62, rough, shows);
  // Fine dark seams where they meet, and rust that has run out of what is black.
  let seam = shows * (1 - smoothstep(0.0, 0.035 + pixel, edge));
  wash *= 1 - 0.40 * seam;
  let rust = smoothstep(0.05, 0.55, 0.8 * broad.y * 0.4 + 0.5 * fine.w + 0.5 * (some.z - 0.35));
  wash = mix(wash, wash * vec3f(1.02, 0.74, 0.46), 0.42 * rust);

  // Blows have broken pieces off. The hollow that is left is fresh.
  let chip = lying_at(whole / 0.60 + 21 + 0.05 * broad.xyz, 0.34, 0.14, 0.56);
  let fresh = smoothstep(0.0, 0.05, chip.inside + 0.05 * broad.w) * smoothstep(1.5, 5.0, 0.10 / mark);
  var lean = 0.10 * broad.xyz + shows * tilt + 0.55 * fresh * chip.out / chip.radius;
  // Small pits, where a crystal has been lost.
  let pit = lying_at(at / 1.15 + 90, 0.26, 0.08, 0.36);
  let hole = smoothstep(0.0, 0.35, pit.inside) * smoothstep(1.5, 4.0, 0.3 / pixel);
  lean += 0.8 * hole * pit.out / pit.radius;
  wash *= (1 - 0.45 * hole) * (1 + 0.10 * fresh);

  // Dust has settled on what lies flat and in what is hollow, and it is made of small crumbs itself.
  let crumbs = crumbling(whole / 0.045 + 3, mark / 0.045, 2);
  let dust = smoothstep(-0.02, 0.42, 0.50 * broad.w + 0.35 * crumbs.w + 0.35 * hole + 0.35 * seam - 0.45 * fresh + 0.30 * (some.x - 0.6));
  wash = mix(wash, vec3f(0.215, 0.185, 0.150) * (1 + 0.55 * crumbs.w), 0.75 * dust);
  rough = mix(rough, 0.94, dust);
  lean = mix(lean, 0.10 * broad.xyz + 0.14 * crumbs.xyz, 0.7 * dust);
  let facing = normalize(shape - level_with(lean * TURNED, shape));
  return Looked(max(wash, vec3f(0.002)), saturate(rough), facing, 0, 0);
}
