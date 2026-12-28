// Soil: crumbs that are made of smaller crumbs, with grains of sand, silt and dust among them.
//
// The pattern is told in thousandths of a metre.

// The colour of a grain of rock in a soil: most are quartz, clear or stained with rust, some are feldspar, and few are dark.
fn colour_of_grain(own: vec3f) -> vec3f {
  var wash = mix(vec3f(0.44, 0.36, 0.27), vec3f(0.74, 0.68, 0.58), own.x);
  wash = select(wash, vec3f(0.58, 0.34, 0.17) * (0.7 + 0.6 * own.x), own.y < 0.24);
  wash = select(wash, vec3f(0.62, 0.40, 0.32), own.y > 0.80);
  return select(wash, vec3f(0.060, 0.054, 0.052), own.y > 0.91);
}

// Ground that is equally steep at every size: hills upon hills, each seven times as fine as the last. The first three
// numbers say how steep it is, and the last how high.
fn crumbling(at: vec3f, pixel: f32, most: u32) -> vec4f {
  var sum = vec4f(0);
  var place = at;
  var size = pixel;
  var grid = mat3x3f(1, 0, 0, 0, 1, 0, 0, 0, 1);
  var high = 1.0;
  for (var octave = 0u; octave < most; octave += 1) {
    if (size > SMALLEST) { break; }
    let one = hills(place, size);
    sum += vec4f(one.xyz * grid, high * one.w);
    place = FINER * place + vec3f(17.3, 5.1, 31.7);
    grid = TURNED * grid;
    size *= OFTEN;
    high *= 0.62;
  }
  return sum;
}

fn earthy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  // Each lump shows another place of the pattern, and lies turned another way.
  let at = TURNED * (speck.place / speck.each) + 30 * speck.same;
  // A lump is round, whatever the flat sides are that it is built from. Only the block in the middle is flat.
  var facing = speck.facing;
  let long = speck.radius / speck.each;
  let is_lump = long < 12;
  if (is_lump && speck.sides.y > 0) { facing = worn_facing(speck, 0.22 * speck.radius); }

  let broad = crumbling(at / 2.6 + 3, pixel / 2.6, 1);
  let fine = crumbling(at / 0.37 + 7, pixel / 0.37, 3);
  let bent = at + 0.10 * broad.xyz + 0.012 * fine.zxy;

  // Humus makes it dark, and rust makes it warm.
  var wash = stuff.wash * (1 + 0.38 * broad.w + 0.24 * speck.same.y);
  wash *= mix(vec3f(0.86, 1.0, 1.13), vec3f(1.09, 0.99, 0.87), saturate(0.5 + 0.4 * broad.x + 0.35 * speck.same.z));
  var rough = stuff.rough;
  var lean = vec3f(0);
  var bare = 0.0;
  var size = 0.92;
  for (var layer = 0; layer < 4 && size > 1.4 * pixel; layer += 1) {
    // What is smaller than a lump of that size shows nothing of it.
    let shows = smoothstep(1.4, 5.0, size / pixel) * smoothstep(0.30, 0.95, long / size);
    if (shows <= 0) {
      size *= 0.28;
      continue;
    }
    var lies = lying_at(bent / size + 60 * f32(layer + 1), 1.0, 0.24, 0.94);
    let own = chances(lies.own + 9);
    // Some of the lumps are grains of rock. The smaller they are, the more of them lie bare.
    let is_grain = own.z < 0.05 + 0.05 * f32(layer);
    if (is_grain) { lies = with_sides(lies); }
    let round = lies.out * TURNED / lies.radius;
    let high = smoothstep(-0.12, 0.55, lies.inside);
    // The largest are the softest to see, because clay and dust have filled the gaps between them.
    let deep = select(1.0, 0.62, layer == 0);
    var dim = (1 + deep * mix(-0.58, 0.36, high)) * (1 + 0.42 * (own.x - 0.5));
    lean = mix(lean, lean * 0.7, shows) + shows * mix(0.35, 0.60, deep) * (round - facing * dot(round, facing));
    if (is_grain) {
      let some = chances(lies.own + 21);
      // Clay and humus stick to it, but for where it has been rubbed bare.
      let clean = shows * smoothstep(0.02, 0.10, lies.inside) * smoothstep(-0.35, 0.25, fine.w + 0.9 * (some.z - 0.35));
      wash = mix(wash, colour_of_grain(some), clean);
      rough = mix(rough, 0.30 + 0.25 * some.x, clean);
      dim = mix(dim, 1.0, 0.6 * clean);
      bare = max(bare * (1 - shows), clean);
    } else {
      bare *= 1 - 0.7 * shows;
    }
    wash *= mix(1.0, dim, shows);
    size *= 0.28;
  }
  let dusty = 1 - bare;
  wash *= 1 + 0.36 * dusty * fine.w;
  facing = normalize(facing + lean - (0.12 * broad.xyz + 0.17 * dusty * fine.xyz) * TURNED);
  return Looked(max(wash, vec3f(0.002)), saturate(rough), facing, 0, 0);
}

// A root: pale and a little waxy, brown where its skin has aged, with crumbs of soil that hold on to it.
fn rooty(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let broad = crumbling(at / 1.7 + 3, pixel / 1.7, 1);
  let fine = crumbling(at / 0.11 + 7, pixel / 0.11, 2);
  var wash = stuff.wash * (1 + 0.16 * broad.w + 0.20 * fine.w);
  wash = mix(wash, wash * vec3f(0.62, 0.44, 0.27), smoothstep(-0.05, 0.55, broad.w + 0.3 * fine.w));
  var rough = stuff.rough;
  var lean = 0.10 * fine.xyz;
  let size = 0.085;
  let shows = smoothstep(1.2, 4.0, 0.5 * size / pixel);
  if (shows > 0) {
    let lies = lying_at(TURNED * at / size + 0.10 * fine.xyz, 0.42, 0.14, 0.62);
    let clings = shows * smoothstep(0.0, 0.18, lies.inside) * smoothstep(-0.30, 0.10, broad.y * 0.4 + fine.w * 0.5);
    let own = chances(lies.own + 9);
    wash = mix(wash, select(vec3f(0.155, 0.090, 0.050), colour_of_grain(own.zxy), own.x > 0.82) * (1 + 0.5 * fine.w), clings);
    rough = mix(rough, 0.85, clings);
    lean -= clings * 0.8 * (lies.out * TURNED / lies.radius);
  }
  let facing = normalize(speck.facing - (lean - speck.facing * dot(lean, speck.facing)));
  return Looked(max(wash, vec3f(0.002)), rough, facing, 0, 0);
}
