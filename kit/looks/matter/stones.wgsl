// What people build with that is made of stones: poured concrete, the asphalt of a road, and stone cut out of a quarry.
//
// These patterns are told in thousandths of a metre. The recipe says how long one of them is, in the field `wide`.

// The one of many stones that a place belongs to, one to each cell of a frame. They are packed so close that each has flat
// sides toward those beside it, `gap` apart. `inside` is how far it is to the nearest such side, in shares of the radius.
fn packed_at(place: vec3f, least: f32, most: f32, gap: f32) -> Lying {
  let base = floor(place - 0.5);
  var best = Lying(vec3f(1), 1, 0, 0);
  var beside = vec3f(9);
  var first = 1e9;
  var second = 1e9;
  for (var nth = 0; nth < 8; nth += 1) {
    let cell = base + vec3f(vec3i(nth & 1, (nth >> 1) & 1, nth >> 2));
    let own = corner_seed(vec3i(cell));
    let some = chances(own);
    let radius = mix(least, most, fract(some.x * 13.7 + some.y * 7.9));
    let out = place - cell - 0.5 - 0.74 * (some - 0.5);
    let far = dot(out, out) - radius * radius;
    if (far < first) {
      second = first;
      beside = best.out;
      first = far;
      best = Lying(out, radius, 0, own);
    } else if (far < second) {
      second = far;
      beside = out;
    }
  }
  best.inside = ((second - first) / (2 * length(beside - best.out)) - gap) / best.radius;
  return best;
}

// The same as `lying_at`, asked aslant. The way from its middle is told along the axes of the piece.
fn aslant_at(place: vec3f, often: f32, least: f32, most: f32) -> Lying {
  var lies = lying_at(place, often, least, most);
  lies.out = lies.out * TURNED;
  return lies;
}

// How a rock looks where it has been cut through.
struct Rock {
  wash: vec3f,
  rough: f32,
  tilt: vec3f,
}

const PALE_LIME = 0u;
const SPECKLED_GRANITE = 1u;
const DARK_TRAP = 2u;
const MILKY_QUARTZ = 3u;
const BROWN_SANDSTONE = 4u;

// One stone of a kind of rock. `inside` is how deep the place lies in it. Weather has stained the rims of some.
fn rock_of(kind: u32, seed: u32, at: vec3f, pixel: f32, inside: f32) -> Rock {
  let own = chances(seed + 5);
  let moved = TURNED * at + 30 * own;
  let veil = crumbling(moved / 2.6, pixel / 2.6, 3);
  var coarse = mix(0.7, 1.15, own.z);
  if (kind == PALE_LIME) { coarse = 0.50; }
  if (kind == DARK_TRAP) { coarse = 0.42; }
  if (kind == MILKY_QUARTZ) { coarse = 1.90; }
  if (kind == BROWN_SANDSTONE) { coarse = 0.34; }
  let grain = mud((moved + 0.10 * coarse * veil.xyz) / coarse, pixel / coarse);
  let shows = smoothstep(1.2, 4.0, coarse / pixel);
  let share = fract(grain.z * 7.31);
  let slant = sin(TURN * grain.z * vec3f(3, 4, 5) + vec3f(0, 1, 2));
  let seam = 1 - smoothstep(0.0, 0.07 + pixel / coarse, grain.x);
  var rock = Rock(vec3f(0.5), 0.42, vec3f(0));
  switch kind {
    case PALE_LIME: {
      // Lime mud with small shells in it, and thin clear veins.
      let vein = 1 - smoothstep(0.012, 0.012 + max(0.022, 1.2 * pixel / 2.6), abs(veil.w + 0.22 * (own.x - 0.5)));
      rock.wash = mix(vec3f(0.47, 0.42, 0.34), vec3f(0.66, 0.62, 0.55), own.y) * (1 + 0.20 * veil.w);
      rock.wash *= 1 + shows * 0.26 * (share - 0.5);
      rock.wash = mix(rock.wash, vec3f(0.78, 0.75, 0.68), 0.55 * vein * step(0.45, own.z));
      rock.rough = 0.46;
      rock.tilt = 0.04 * shows * slant;
    }
    case SPECKLED_GRANITE: {
      var tint = mix(vec3f(0.60, 0.56, 0.50), vec3f(0.55, 0.445, 0.38), step(0.55, own.x));
      tint = select(tint, vec3f(0.70, 0.67, 0.61), share > 0.72);
      tint = select(tint, vec3f(0.30, 0.29, 0.275) * (1 + 0.5 * veil.w), share < 0.42);
      tint = select(tint, vec3f(0.045, 0.040, 0.037), share < 0.17);
      rock.wash = mix(vec3f(0.44, 0.405, 0.365), tint * (1 + 0.18 * veil.w) * (1 - 0.30 * seam), shows);
      rock.rough = mix(0.45, select(0.38, 0.22, share < 0.42), shows);
      rock.tilt = 0.11 * shows * slant;
    }
    case DARK_TRAP: {
      // A dark ground with fine pale needles.
      let needle = smoothstep(0.66, 0.74, share) * shows;
      rock.wash = mix(vec3f(0.060, 0.064, 0.062), vec3f(0.115, 0.118, 0.110), own.y) * (1 + 0.35 * veil.w);
      rock.wash = mix(rock.wash, vec3f(0.24, 0.245, 0.225), 0.62 * needle);
      rock.rough = 0.34;
      rock.tilt = 0.07 * shows * slant;
    }
    case MILKY_QUARTZ: {
      let clear = smoothstep(-0.05, 0.55, veil.w + 0.8 * (own.y - 0.5));
      rock.wash = mix(vec3f(0.80, 0.775, 0.72), vec3f(0.50, 0.485, 0.45), clear) * (1 - 0.16 * shows * seam);
      let rusty = smoothstep(0.30, 0.0, inside + 0.10 * veil.w) * step(0.5, own.z);
      rock.wash = mix(rock.wash, vec3f(0.55, 0.40, 0.25), 0.42 * rusty);
      rock.rough = 0.24;
      rock.tilt = 0.05 * slant * shows + 0.03 * veil.xyz;
    }
    default: {
      rock.wash = mix(vec3f(0.235, 0.150, 0.110), vec3f(0.36, 0.265, 0.19), own.y) * (1 + 0.22 * veil.w);
      rock.wash *= 1 + shows * 0.75 * (share - 0.5);
      rock.rough = 0.56;
      rock.tilt = 0.06 * shows * slant;
    }
  }
  let rind = smoothstep(0.26, 0.05, inside + 0.10 * veil.w) * step(0.60, own.x);
  rock.wash = mix(rock.wash, rock.wash * vec3f(0.80, 0.66, 0.52), 0.55 * rind);
  return rock;
}

// The colour of a grain of sand: clear and pale, stained with rust, or dark.
fn sand_of(own: vec3f) -> vec3f {
  var wash = mix(vec3f(0.36, 0.33, 0.285), vec3f(0.62, 0.58, 0.51), own.x);
  wash = select(wash, vec3f(0.40, 0.285, 0.185) * (0.7 + 0.6 * own.x), own.y < 0.20);
  wash = select(wash, vec3f(0.11, 0.105, 0.10), own.y > 0.86);
  return wash;
}

// Concrete: stones and sand of many sizes in cement, with round bubbles of air. The outer face was cast against a board, so
// a skin of cement lies over all of it. The other sides have been sawn, and there the stones are cut through.
fn poured(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let slanted = TURNED * at;
  let skin = smoothstep(0.72, 0.95, speck.facing.z);
  let fine = crumbling(slanted / 0.62 + 7, pixel / 0.62, 2);
  let broad = hills_on_hills(slanted / 7.7 + 3, pixel / 7.7, 2, 0.45);
  // Which way the ground leans, along the axes of the piece.
  let leans = broad.xyz * TURNED;
  let leans_finely = fine.xyz * TURNED;

  var wash = vec3f(0);
  var rough = stuff.rough;
  var lean = vec3f(0);
  if (skin < 1) {
    // The cement between the stones, with the finest of the sand in it.
    let dust = mud(slanted / 0.40 + 0.10 * fine.xyz, pixel / 0.40);
    let own_dust = fract(dust.z * 7.31);
    let shows_dust = smoothstep(1.2, 4.0, 0.40 / pixel);
    var inner = stuff.wash * (0.86 + 0.16 * broad.w + 0.20 * fine.w);
    let grit = smoothstep(0.60, 0.66, own_dust) * smoothstep(0.05, 0.16, dust.x);
    inner = mix(inner, sand_of(fract(own_dust * vec3f(23.1, 41.7, 9.3))), mix(0.20, 0.62 * grit, shows_dust));
    var inner_rough = 0.80;
    var inner_lean = 0.09 * leans_finely;
    let deep = select(under_face(speck) / speck.each, 9.0, speck.goes_on);
    var bare = 1.0;

    // Stones of three sizes. The large ones came first, and the smaller lie in what room is left. None of them comes quite
    // up to the board.
    var size = 12.5;
    var taken = -1.0;
    for (var layer = 0; layer < 3; layer += 1) {
      let shows = smoothstep(1.0, 3.0, 0.5 * size / pixel);
      if (shows <= 0) { break; }
      let bent = 60 * f32(layer + 1) + 0.055 * broad.xyz * f32(layer == 0) + 0.018 * fine.xyz;
      let sizes = select(vec3f(0.36, 0.86, 0.030), vec3f(0.26, 0.74, 0.060), layer == 2);
      let ball = packed_at(slanted / size + bent, sizes.x, sizes.y, sizes.z);
      let flat = with_sides(ball);
      let own = chances(ball.own + 9);
      var inside = min(flat.inside, ball.inside) * ball.radius * size;
      inside = min(inside, 0.9 * (deep - 0.35 - 1.1 * own.x * own.x));
      inside = min(inside, -taken - 0.05 * size);
      let here = smoothstep(-0.5 * pixel, max(0.9 * pixel, 0.03), inside) * shows;
      if (here > 0) {
        var kind = PALE_LIME;
        if (own.y > 0.30) { kind = SPECKLED_GRANITE; }
        if (own.y > 0.56) { kind = DARK_TRAP; }
        if (own.y > 0.76) { kind = MILKY_QUARTZ; }
        if (own.y > 0.89) { kind = BROWN_SANDSTONE; }
        var rock = Rock(sand_of(own), 0.30, 0.12 * (own.zxy - 0.5));
        if (layer < 2) { rock = rock_of(kind, ball.own, at, pixel, inside / (ball.radius * size)); }
        inner = mix(inner, rock.wash, here);
        inner_rough = mix(inner_rough, rock.rough, here);
        inner_lean = mix(inner_lean, rock.tilt, here);
        bare *= 1 - here;
      }
      // A fine dark line runs round each, where the cement has drawn back.
      let line = smoothstep(-0.10 - pixel, -0.02, inside) * (1 - smoothstep(-0.01, 0.05 + pixel, inside));
      inner *= 1 - 0.34 * line * shows * smoothstep(0.02, 0.10, 0.10 / (pixel + 0.02));
      if (here >= 1) { break; }
      taken = max(taken, inside);
      size *= select(0.32, 0.31, layer == 1);
    }

    // Air has left round bubbles in the cement, large ones by chance, and many small.
    if (bare > 0) {
      for (var layer = 0; layer < 2; layer += 1) {
        let wide = select(2.3, 0.50, layer == 1);
        let shows = smoothstep(0.8, 2.4, 0.20 * wide / pixel);
        if (shows <= 0) { break; }
        let lies = aslant_at(slanted / wide + 160 * f32(layer + 1), 0.62, 0.05, 0.36);
        let hole = hole_at(lies, speck.facing, speck.eye, speck.lamp, max(0.10, 1.2 * pixel / (wide * lies.radius)));
        let share = hole.share * shows * bare;
        inner = mix(inner, stuff.wash * 0.95 * hole.open, share);
        inner_rough = mix(inner_rough, 0.88, share);
        inner_lean = mix(inner_lean, speck.facing - hole.faces, share);
      }
    }
    wash = inner;
    rough = inner_rough;
    lean = inner_lean;
  }
  if (skin > 0) {
    // The skin: smooth and cloudy, lighter where lime has come out, and darker where water has stood.
    let clouds = hills_on_hills(slanted.yzx / 83 + 5, pixel / 83, 2, 0.75);
    let hue = hills(slanted.zxy / 27 + 13, pixel / 27).w;
    var outer = stuff.wash * (1.0 + 0.27 * clouds.w + 0.24 * broad.w + 0.09 * fine.w);
    outer *= mix(vec3f(1.018, 1.0, 0.972), vec3f(0.988, 1.0, 1.008), saturate(0.5 + 1.2 * hue));
    let bloom = smoothstep(0.12, 0.62, clouds.w + 0.35 * broad.w);
    let grit = mud(slanted / 0.55 + 0.10 * fine.xyz, pixel / 0.55);
    outer *= 1 + 0.15 * (grit.z - 0.5) * smoothstep(1.0, 3.5, 0.55 / pixel);
    outer = mix(outer, stuff.wash * 1.20 + 0.02, 0.45 * bloom);
    // Where the skin has worn, the sand under it looks out.
    let worn = smoothstep(-0.12, 0.42, broad.w - 0.40 * clouds.w + 0.25 * fine.w);
    var outer_rough = stuff.rough - 0.14 * smoothstep(0.1, -0.4, clouds.w + 0.4 * broad.w);
    var outer_lean = 0.012 * leans + mix(0.004, 0.021, worn) * leans_finely;

    let shows_sand = smoothstep(1.0, 3.0, 0.45 / pixel);
    if (worn > 0 && shows_sand > 0) {
      let grain = with_sides(aslant_at(slanted / 0.92 + 80, 0.90, 0.16, 0.56));
      let here = smoothstep(0.0, max(0.16, 1.5 * pixel / 0.3), grain.inside) * shows_sand * worn;
      outer = mix(outer * (1 - 0.12 * worn), sand_of(chances(grain.own + 5)), 0.80 * here);
      outer_rough = mix(outer_rough, 0.36, here);
      outer_lean -= 0.30 * here * (1 - smoothstep(0.0, 0.5, grain.inside)) * grain.out / grain.radius;
    }

    // Hairlines, that wander, begin and end.
    let way = hills(slanted / 17 + 21, 0.02).w + 0.012 * fine.w + 0.03 * broad.w;
    let thin = max(0.0036, 0.9 * pixel / 17);
    let ends = smoothstep(-0.12, 0.10, hills(slanted / 9.5 + 51, 0.05).w);
    outer *= 1 - 0.74 * (1 - smoothstep(0.25 * thin, thin, abs(way))) * ends * min(1.0, 0.0036 / thin);

    // Round holes that air has left against the board, few of them large and many small.
    for (var layer = 0; layer < 2; layer += 1) {
      let wide = select(9.0, 2.9, layer == 1);
      let shows = smoothstep(0.6, 2.0, 0.16 * wide / pixel);
      if (shows <= 0) { continue; }
      let many = select(vec2f(0.95, 0.24), vec2f(0.80, 0.30), layer == 1);
      let lies = aslant_at(slanted / wide + 0.006 * fine.xyz + 240 * f32(layer + 1), many.x, 0.03, many.y);
      let hole = hole_at(lies, speck.facing, speck.eye, speck.lamp, max(0.08, 1.2 * pixel / (wide * lies.radius)));
      let share = hole.share * shows;
      outer = mix(outer, stuff.wash * 0.92 * hole.open * (1 + 0.3 * fine.w), share);
      outer_rough = mix(outer_rough, 0.92, share);
      outer_lean = mix(outer_lean, speck.facing - hole.faces, share);
    }
    wash = mix(wash, outer, skin);
    rough = mix(rough, outer_rough, skin);
    lean = mix(lean, outer_lean, skin);
  }
  return Looked(max(wash, vec3f(0.002)), saturate(rough), normalize(speck.facing - lean), 0, 0);
}

// One of the broken stones of a road. `inside` is how deep the place lies in it, in thousandths of a metre.
fn road_stone_at(at: vec3f, wide: f32, bent: vec3f) -> Lying {
  var ball = packed_at(TURNED * at / wide + 60 + bent, 0.24, 0.92, 0.024);
  let flat = with_sides(ball);
  ball.inside = min(flat.inside, ball.inside) * ball.radius * wide;
  ball.out = ball.out * TURNED;
  return ball;
}

// The asphalt of a road: broken stones, each in a film of black bitumen, with sand and air between them. On the outer face
// wheels have worn the film off the tops of the stones, and what lies between them is lower. The eye looks down on that past
// the flanks of the stones. The other sides have been sawn.
fn paved(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let slanted = TURNED * at;
  let outer = smoothstep(0.72, 0.95, speck.facing.z);
  let fine = crumbling(slanted / 0.50 + 7, pixel / 0.50, 2);
  let broad = hills_on_hills(slanted / 9.3 + 3, pixel / 9.3, 2, 0.45);
  let leans = broad.xyz * TURNED;
  let leans_finely = fine.xyz * TURNED;
  let bent = 0.036 * broad.xyz + 0.005 * fine.xyz;
  // From afar a road is one grey, and its stones stand out of that less.
  let afar = outer * smoothstep(0.10, 0.45, pixel);
  let wide = 9.4;
  let shows = smoothstep(0.8, 3.0, 0.30 * wide / pixel);

  let top = road_stone_at(at, wide, bent);
  let on_top = smoothstep(-0.5 * pixel, max(0.9 * pixel, 0.05), top.inside) * shows;
  let film = stuff.wash * vec3f(0.27, 0.255, 0.24);

  // What lies between the large stones.
  var wash = stuff.wash * 0.55;
  var rough = 0.85;
  var lean = vec3f(0);
  if (on_top < 1) {
    // The way down into the gap, until it meets the flank of a stone.
    let near = smoothstep(1.0, 3.0, 0.8 / pixel) * outer;
    let down = -speck.eye / max(dot(speck.eye, speck.facing), 0.35);
    let bed = max(0.75 + 0.75 * broad.w + 0.35 * fine.w, 0.10) * near;
    var deep = bed;
    var flank = 0.0;
    var other = top;
    if (near > 0) {
      var before = top.inside;
      var last = 0.0;
      for (var nth = 1; nth <= 2; nth += 1) {
        let here = bed * f32(nth) / 2;
        let next = road_stone_at(at + down * here, wide, bent);
        if (next.inside > 0) {
          deep = mix(last, here, saturate(before / min(before - next.inside, -1e-4)));
          flank = 1;
          other = next;
          break;
        }
        before = next.inside;
        last = here;
      }
    }
    let there = at + down * deep;

    // Small stones and sand, black with bitumen but for where they have been rubbed.
    var ground = film * mix(1.15, 1.75, afar) * (1 + 0.7 * fine.w + 0.4 * broad.w);
    var ground_rough = 0.62 + 0.25 * fine.w;
    var ground_lean = 0.16 * leans_finely + 0.05 * leans;
    var taken = -1.0;
    var size = 3.1;
    for (var layer = 0; layer < 2; layer += 1) {
      let tells = smoothstep(0.8, 2.6, 0.34 * size / pixel);
      if (tells <= 0) {
        ground = mix(ground, stuff.wash * 0.8, 0.35);
        break;
      }
      let ball = packed_at(TURNED * there / size + 60 * f32(layer + 2) + 0.03 * fine.xyz, 0.30, 0.82, 0.05);
      let flat = with_sides(ball);
      var inside = min(flat.inside, ball.inside) * ball.radius * size;
      inside = min(inside, -taken - 0.06 * size);
      let own = chances(ball.own + 9);
      let here = smoothstep(-0.5 * pixel, max(pixel, 0.10 * size), inside) * tells;
      if (here > 0) {
        let round = ball.out * TURNED / ball.radius;
        let high = smoothstep(0.02, 0.16, inside / size);
        let rubbed = high * smoothstep(-0.25, 0.35, fine.w + broad.w + 1.4 * (own.y - 0.42));
        var clean = mix(stuff.wash * mix(1.0, 2.5, own.x), sand_of(own.zxy), select(0.25, 0.60, layer == 1));
        clean *= 1 + 0.25 * fine.w;
        ground = mix(ground, mix(film * (1.35 + 0.8 * fine.w), clean, mix(0.92, 0.80 * rubbed, outer)), here);
        ground_rough = mix(ground_rough, mix(0.40, 0.55, rubbed), here);
        let stone_lean = 0.10 * leans_finely + 0.12 * (own - 0.5) - 0.50 * outer * level_with(round, speck.facing);
        ground_lean = mix(ground_lean, stone_lean, here);
      }
      if (here >= 1) { break; }
      taken = max(taken, inside);
      size = 0.95;
    }
    // Dust of the road has settled in it.
    let dust = outer * smoothstep(-0.05, 0.45, 0.8 * broad.w + 0.5 * fine.w);
    ground = mix(ground, stuff.wash * vec3f(1.06, 1.0, 0.92) * (1 + 0.4 * fine.w), 0.30 * dust);
    ground_rough = mix(ground_rough, 0.95, dust);
    if (flank > 0) {
      let round = normalize(other.out);
      let side = normalize(round - speck.facing * min(dot(round, speck.facing), 0.0));
      ground = film * (1.5 + 1.2 * fine.w) + stuff.wash * 0.5 * smoothstep(0.5, 0.0, deep);
      ground_rough = 0.46;
      ground_lean = speck.facing - side + 0.10 * leans_finely;
    }
    // The stones round it keep the light away. Toward the lamp one of them may stand right before it.
    if (near > 0) {
      let toward = speck.lamp * deep / max(dot(speck.lamp, speck.facing), 0.30);
      let hides = road_stone_at(there + 0.55 * toward, wide, bent).inside;
      let dark = (1 - 0.72 * smoothstep(-0.25, 0.25, hides) * smoothstep(0.05, 0.45, deep)) / (1 + 0.55 * deep * deep);
      ground *= mix(1.0, dark, near);
    }

    // Air has stayed between the stones where bitumen did not fill all, most of it seen on the sides that have been cut.
    let mouth = smoothstep(1.0, 3.0, 0.9 / pixel);
    if (mouth > 0) {
      let gap = aslant_at((slanted + 0.27 * fine.xyz) / 4.1 + 160, 0.62, 0.05, 0.34);
      let hole = hole_at(gap, speck.facing, speck.eye, speck.lamp, max(0.10, 1.2 * pixel / (4.1 * gap.radius)));
      let share = hole.share * mouth;
      ground = mix(ground, film * 0.8 * hole.open, share);
      ground_rough = mix(ground_rough, 0.50, share);
      ground_lean = mix(ground_lean, speck.facing - hole.faces + 0.15 * leans_finely, share);
    }
    wash = ground;
    rough = ground_rough;
    lean = ground_lean;
  }

  if (on_top > 0) {
    let own = chances(top.own + 9);
    let kind = select(select(DARK_TRAP, SPECKLED_GRANITE, own.y > 0.58), PALE_LIME, own.y > 0.90);
    let rock = rock_of(kind, top.own, at, pixel, top.inside / (top.radius * wide));
    // On the sides they are cut across, and shine.
    var cut = rock.wash * 0.92;
    var cut_rough = rock.rough * 0.86;
    var cut_lean = rock.tilt;
    // The tops have been rubbed pale and smooth, and dust fills what is hollow in them. Some film is left toward their rims.
    var usual = vec4f(0.095, 0.099, 0.095, 1.45);
    if (kind == SPECKLED_GRANITE) { usual = vec4f(0.43, 0.40, 0.36, 1.90); }
    if (kind == PALE_LIME) { usual = vec4f(0.56, 0.52, 0.45, 2.10); }
    let tone = stuff.wash * usual.w * mix(0.62, 1.28, own.x) * mix(1.0, 0.86, afar);
    var bare = tone * mix(vec3f(1), rock.wash / usual.rgb, 0.62) * (1 + 0.22 * fine.w + 0.10 * broad.w);
    let left = smoothstep(0.75, 0.05, top.inside + 0.40 * fine.w + 0.80 * broad.w + 2.6 * (own.z - 0.34));
    bare = mix(bare, film * (1.6 + 1.2 * fine.w), 0.88 * left);
    let round = normalize(top.out);
    let rim = 1 - smoothstep(0.0, 0.70, top.inside);
    let shoulder = 0.62 * rim * rim * level_with(round, speck.facing);
    let bare_lean = 0.09 * (2 * own - 1) + 0.045 * leans_finely + 0.03 * leans + rock.tilt - shoulder;
    wash = mix(wash, mix(cut, bare, outer), on_top);
    rough = mix(rough, mix(cut_rough, mix(0.50, 0.42, left) + 0.12 * fine.w, outer), on_top);
    lean = mix(lean, mix(cut_lean, bare_lean, outer), on_top);
  }
  wash *= 1 + outer * 0.16 * hills(slanted.yzx / 83 + 5, pixel / 83).w;
  return Looked(max(wash, vec3f(0.002)), saturate(rough), normalize(speck.facing - lean), 0, 0);
}

// Stone cut out of a quarry: grains packed close, with pieces of what lived in the sea among them, and clear crystals
// between that catch the light. It lies in faint layers. The outer face has weathered:
// the grains stand out, there are pits, and a dusky crust sits in what is low. The other sides have been sawn.
fn hewn(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let slanted = TURNED * at;
  let old = smoothstep(0.72, 0.95, speck.facing.z);
  let fine = crumbling(slanted / 0.34 + 7, pixel / 0.34, 2);
  let broad = hills_on_hills(slanted / 5.7 + 3, pixel / 5.7, 2, 0.5);
  let leans = broad.xyz * TURNED;
  let leans_finely = fine.xyz * TURNED;

  // Its layers lie level, one paler and one duskier than the next.
  let level = at.y + 0.09 * at.x + 0.05 * at.z + 0.55 * broad.w;
  let layers = hills_on_hills(TURNED[0] * level / 6.1 + TURNED[1] * at.x / 70 + 2, pixel / 6.1, 1, 0.5).w;
  let clouds = hills(slanted.yzx / 47 + 5, pixel / 47);
  let hue = mix(vec3f(1.03, 1.0, 0.95), vec3f(0.98, 1.0, 1.02), saturate(0.5 + 0.27 * clouds.x + 0.5 * layers));
  let whole = stuff.wash * hue * (1 + 0.13 * layers + 0.12 * clouds.w);

  // A pale stone is of what lived in a sea. A dark one is of sand, with rust round its grains.
  let lived = smoothstep(0.07, 0.26, dot(stuff.wash, vec3f(0.3, 0.6, 0.1)));

  // The clear crystals between the grains.
  let facet = mud(slanted / 0.23 + 0.08 * fine.xyz, pixel / 0.23);
  let shows_facet = smoothstep(1.2, 4.0, 0.23 / pixel);
  let slant = shows_facet * sin(TURN * facet.z * vec3f(3, 4, 5) + vec3f(0, 1, 2));
  var wash = whole * (0.70 + 0.34 * shows_facet * (facet.z - 0.5) + 0.12 * fine.w);
  var rough = 0.34;
  var lean = 0.17 * slant + 0.03 * leans_finely;
  var seam = 1.0;

  let size = 0.82;
  let shows = smoothstep(0.9, 3.2, 0.5 * size / pixel);
  if (shows > 0) {
    let ball = packed_at(slanted / size + 0.030 * fine.xyz, 0.22, 0.86, 0.034);
    let own = chances(ball.own + 9);
    let is_round = own.y > 1 - 0.64 * lived;
    let far = length(ball.out) / ball.radius;
    var inside = min(ball.inside, 0.92 - far);
    if (!is_round) { inside = min(ball.inside, with_sides(ball).inside); }
    let edge = pixel / (size * ball.radius);
    let here = smoothstep(-0.5 * edge, max(1.2 * edge, 0.09), inside);
    let of_sand = mix(vec3f(0.62, 0.60, 0.60), vec3f(1.62, 1.75, 1.80), own.x * own.x);
    var tone = mix(of_sand, vec3f(mix(0.90, 1.19, own.x)), lived) * (1 + 0.16 * fine.w);
    if (is_round) {
      // A thin coat of a few shells lies round it.
      let rings = sin(TURN * far * ball.radius * size / 0.040 + 2 * fine.w) * smoothstep(1.5, 4.0, 0.040 / pixel);
      tone *= 1 + smoothstep(0.70, 0.76, far) * (0.10 + 0.10 * rings);
      if (own.y > 0.80) {
        // A small shell that has grown in a coil, room by room.
        let lies = normalize(own.zxy - 0.5 + vec3f(0.01, 0.02, 0.03));
        let right = normalize(cross(lies, vec3f(0.3, 0.5, 0.8)));
        let angle = atan2(dot(ball.out, cross(lies, right)), dot(ball.out, right)) / TURN;
        let coil = abs(fract(1.35 * log2(far + 0.06) - angle) - 0.5);
        let rooms = abs(fract(9 * angle + 0.7 * far) - 0.5);
        let walls = max(smoothstep(0.17, 0.07, coil), smoothstep(0.13, 0.05, rooms) * smoothstep(0.12, 0.30, far));
        tone *= 1.10 - 0.36 * walls * smoothstep(1.0, 3.0, 0.07 / pixel);
      }
    }
    let round = ball.out * TURNED / ball.radius;
    let rim = 1 - smoothstep(0.0, 0.55, inside);
    seam = 1 - here;
    tone *= mix(vec3f(1.045, 1.0, 0.93), vec3f(0.965, 1.0, 1.05), own.z);
    wash = mix(wash, whole * tone, here);
    rough = mix(rough, stuff.rough, here);
    let stands_out = old * 0.22 * rim * level_with(round, speck.facing);
    lean = mix(lean, 0.07 * leans_finely - stands_out + 0.05 * (2 * own - 1), here);
  }
  wash = mix(whole, wash, shows);
  rough = mix(stuff.rough, rough, shows);
  lean *= shows;

  // What lived in the sea: stems of sea lilies, that show as rings and bars, and shells, that show as arcs.
  for (var layer = 0; layer < 2; layer += 1) {
    let wide = select(5.2, 2.1, layer == 1);
    let tells = smoothstep(0.8, 2.6, 0.10 * wide / pixel);
    if (tells <= 0) { break; }
    if (lived <= 0) { break; }
    let lies = aslant_at(slanted / wide + 90 * f32(layer + 1) + 0.006 * fine.xyz, 0.95 * lived, 0.16, 0.48);
    if (lies.inside <= 0) { continue; }
    let own = chances(lies.own + 31);
    let axis = normalize(2 * own - 1 + vec3f(0.01, 0.02, 0.03));
    let long = lies.radius * wide;
    let out = lies.out * wide;
    let along = dot(out, axis);
    let across = length(out - axis * along);
    let kind = fract(own.x * 9.7 + own.y * 4.3);
    var inside = 0.0;
    var tone = 1.30;
    if (kind < select(0.26, 0.72, layer == 1)) {
      let radius = 0.80 * long;
      inside = min(radius - across, 0.52 * long - abs(along));
      // A canal runs through its middle, and fine rays lead from there to its rim.
      inside = min(inside, across - 0.20 * radius);
      let shells = sin(TURN * across / 0.13) * smoothstep(1.5, 4.0, 0.13 / pixel);
      tone *= 1 + 0.07 * shells + 0.10 * fine.w;
    } else {
      let thick = mix(0.05, 0.12, own.z) * mix(0.8, 1.4, own.x) * smoothstep(0.10, 0.55, along / long);
      let off = length(out) - 0.84 * long;
      inside = thick - abs(off);
      tone = 1.36 + 0.10 * sin(TURN * off / 0.028) * smoothstep(1.5, 4.0, 0.028 / pixel);
    }
    let here = smoothstep(-0.5 * pixel, max(pixel, 0.035), inside) * tells;
    // All of a stem is one crystal, so that it flashes at once.
    wash = mix(wash, whole * tone, here);
    rough = mix(rough, 0.42, here);
    lean = mix(lean, 0.13 * (2 * own.yzx - 1) + 0.04 * leans_finely, here);
    let line = smoothstep(-0.12 - pixel, -0.02, inside) * (1 - smoothstep(-0.01, 0.03 + pixel, inside));
    wash *= 1 - 0.50 * line * tells;
    seam = max(seam * (1 - here), 0.5 * line);
  }

  // Pits, where a grain or a shell has come out.
  for (var layer = 0; layer < 2; layer += 1) {
    let wide = select(4.1, 1.35, layer == 1);
    let tells = smoothstep(0.6, 2.2, 0.17 * wide / pixel);
    if (tells <= 0) { continue; }
    let lies = aslant_at(slanted / wide + 0.045 * fine.xyz + 240 * f32(layer + 1), mix(0.30, 0.78, old), 0.04, 0.36);
    let hole = hole_at(lies, speck.facing, speck.eye, speck.lamp, max(0.14, 1.2 * pixel / (wide * lies.radius)));
    let share = hole.share * tells;
    wash = mix(wash, whole * 0.94 * hole.open * (1 + 0.35 * fine.w), share);
    rough = mix(rough, 0.9, share);
    lean = mix(lean, speck.facing - hole.faces + 0.12 * leans_finely, share);
  }

  // Soot and dust sit in what is low, and rain has washed the rest.
  let low = old * smoothstep(0.02, 0.60, 0.50 * seam * shows - 0.75 * broad.w - 0.35 * fine.w - 0.55 * clouds.w - 0.05);
  wash = mix(wash, stuff.wash * vec3f(0.47, 0.45, 0.43) * (1 + 0.4 * fine.w), 0.62 * low);
  rough = mix(rough, 0.95, low);
  lean += old * (0.045 * leans + 0.05 * leans_finely);
  return Looked(clamp(wash, vec3f(0.002), vec3f(0.92)), saturate(rough), normalize(speck.facing - lean), 0, 0);
}
