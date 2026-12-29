// Leaves. The blades of grasses are long, with veins from end to end, a fold along the middle, and skin that is laid out in
// rows of cells. Those of trees have a rib along the middle, and a net of veins.
//
// The pattern is told in thousandths of a metre.

// Where a place lies on a blade. The blade is built from solids that stand end to end. Each has one flat side above and two
// below that meet in a keel.
struct OnBlade {
  // From one edge at -1 to the other at 1, and how wide the blade is there.
  beside: f32,
  wide: f32,
  // The ways across it and along it, and the way it faces, which turns little by little from one solid to the next.
  across: vec3f,
  along: vec3f,
  facing: vec3f,
  above: bool,
}

fn blade_at(speck: Speck) -> OnBlade {
  let start = speck.place - speck.middle;
  let far = 0.25 * speck.radius;
  var one = vec4f(0, 0, 0, 1);
  var other = vec4f(0, 0, 0, 1);
  var below = vec3f(0);
  // The two ends lie far from the middle of the solid, and its long sides close to it.
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (flat.w > far) {
      other = one;
      one = flat;
    } else {
      below += flat.xyz;
    }
  }
  let along = normalize(one.xyz - other.xyz);
  // Two of the long sides face down and one up. So what is left of all three together leads down.
  let above = -normalize(below - along * dot(below, along));
  let across = cross(along, above);
  var left = 0.0;
  var right = 0.0;
  var under = 0.0;
  var steep = 0.0;
  var slant = 1.0;
  var least = 1e9;
  var front = speck.facing;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (flat.w > far) { continue; }
    let deep = flat.w - dot(start, flat.xyz);
    let leads = dot(flat.xyz, across);
    if (abs(leads) < 0.12) {
      under = deep;
    } else {
      if (leads > 0) { right = deep; } else { left = deep; }
      steep = -dot(flat.xyz, above);
      slant = abs(leads);
    }
    if (deep < least) {
      least = deep;
      front = flat.xyz;
    }
  }
  let whole = max(2 * steep * under + left + right, 1e-9);
  // Where two solids meet, it faces half way between them.
  let near_one = saturate(1 - (one.w - dot(start, one.xyz)) / one.w);
  let near_other = saturate(1 - (other.w - dot(start, other.xyz)) / other.w);
  let facing = front - near_one * one.xyz * dot(front, one.xyz) - near_other * other.xyz * dot(front, other.xyz);
  return OnBlade((left - right) / whole, whole / slant, across, along, normalize(facing), dot(front, above) > 0);
}

// A blade of a grass. Its upper side is folded along the middle, so that one half of it lies in the light while the other
// does not, and it is ribbed: a vein runs in each rib, and between the ribs the blade is thin. Its lower side is smooth and has
// a keel. It is pale where it comes out of the stem, and dries from its tip.
fn leafy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  // Each copy stands turned in a way of its own, and that gives it its chances.
  let turn = bitcast<vec4u>(turn_of_piece);
  let some = chances(stirred(turn.x + 31 * turn.y) + turn.z);
  // How green it is. What has dried has more red than green.
  let green = smoothstep(-0.02, 0.03, stuff.wash.g - stuff.wash.r);
  let is_flat = speck.sides.y > 0;

  var on = OnBlade(0, 1.4, vec3f(0), vec3f(0, 0, 1), speck.facing, false);
  if (is_flat) {
    on = blade_at(speck);
    on.wide /= speck.each;
  } else {
    // A stem stands along z, and its veins lie round it.
    on.beside = fract(atan2(at.y, at.x) / TURN * 2) * 2 - 1;
    on.across = normalize(cross(vec3f(0, 0, 1), speck.facing) + vec3f(1e-6, 0, 0));
  }
  let half = on.wide / 2;
  let aside = on.beside * half;
  let which_half = select(-1.0, 1.0, on.beside > 0);
  let broad = crumbling(at / 4.6 + 20 * some, pixel / 4.6, 1);
  let fine = crumbling(at / 0.31 + 20 * some.yzx, pixel / 0.31, 2);

  var wash = stuff.wash * (1 + 0.42 * (some.x - 0.5) + 0.26 * broad.w);
  wash *= mix(vec3f(1), mix(vec3f(0.78, 0.97, 1.16), vec3f(1.32, 1.06, 0.72), saturate(some.y + 0.5 * broad.x)), green);
  var rough = stuff.rough + 0.08 * fine.w;
  var lean = 0.05 * fine.xyz;

  // It comes out of the stem pale, and is driest where it is thinnest.
  let young = green * smoothstep(9.0, 1.5, length(at));
  wash = mix(wash, vec3f(0.44, 0.45, 0.22), 0.72 * young);
  let dries = green * smoothstep(1.10, 0.30, on.wide + 0.5 * fine.w) * step(0.35, some.z);
  wash = mix(wash, vec3f(0.42, 0.30, 0.14), 0.85 * dries);

  // The ribs, five to each half. Every second one is higher.
  let ribs = 5.0;
  let rib = abs(on.beside) * ribs + 0.10 * broad.y * saturate(4 * (1 - abs(on.beside)));
  let nth = floor(rib);
  let from_crest = 2 * (rib - nth) - 1;
  let shows = smoothstep(1.6, 5.0, half / ribs / pixel);
  let stands = select(0.30, select(0.72, 1.0, fract(nth / 2) < 0.25), on.above || !is_flat);
  let down = abs(from_crest) * sqrt(abs(from_crest));
  let furrow = smoothstep(0.62, 1.0, abs(from_crest)) * stands;
  wash *= 1 + shows * stands * (0.20 - 0.46 * down);
  wash = mix(wash, wash * vec3f(1.12, 1.06, 0.66), green * shows * furrow);
  wash *= 1 + 0.16 * fine.w;
  lean -= shows * stands * 0.52 * down * sign(from_crest) * which_half * on.across;
  rough += shows * 0.10 * furrow;

  // The fold in the middle is thin and pale.
  let middle = 1 - smoothstep(0.045, 0.045 + max(0.06, pixel), abs(aside));
  let shows_middle = smoothstep(0.35, 1.6, 0.14 / pixel);
  wash = mix(wash, wash * 1.35 + vec3f(0.055, 0.065, 0.02), shows_middle * middle * select(0.55, 0.75, on.above));
  var facing = on.facing;
  if (is_flat) {
    let slants = on.beside / (abs(on.beside) + 0.09);
    let across = dot(facing, on.across);
    if (on.above) {
      facing -= mix(0.30, 0.62, some.z) * slants * on.across;
    } else {
      facing += (abs(across) * slants - across) * on.across;
      rough -= 0.10;
    }
  }

  // The skin: long cells in rows, end to end. On both flanks of a rib some rows have pores.
  let row_wide = 0.021;
  let shows_cells = smoothstep(1.8, 5.5, row_wide / pixel);
  let ahead = dot(at, on.along);
  let shows_pores = smoothstep(0.9, 2.6, 0.020 / pixel) * green;
  if (is_flat && shows_pores > 0) {
    let row = aside / row_wide + 0.10 * fine.x;
    let of_row = floor(row);
    let luck = chances(u32(i32(of_row) + 4096) * 31 + 5);
    let in_row = row - of_row - 0.5;
    if (shows_cells > 0) {
      let cell = ahead / (0.15 + 0.05 * luck.y) + 7 * luck.x;
      let one = chances(u32(i32(floor(cell)) + 8192) * 977 + u32(i32(of_row) + 4096));
      let in_cell = cell - floor(cell) - 0.5;
      let wall = max(smoothstep(0.33, 0.48, abs(in_row)), smoothstep(0.455, 0.495, abs(in_cell)));
      wash *= 1 + shows_cells * (0.34 * (one.x - 0.5) - 0.34 * wall);
      lean -= shows_cells * (0.70 * in_row * on.across + 0.16 * (one.y - 0.5) * on.along);
      rough += shows_cells * 0.16 * (one.z - 0.5);
    }
    // Each pore is a slit between two lips.
    if (luck.z > 0.45 && abs(abs(from_crest) - 0.52) < 0.26) {
      let along = ahead / 0.078 + 5 * luck.y;
      let away = vec2f(in_row * row_wide / 0.0088, (fract(along) - 0.5) * 0.078 / 0.021);
      let here = shows_pores * smoothstep(1.0 + 0.5 * pixel / 0.0088, 1.0 - 0.5 * pixel / 0.0088, length(away));
      wash = mix(wash, wash * 1.7 + vec3f(0.05, 0.07, 0.05), 0.85 * here);
      wash *= 1 - 0.80 * here * shows_cells * smoothstep(0.34, 0.14, abs(away.x)) * smoothstep(0.80, 0.55, abs(away.y));
      lean -= here * 0.6 * away.x * on.across;
    }
  }

  // Dust and grains of soil have stuck to it.
  let speckled = lying_at(TURNED * at / 0.60 + 40 * some, 0.13, 0.03, 0.17);
  let clings = smoothstep(0.0, 0.25, speckled.inside) * smoothstep(1.0, 3.0, 0.09 / pixel);
  if (clings > 0) {
    let own = chances(speckled.own + 9);
    wash = mix(wash, select(vec3f(0.15, 0.095, 0.055), colour_of_grain(own.zxy), own.x > 0.55), 0.9 * clings);
    rough = mix(rough, 0.8, clings);
    lean -= clings * 0.8 * (speckled.out * TURNED / speckled.radius);
  }
  facing = normalize(facing - (lean - facing * dot(lean, facing)));

  // The lamp shines through it from behind, more yellow than it falls on it.
  let through = green * saturate(-1.3 * dot(on.facing, speck.lamp)) * smoothstep(2.0, 15.0, at.z);
  wash = mix(wash, wash * vec3f(1.22, 1.12, 0.60), through);
  return Looked(max(wash, vec3f(0.002)), clamp(rough, 0.2, 1.0), facing, 0.24 * through, 0);
}

// How far an old leaf reaches from its middle to both ends along x, and to both sides along y where it is widest.
const OLD_LEAF = vec2f(10.0, 4.4);

// How steeply it has curled at a place, along it and across it.
fn curled_at(place: vec2f) -> vec2f {
  let share = place / OLD_LEAF;
  let wave = cos(2.6 * share.x + 1.9 * share.y);
  return vec2f(1.8 * share.x * share.x + 0.91 * wave, (2.5 + 1.2 * share.y) * share.y + 0.665 * wave) / OLD_LEAF;
}

// An old leaf that has fallen and dried. A rib runs along its middle, veins leave that on both sides and bend toward the
// tip, and a net of finer ones fills what is between them. Above they lie in furrows, and below they stand out. Its upper
// side looks toward z.
fn withered(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let turn = bitcast<vec4u>(turn_of_piece);
  let some = chances(stirred(turn.x + 31 * turn.y) + turn.z);
  let above = select(-1.0, 1.0, speck.facing.z > 0);
  // It bends little by little, whatever the flat pieces are that it is built from. Only its rim is as they are.
  let facing = mix(above * normalize(vec3f(-curled_at(at.xy), 1)), speck.facing, smoothstep(0.50, 0.25, abs(speck.facing.z)));

  let broad = crumbling(vec3f(at.xy, 2 * above) / 2.9 + 20 * some, pixel / 2.9, 2);
  let fine = crumbling(at / 0.21 + 20 * some.yzx, pixel / 0.21, 2);
  let half = OLD_LEAF.y * pow(max(1 - pow(min(abs(at.x) / OLD_LEAF.x, 1.0), 2.6), 1e-4), 0.62);
  let beside = abs(at.y);
  let to_side = select(-1.0, 1.0, at.y > 0);
  let rim = saturate(beside / half);

  // The veins, and how the leaf bulges between them.
  let apart = 1.45;
  let slant = vec2f(1, -to_side * (0.60 + 0.10 * beside));
  let along = (at.x - (0.60 + 0.05 * beside) * beside + 0.22 * broad.w) / apart + select(0.0, 0.5, at.y > 0);
  let off = along - floor(along) - 0.5;
  let vein = line_of(off * apart / length(slant), mix(0.060, 0.020, rim), pixel) * smoothstep(1.0, 0.86, rim);
  let rib = line_of(at.y, mix(0.21, 0.08, saturate(0.5 + 0.5 * at.x / OLD_LEAF.x)), pixel);
  let net = mud(TURNED * vec3f(at.xy, 0) / 0.62 + 20 * some, pixel / 0.62);
  let nets = smoothstep(0.045, 0.018, pixel) * (1 - smoothstep(0.02, 0.07 + pixel / 0.62, net.x));
  var lean = vec3f(slant / length(slant), 0) * sign(off) * 0.55 * exp(-6.0 * abs(off)) * smoothstep(0.30, 0.06, pixel);
  lean += vec3f(0, to_side, 0) * 0.60 * exp(-beside / 0.40);
  lean *= above;

  // Brown, darker where it has begun to rot, and paler in its veins.
  var wash = stuff.wash * (1 + 0.42 * broad.w + 0.16 * fine.w);
  wash = mix(wash, wash * vec3f(0.42, 0.33, 0.28), smoothstep(0.05, 0.50, -broad.w + 0.55 * (rim - 0.75)));
  wash *= select(vec3f(1.12, 1.10, 1.06), vec3f(1), above > 0);
  let spots = mud(TURNED * vec3f(at.xy, 9) / 1.9 + 20 * some.zxy, pixel / 1.9);
  let spot = smoothstep(0.27, 0.19, spots.y + 0.05 * fine.w) * step(spots.z, 0.34) * smoothstep(0.03, 0.08, spots.x);
  wash = mix(wash, vec3f(0.060, 0.036, 0.022), 0.85 * spot);
  wash *= 1 - 0.30 * nets * select(-0.6, 1.0, above > 0);
  wash = mix(wash, stuff.wash * vec3f(1.55, 1.62, 1.75), max(0.55 * vein, 0.75 * rib) * (1 - 0.6 * spot));
  lean += 0.10 * fine.xyz + 0.05 * broad.xyz;
  var rough = stuff.rough + 0.10 * fine.w + 0.12 * spot;

  // Dust and grains of soil have stuck to it.
  let speckled = lying_at(TURNED * at / 0.60 + 40 * some, 0.20, 0.03, 0.17);
  let clings = smoothstep(0.0, 0.25, speckled.inside) * smoothstep(1.0, 3.0, 0.09 / pixel);
  if (clings > 0) {
    let own = chances(speckled.own + 9);
    wash = mix(wash, select(vec3f(0.15, 0.095, 0.055), colour_of_grain(own.zxy), own.x > 0.55), 0.9 * clings);
    rough = mix(rough, 0.8, clings);
    lean -= clings * 0.8 * (speckled.out * TURNED / speckled.radius);
  }
  return Looked(max(wash, vec3f(0.002)), clamp(rough, 0.2, 1.0), normalize(facing - (lean - facing * dot(lean, facing))), 0, 0);
}

// How thick the blade of a living leaf is, and how deep each of its layers reaches under its upper side: the upper skin, the two
// rows of upright cells, and the loose cells. What is left is the lower skin.
const BLADE = 0.298;
const DEEP = vec3f(0.042, 0.162, 0.258);

// Where the veins of a leaf run round a place on its blade: how far away the nearest one of each of four sizes is.
fn veins_at(at: vec2f, pixel: f32) -> vec4f {
  let away = at.x - 0.10 * at.y - 0.09 * sin(1.3 * at.y);
  let side = select(-1.0, 1.0, away > 0);
  // The second ones leave the first on both sides, as the rungs of a ladder do.
  let rung = (at.y - side * 0.34 * away + 0.10 * sin(2.1 * away + 1.7 * side)) / 1.75 + select(0.0, 0.42, side > 0);
  let off = abs(rung - round(rung)) * 1.66;
  let third = mud(vec3f(at, 3.7) / 0.80 * TURNED, pixel / 0.80).x * 0.80;
  let fourth = mud(vec3f(at, 8.3) / 0.29 * TURNED, pixel / 0.29).x * 0.29;
  return vec4f(abs(away), off, third, fourth);
}

// Half as wide as the veins of each size are, in a blade that one looks through, and how deep the furrow is that each lies in.
const VEINS = vec4f(0.125, 0.044, 0.021, 0.0105);
const FURROWS = vec4f(0.110, 0.045, 0.022, 0.0075);

// How high the upper side of a leaf lies there. It bulges between the veins.
fn blade_height(veins: vec4f) -> f32 {
  let near = veins / (1.7 * VEINS);
  let deep = FURROWS * exp(-near * near);
  return -max(max(deep.x, deep.y), max(deep.z, deep.w));
}

// A living leaf that has been cut out of its blade. Its upper side is waxy, and bulges between a net of pale veins. Its lower
// side is dull and has the pores, and there the veins stand out. Where it is cut, its layers show. Its middle lies half way
// between both sides, and one of the larger veins runs along y.
fn veined(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let facing = speck.facing;
  let fine = crumbling(at / 0.11, pixel / 0.11, 2);
  let veins = veins_at(at.xy, pixel);
  let wide = max(VEINS, vec4f(0.6 * pixel));
  let lines = (1 - smoothstep(wide * 0.72, wide * 1.28, veins)) * min(vec4f(1), VEINS / wide);
  let pale = max(max(0.90 * lines.x, 0.74 * lines.y), max(0.56 * lines.z, 0.40 * lines.w));
  let of_vein = stuff.wash * vec3f(2.30, 1.72, 2.05) + vec3f(0.035, 0.040, 0.010);
  if (abs(facing.z) > 0.55) {
    let above = facing.z > 0;
    let step = max(0.008, pixel);
    let here = blade_height(veins);
    let steep = vec2f(blade_height(veins_at(at.xy + vec2f(step, 0), pixel)), blade_height(veins_at(at.xy + vec2f(0, step), pixel))) - here;
    var lean = vec3f(clamp(steep / step, vec2f(-1.6), vec2f(1.6)), 0) * select(-0.8, 0.75, above);
    // The cells of its skin, each a little dome.
    let cells = smoothstep(2.0, 6.0, 0.036 / pixel);
    let cell = nearest_ball(at / 0.036);
    var wash = stuff.wash * (1 + 0.20 * fine.w + 0.10 * cells * (0.5 - cell.w));
    wash = mix(wash, of_vein, pale);
    wash *= 1 + 0.9 * clamp(here + 0.02, -0.12, 0.03);
    var rough = stuff.rough + 0.12 * pale + 0.05 * fine.w;
    lean -= 0.22 * cells * vec3f(cell.xy, 0) + 0.05 * vec3f(fine.xy, 0);
    if (!above) {
      wash = mix(wash, vec3f(0.30, 0.36, 0.20), 0.45);
      rough = min(rough + 0.28, 1);
      let pore = lying_at(vec3f(at.xy, 0) / 0.060, 0.8, 0.09, 0.13);
      let shows = smoothstep(1.2, 4.0, 0.012 / pixel) * (1 - pale) * smoothstep(0.0, 0.3, pore.inside);
      wash = mix(wash, stuff.wash * (0.35 + 1.1 * smoothstep(0.75, 0.35, pore.inside)), 0.85 * shows);
    }
    // What falls on it goes in, and comes out again greener.
    return Looked(max(wash, vec3f(0.002)), clamp(rough, 0.15, 1.0), normalize(facing - (lean - facing * dot(lean, facing))), 0.012, 0);
  }

  // The cut. `along` runs along it, and `deep` leads down from the upper side.
  let along = select(at.x, at.y, abs(facing.x) > abs(facing.y));
  let deep = BLADE / 2 - at.z;
  let blurs = pixel / 0.0135;
  var wash = stuff.wash;
  var lean = 0.12 * fine.xyz;
  if (deep < DEEP.x || (deep > DEEP.z && deep < BLADE)) {
    // Clear cells, side by side.
    let cell = fract(along / 0.036 + select(0.0, 0.37, deep > DEEP.x)) - 0.5;
    let wall = smoothstep(0.34, 0.47, abs(cell)) * smoothstep(3.0, 0.8, pixel / 0.012);
    wash = stuff.wash * vec3f(2.2, 1.55, 2.2) * (1 - 0.38 * wall) + vec3f(0.03);
  } else if (deep < DEEP.y) {
    // Two rows of upright cells.
    let row = select(0.0, 1.0, deep > (DEEP.x + DEEP.y) / 2);
    let cell = fract(along / 0.0135 + 0.35 * row + 0.04 * fine.x) - 0.5;
    let shows = smoothstep(0.55, 0.20, blurs);
    let end = abs(fract((deep - DEEP.x) / (DEEP.y - DEEP.x) * 2) - 0.5);
    wash = stuff.wash * vec3f(0.86, 1.12, 0.62) * (1 + shows * (0.34 - 0.95 * smoothstep(0.22, 0.50, abs(cell)))) * (1 - 0.45 * smoothstep(0.40, 0.50, end));
    lean += shows * 0.7 * cell * select(vec3f(1, 0, 0), vec3f(0, 1, 0), abs(facing.x) > abs(facing.y));
  } else if (deep < BLADE) {
    // Loose cells with air between.
    let cell = mud(TURNED * at / 0.021, pixel / 0.021);
    wash = stuff.wash * vec3f(1.25, 1.22, 1.05) * mix(1.0, 0.42 + 0.95 * smoothstep(0.02, 0.24, cell.x), smoothstep(0.5, 0.2, pixel / 0.021));
  } else {
    wash = of_vein * 0.9;
  }
  // The veins that the cut goes through: a sheath, wood in its upper half, and below that the tubes for sugar.
  let thick = vec4f(0.135, 0.052, 0.027, 0.016);
  let middle = vec4f(0.205, 0.168, 0.162, 0.162);
  let from_vein = sqrt(veins * veins + (vec4f(deep) - middle) * (vec4f(deep) - middle)) / thick;
  var size = 0u;
  for (var nth = 1u; nth < 4; nth += 1) { if (from_vein[nth] < from_vein[size]) { size = nth; } }
  let near = from_vein[size];
  let inside = smoothstep(1.0 + pixel / thick[size], 1.0 - pixel / thick[size], near);
  if (inside > 0) {
    let up = (middle[size] - deep) / thick[size];
    let tube = mud(TURNED * at / (0.16 * thick[size]), pixel / (0.16 * thick[size]));
    let shows = smoothstep(0.7, 0.25, pixel / (0.16 * thick[size]));
    var tissue = mix(of_vein, vec3f(0.52, 0.40, 0.20), smoothstep(0.0, 0.15, up) * smoothstep(0.78, 0.66, near));
    tissue *= mix(0.85, mix(1.12, 0.30, smoothstep(0.10, 0.30, tube.x) * smoothstep(0.78, 0.66, near) * smoothstep(-0.1, 0.1, up)), shows);
    tissue *= 1 - 0.25 * smoothstep(0.10, 0.0, abs(near - 0.72)) * shows;
    wash = mix(wash, tissue, inside);
  }
  wash *= 1 + 0.10 * fine.w;
  return Looked(max(wash, vec3f(0.002)), 0.62, normalize(facing - (lean - facing * dot(lean, facing))), 0, 0);
}
