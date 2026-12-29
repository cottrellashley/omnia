// Old rock that heat and weight have drawn out into bands, and the crystals that grow in the hollows of its veins.
//
// The rock is told in thousandths of a metre, and the crystals in what the recipe says with the field `wide`.

// How the bands lie: along them, across them, and along the line that they are folded about. All of it in thousandths of a
// metre. They were level once. Then they were pressed together until they turned over, and the rock was stirred as a dough is.
fn folded_at(at: vec3f, pixel: f32) -> vec3f {
  let along = dot(at, vec3f(0.970, 0.225, 0.092));
  let across = dot(at, vec3f(0.094, 0.681, 0.726));
  let beside = dot(at, vec3f(-0.226, -0.696, 0.682));
  let broad = hills(at / 41 + vec3f(0.31, 0.62, 0.17), pixel / 41).w;
  let small = hills(at / 13 + vec3f(0.71, 0.12, 0.43), pixel / 13).w;
  // Further away from the middle of the piece the folds run on, some of them steep and some hardly there.
  let away = smoothstep(38.0, 130.0, length(at));
  let far = hills(at / 190 + vec3f(0.27, 0.55, 0.81), pixel / 190).xyz * away;
  let lean = along + 0.62 * across + 0.05 * beside + 9 * broad + 17 * far.x;
  let great = 10.5 * sin(lean / 11.5 + 0.55) * mix(1.0, saturate(0.45 + 0.55 * far.y), away);
  let little = 1.5 * sin(lean / 3.3 + 1.7 * sin(lean / 11.5 + 0.55)) * smoothstep(-0.20, 0.35, small);
  return vec3f(along, across + 0.10 * along - great - little + 7.0 * broad + 2.4 * small + 21 * far.z, beside);
}

// Which band it is: from 0 for pale to 1 for dark, a chance of its own, and how far it is to the next one in shares.
fn band_at(level: f32) -> vec3f {
  let stage = level / 6.1 + 0.30 * sin(level / 5.3 + 0.7) + 0.16 * sin(level / 2.3);
  let nth = floor(stage);
  let within = stage - nth;
  let own = chances(u32(i32(nth) + 4096) * 7 + 3);
  let pale_ends = mix(0.52, 0.80, own.y);
  let is_dark = within > pale_ends;
  let edge = select(min(within, pale_ends - within), min(within - pale_ends, 1 - within), is_dark);
  return vec3f(select(0.0, 1.0, is_dark), select(own.x, own.z, is_dark), edge);
}

const ROSE = vec3f(0.700, 0.318, 0.232);
const WHITE_SPAR = vec3f(0.800, 0.735, 0.625);
const GREY_QUARTZ = vec3f(0.235, 0.235, 0.250);
const BLACK_MICA = vec3f(0.0150, 0.0115, 0.0105);
const RUST_STAIN = vec3f(0.420, 0.165, 0.045);

// How far a place lies outside of the vein that runs through the middle of the piece, in thousandths of a metre. It is wide in
// the middle and narrow at its ends, and swells and thins on the way.
fn beside_vein(at: vec3f, bent: vec4f) -> f32 {
  let run = dot(at, vec3f(0.950, 0.215, 0.226));
  let off = dot(at, vec3f(-0.305, 0.560, 0.770)) + 2.4 * sin(run / 14.0) + 3.0 * bent.w;
  let half = 3.4 + 1.1 * sin(run / 9.0 + 1.0) + 13.5 * exp(-run * run / 560);
  return abs(off) - half;
}

// Banded gneiss. Its wash is the colour of the side that has stood in the weather. All other sides are fresh.
fn gneissic(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let start = (speck.place - speck.middle) / speck.each;

  // The flat side it lies on, without the round edge that the light has made of it, and how deep it lies under the level one.
  var front = speck.facing;
  var under = 1e3;
  var best = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let room = flat.w / speck.each - dot(start, flat.xyz);
    // The level side lies above the middle of the piece. A ledge in the hollow is level too, and is none.
    if (flat.z > 0.985 && flat.w + dot(speck.middle, flat.xyz) > 0) { under = room; }
    let off = abs(room) + 0.4 * (1 - dot(speck.facing, flat.xyz));
    if (off < best) {
      best = off;
      front = flat.xyz;
    }
  }
  // The level side goes on past the piece.
  if (speck.goes_on) { under = 0; }

  let bent = hills(at / 17 + 0.37, pixel / 17);
  // What is fine is read at a place that is moved a little, here one way and there another. Else one sees from afar that the
  // brick of the kit, from which it is read, begins again and again.
  let loose = TURNED * (at + 2.4 * bent.xyz + 11 * hills(at / 190 + 0.4, pixel / 190).xyz);
  let broad = crumbling(loose / 8.3 + 3, pixel / 8.3, 1);
  let fine = crumbling(loose / 1.35 + 7, pixel / 1.35, 3);
  let layer = folded_at(at, pixel);

  // Its crystals have been pressed flat, and drawn out along the bands. In the dark bands they are small.
  let toothed = vec3f(0.16, 0.11, 0.16) * fine.xyz;
  let first_band = band_at(layer.y + 0.4 * fine.w);
  let coarse = mix(0.92, 0.70, first_band.x);
  let crystal = crystal_at((layer * vec3f(0.50, 0.92, 0.50) + toothed) / coarse);
  let own = chances(crystal.own + 9);
  let slant = 2 * chances(crystal.own + 51) - 1;
  let level = layer.y - crystal.out.y * coarse / 0.92;
  let band = band_at(level);
  let shows = smoothstep(1.0, 3.2, 1.3 * coarse / pixel);
  let near = smoothstep(1.5, 5.0, 0.12 * coarse / pixel);

  // What each band is made of. The mean of it is what one sees from afar.
  let is_dark = band.x > 0.5;
  let is_rose = band.y < 0.56;
  let streaks = smoothstep(0.05, 0.30, hills(vec3f(level / 1.1, layer.x / 21, layer.z / 21), pixel / 1.1).w);
  var pale_mean = mix(WHITE_SPAR, ROSE, select(0.10, 0.80, is_rose)) * 0.80;
  let dark_mean = mix(vec3f(0.045, 0.036, 0.034), GREY_QUARTZ * 0.75, select(0.0, 0.45, band.y > 0.72));
  // From so far that the bands run together, all of it is one grey rose.
  var wash = mix(vec3f(0.400, 0.305, 0.255), mix(pale_mean, dark_mean, band.x), smoothstep(1.2, 3.5, 5.0 / pixel));
  var rough = 0.62;
  var tilt = vec3f(0);

  // Now and then a large rose crystal has grown in the bands, like an eye.
  let eye = lying_at(layer * vec3f(0.092, 0.150, 0.092) + 0.03 * fine.xyz + 4.4, 0.30, 0.20, 0.40);
  let is_eye = eye.inside > 0;

  var kind = 0u;
  if (is_dark) {
    let black = select(0.88, 0.40, band.y > 0.72);
    kind = select(select(select(4u, 1u, own.x < 0.988), 2u, own.x < 0.955), 3u, own.x < black);
  } else {
    let flakes = 0.012 + 0.13 * streaks;
    kind = select(select(select(3u, 2u, own.x < 1 - flakes), select(0u, 1u, is_rose), own.x < 0.88 - flakes), select(1u, 0u, is_rose), own.x < 0.80 - flakes);
  }
  if (is_eye) { kind = 0u; }

  let along = normalize(slant + vec3f(0.01, 0.02, 0.03));
  let inner = crystal.out * coarse;
  let sheets = dot(inner, along) / 0.22 + 0.30 * fine.w;
  let steps = near * (smoothstep(0.0, 0.18, fract(sheets)) - fract(sheets));
  var tint = ROSE;
  var dull = 0.42;
  switch kind {
    case 0u, 1u: {
      // Feldspar splits along flat sheets, so that a whole crystal flashes at once.
      let twin = step(0.0, dot(eye.out, normalize(chances(eye.own + 5) - 0.5)));
      tint = mix(select(WHITE_SPAR, ROSE, kind == 0u), select(ROSE, WHITE_SPAR, kind == 0u), 0.12 * own.y) * mix(0.88, 1.14, own.z);
      if (is_eye) { tint = ROSE * mix(0.94, 1.16, twin) * (1 + 0.10 * smoothstep(0.3, 0.0, eye.inside)); }
      tint *= 1 + 0.10 * fine.w + 0.15 * steps;
      dull = mix(0.46, 0.27, own.y);
      tilt = 0.30 * slant + 0.30 * steps * along;
      if (is_eye) { tilt = 0.20 * (2 * chances(eye.own + 21) - 1) + 0.14 * (twin - 0.5) + 0.05 * fine.xyz; }
    }
    case 2u: {
      let deep = crumbling(TURNED * at / 0.8 + 5 - 0.10 * speck.eye, pixel / 0.8, 2);
      tint = GREY_QUARTZ * mix(0.70, 1.55, saturate(0.5 + 0.8 * deep.w + 0.4 * slant.y));
      dull = 0.14;
      tilt = 0.20 * slant + 0.22 * deep.xyz;
    }
    case 3u: {
      // Mica lies in leaves along the bands. Those that face the lamp glitter.
      let torn = near * (fract(dot(inner, along) / 0.05 + fine.w) - 0.5);
      tint = mix(BLACK_MICA, vec3f(0.095, 0.058, 0.030), own.y * own.y * own.z) * (1 + 0.8 * torn);
      dull = mix(0.13, 0.32, own.z);
      tilt = 0.62 * slant + 0.20 * torn * along;
    }
    default: {
      tint = vec3f(0.330, 0.014, 0.022);
      dull = 0.16;
      tilt = 0.40 * slant;
    }
  }
  wash = mix(wash, tint, shows);
  rough = mix(rough, dull, shows);
  tilt *= shows;
  let seam = shows * (1 - smoothstep(0.0, 0.05 + 0.6 * pixel / coarse, crystal.edge));
  wash *= 1 - 0.34 * seam * (1 - 0.8 * f32(is_eye));

  // The vein. Its crystals stand on its two walls and have grown toward its middle, milky with much between that is clear. A
  // thin skin of dark mica lies along it, and rust has crept in from there.
  let out = beside_vein(at, bent) + 0.5 * fine.w;
  let vein = smoothstep(0.35 * pixel, -0.35 * pixel, out + 0.35 * fine.x);
  if (vein > 0) {
    let run = dot(at, vec3f(0.950, 0.215, 0.226));
    let off = dot(at, vec3f(-0.305, 0.560, 0.770));
    let third = dot(at, vec3f(0.039, -0.800, 0.598));
    let comb = crystal_at(vec3f(run / 2.1, off / 5.6, third / 2.1) + 0.10 * fine.xyz + 0.16 * bent.xyz);
    let some = chances(comb.own + 3);
    let cloud = crumbling(loose / 2.9 + 11 - 0.12 * speck.eye, pixel / 2.9, 3);
    let clear = smoothstep(0.02, 0.50, cloud.w + 0.60 * (some.x - 0.5));
    var milk = mix(vec3f(0.780, 0.745, 0.690), vec3f(0.440, 0.425, 0.435), clear) * mix(0.90, 1.08, some.y);
    let joint = 1 - smoothstep(0.0, 0.05 + 0.5 * pixel, comb.edge);
    milk *= 1 - 0.20 * joint * smoothstep(1.0, 3.0, 2.1 / pixel);
    let crack = 1 - smoothstep(0.0, 0.03 + 1.2 * pixel / 6.0, abs(hills(at / 6.0 + 21, pixel / 6.0).w - 0.03));
    let stained = saturate(0.9 * crack * smoothstep(-0.05, 0.25, broad.w + 0.10) + 0.55 * smoothstep(-1.6, 0.0, out) * smoothstep(-0.05, 0.3, cloud.y * 0.4 + 0.15));
    milk = mix(milk, milk * RUST_STAIN * 2.1, 0.85 * stained);
    wash = mix(wash, milk, vein);
    rough = mix(rough, mix(0.34, 0.14, clear), vein);
    tilt = mix(tilt, 0.16 * (2 * some - 1) + 0.13 * cloud.xyz, vein);
  }
  let skin = smoothstep(1.5, 0.6, abs(out - 0.7) + 0.25 * abs(fine.y)) * (1 - vein) * smoothstep(0.6, 2.5, 1.5 / pixel);
  wash = mix(wash, BLACK_MICA * 1.6, 0.90 * skin);
  let crept = (1 - vein) * smoothstep(5.0, 0.8, out + 3 * broad.w);
  wash = mix(wash, wash * vec3f(1.12, 0.74, 0.44), 0.55 * crept);

  // It broke in steps and shells, from one weak sheet to the next.
  let jolt = hills(loose / 5.2 + 13, pixel / 5.2);
  let shell = hills(loose / 21 + 5, pixel / 21);
  var lean = 0.24 * shell.xyz + 0.19 * jolt.xyz + 0.05 * fine.xyz;
  let ledge = level_with(vec3f(0.094, 0.681, 0.726), front);
  let split = fract(layer.y / 2.7 + 0.5 * broad.w);
  lean += 0.30 * ledge * (smoothstep(0.0, 0.14, split) * smoothstep(0.30, 0.16, split)) * smoothstep(1.0, 3.0, 0.4 / pixel) * smoothstep(-0.1, 0.3, jolt.w + 0.1);
  // The edges of a plate that has been left standing are a little worn.
  let ground = select(front, speck.facing, speck.radius / speck.each < 27);
  var facing = normalize(ground - level_with(lean + 0.9 * tilt, front));
  wash *= 1 + mix(0.26, 0.12, vein) * jolt.w + mix(0.20, 0.10, vein) * shell.w;

  // Where a side looks at the middle of the piece, a hollow in the vein is open. Its wall is dark with rust and old iron, and
  // set all over with crystals as small as sugar, each of which glitters by itself.
  if (dot(front, at) < 0 && (speck.radius / speck.each > 27 || length(at) < 9)) {
    let sugar = crystal_at(at / 0.62 + 0.10 * fine.xyz);
    let each_way = 2 * chances(sugar.own + 5) - 1;
    let tone = chances(sugar.own + 8);
    let seen = smoothstep(1.0, 3.0, 0.62 / pixel);
    var wall = mix(vec3f(0.085, 0.050, 0.036), vec3f(0.260, 0.118, 0.050), smoothstep(-0.15, 0.35, broad.w + 0.3 * bent.y * 0.3));
    wall = mix(wall, mix(wall, vec3f(0.42, 0.36, 0.34), 0.55 * tone.x * tone.x), seen);
    wash = wall * (1 - 0.45 * seen * (1 - smoothstep(0.0, 0.12, sugar.edge)));
    rough = mix(0.45, mix(0.12, 0.35, tone.y), seen);
    facing = normalize(front - level_with(0.20 * shell.xyz + 0.75 * seen * each_way, front));
  }

  // Weather has gone in under the level side, and rust with it.
  if (under < 30) {
    let gone_in = smoothstep(4.6, 0.3, under + 2.4 * broad.w + 0.8 * fine.w);
    wash = mix(wash, wash * vec3f(0.98, 0.66, 0.40) + vec3f(0.030, 0.013, 0.003), 0.85 * gone_in);
    rough = mix(rough, 0.7, 0.6 * gone_in);
    if (front.z > 0.985 && under < 0.05) {
      // The level side itself. The bands still show in it, as low ridges where they are hard and as furrows where mica was.
      let pit = lying_at(at / 2.6 + 40, 0.30, 0.10, 0.36);
      let hole = smoothstep(0.0, 0.5, pit.inside) * smoothstep(1.5, 4.0, 1.0 / pixel);
      let crumbs = crumbling(loose / 0.9 + 17, pixel / 0.9, 3) * smoothstep(1.0, 3.0, 0.9 / pixel);
      let ghost = mix(mix(1.16, 1.02, f32(is_rose)), 0.70, band.x) * mix(1.0, 1.22, vein);
      let paler = vec3f(1.07, 0.98, 0.90) * f32(is_rose) * (1 - band.x) + 1 - f32(is_rose) * (1 - band.x);
      let bands_show = smoothstep(2.6, 6.0, 5.0 / pixel);
      wash = stuff.wash * mix(vec3f(1.015, 0.997, 0.98), ghost * paler, bands_show) * (1 + 0.30 * hills(at / 210 + 0.7, pixel / 210).w + 0.22 * hills(at / 67 + 0.2, pixel / 67).w) * (1 + 0.24 * crumbs.w + 0.30 * broad.w + 0.10 * shows * (own.y - 0.5)) * (1 - 0.5 * hole);
      rough = 0.86;
      let furrow = 1.7 * level_with(vec3f(0.094, 0.681, 0.726), front) * (0.5 - band.x) * smoothstep(0.26, 0.0, band.z) * smoothstep(1.0, 3.0, 1.2 / pixel);
      facing = normalize(front - level_with(0.20 * jolt.xyz + 0.16 * crumbs.xyz + 0.5 * furrow - 0.7 * hole * pit.out / pit.radius, front));
    }
  }
  return Looked(clamp(wash, vec3f(0.002), vec3f(0.92)), saturate(rough), facing, 0, 0);
}

// Clear crystals with flat sides, and what light does in them: quartz above all. A crystal stands on the ground that it has
// grown from, with its long axis along z. It is milky near there, and clear at its end. What colour it has gathers there too.
// Its wash is the colour that white light has after a way through it that is as long as `wide`.
const BENDS_QUARTZ = 1.545;

// What a crystal looks out to: a dark room with bright windows. Each of its sides leads the eye to another part of that, so
// each has a tone of its own.
fn room_round(way: vec3f, sight: vec3f, rough: f32) -> vec3f {
  let lean = picture_way(turned(turn_of_piece, way));
  let panes = sin(3.3 * lean.x + 4.9 * lean.y + 1.1) * cos(3.1 * lean.z - 3.9 * lean.x + 0.4);
  let bright = mix(0.22, 2.05, smoothstep(-0.22, 0.42, panes));
  return round_about(way, sight, rough) * bright;
}

const MOST_THROWS = 5;

fn prismatic(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let size = speck.radius;
  let pixel = speck.pixel / size;
  let eye = speck.eye;
  var at = (speck.place - speck.middle) / size;
  let some = chances(speck.own + 41);

  var front = speck.facing;
  var best = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let off = abs(flat.w / size - dot(at, flat.xyz)) + 0.2 * (1 - dot(speck.facing, flat.xyz));
    if (off < best) {
      best = off;
      front = flat.xyz;
    }
  }
  // How far it is to the nearest edge, and which side lies beyond it.
  var edge = 1e9;
  var beyond = front;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let same = dot(front, flat.xyz);
    if (same > 0.9999) { continue; }
    let away = (flat.w / size - dot(at, flat.xyz)) / sqrt(1 - same * same);
    if (away < edge) {
      edge = away;
      beyond = flat.xyz;
    }
  }

  // It has grown layer by layer, so its long sides have fine steps across them, and those of its end low hills.
  let is_long = abs(front.z) < 0.3;
  let line = vec3f(at.x * 0.9, at.y * 0.9, at.z * 15) + 7 * some;
  let steps = select(hills(at * 2.6 + 9 * some, 2.6 * pixel).xyz * 0.022, vec3f(0, 0, 0.060) * hills(line, 15 * pixel).z, is_long);
  let thin = max(0.012, 1.3 * pixel);
  let on_edge = 1 - smoothstep(0.35 * thin, 1.2 * thin, edge);
  let uneven = normalize(front + steps + 0.9 * on_edge * beyond);

  let taken = -log(clamp(stuff.wash, vec3f(0.01), vec3f(0.995))) * size / speck.each;
  let straight = saturate(dot(uneven, eye));
  let mirrored = 0.046 + 0.954 * pow(1 - straight, 5.0);
  var light = mirrored * room_round(reflect(-eye, uneven), speck.sight, 0.10);
  var way = refract(-eye, uneven, 1 / BENDS_QUARTZ);
  var left = vec3f(1 - mirrored);
  // What is milky in it throws light back by itself: near the ground, and in a thin veil where a crack has healed.
  let ground_light = mix(samples[which].dark, samples[which].light, 0.62) * 1.5 + 0.10;
  let milk = (samples[which].light * 0.7 + 0.24) * (0.55 + 0.45 * saturate(dot(front, speck.lamp) + 0.4));
  let veil_way = normalize(2 * chances(speck.own + 77) - 1 + vec3f(0.01, 0.02, 0.4));
  let has_veil = some.y > 0.45;
  // One that has no ground has grown freely, with an end on both sides. It is clear and of one colour all through.
  var stands = false;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    if (bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]).z < -0.95) { stands = true; }
  }
  for (var nth = 0; nth < MOST_THROWS; nth += 1) {
    var gone = 1e9;
    var out = front;
    for (var side = 0u; side < speck.sides.y; side += 1) {
      let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
      let toward = dot(way, flat.xyz);
      let there = (flat.w / size - dot(at, flat.xyz)) / max(toward, 1e-5);
      if (toward > 1e-5 && there < gone) {
        gone = there;
        out = flat.xyz;
      }
    }
    gone = max(gone, 0.0);
    // Its colour is strongest at its end.
    let middle = at + 0.5 * gone * way;
    let tip = select(0.75, smoothstep(-0.55, 0.85, middle.z), stands);
    let through = exp(-gone * taken * (0.08 + 1.35 * tip * tip));
    left *= sqrt(through);
    let clouds = hills(middle * 2.3 + 5 * some, 2.3 * pixel + 0.1);
    let fog = 1 - exp(-gone * select(0.0, 1.25, stands) * smoothstep(-0.30 + 0.4 * some.z, -0.95, middle.z + 0.45 * clouds.w));
    light += left * fog * milk;
    left *= 1 - fog;
    if (has_veil && nth < 2) {
      let toward = dot(way, veil_way);
      let there = (0.25 * (some.x - 0.5) - dot(at, veil_way)) / select(toward, 1e-4, abs(toward) < 1e-4);
      if (there > 0 && there < gone) {
        let place = at + there * way;
        let wisps = crumbling(place * 2.9 + 17 * some, 2.9 * pixel, 2);
        let much = 0.52 * smoothstep(0.02, 0.46, wisps.w) * smoothstep(0.75, 0.2, length(place));
        light += left * much * milk * 1.25;
        left *= 1 - much;
      }
    }
    at += gone * way;
    left *= sqrt(through);
    if (out.z < -0.9) {
      // What it stands on is dark here and pale there. Each side leads the eye to another part of it.
      light += left * ground_light * mix(0.22, 1.75, smoothstep(-0.16, 0.20, hills(vec3f(at.xy * 2.6, 9 * some.x), 2.6 * pixel + 0.05).w));
      left = vec3f(0);
      break;
    }
    let ripple = select(hills(at * 2.6 + 9 * some, 2.6 * pixel + 0.1).xyz * 0.02, vec3f(0, 0, 0.05) * hills(vec3f(at.x * 0.9, at.y * 0.9, at.z * 15) + 7 * some, 15 * pixel + 0.1).z, abs(out.z) < 0.3);
    var side_out = normalize(out + ripple);
    if (dot(side_out, way) < 0.01) { side_out = out; }
    let leaves = refract(way, -side_out, BENDS_QUARTZ);
    var back = 1.0;
    if (dot(leaves, leaves) > 0.5) {
      back = 0.046 + 0.954 * pow(1 - saturate(dot(leaves, side_out)), 5.0);
      light += left * (1 - back) * room_round(leaves, speck.sight, 0.10);
    }
    left *= back;
    if (max(left.r, max(left.g, left.b)) < 0.04) { break; }
    way = reflect(way, side_out);
    at -= 1e-4 * out;
  }
  light += left * mix(samples[which].dark, samples[which].light, 0.45);
  if (!stands) {
    let falls = saturate((dot(front, speck.lamp) + 0.25) / 1.25);
    light += stuff.wash * (0.20 + 0.62 * falls * falls);
  }
  // Every edge is a fine line of light.
  light += on_edge * (0.10 + 0.55 * saturate(dot(normalize(front + beyond), speck.lamp))) * (samples[which].light + 0.25) * min(1.0, 0.016 / thin + 0.14);
  light /= 1 + 0.12 * max(light.r, max(light.g, light.b));
  return clear_light(light, max(stuff.rough, 0.13), uneven);
}

// Garnet, or what else grows with twelve such sides. The middle of the piece is where the crystal began, and `wide` is how far
// each of its sides lies from there. On a side that goes through it, one sees how it grew: ring round ring, each in the
// shape that it had at the time, and each a little different from the last.
const BENDS_GARNET = 1.79;

struct Twelve {
  // The two sides that a place lies nearest to: how far out it lies toward each, where 1 is on it, and their ways.
  first: f32,
  second: f32,
  out: vec3f,
  beside: vec3f,
}

fn twelve_at(at: vec3f) -> Twelve {
  var found = Twelve(-1e9, -1e9, vec3f(0, 0, 1), vec3f(0, 0, 1));
  for (var nth = 0; nth < 6; nth += 1) {
    let turned_by = nth % 3;
    let other = select(1.0, -1.0, nth > 2);
    var way = vec3f(1, other, 0);
    if (turned_by == 1) { way = vec3f(0, 1, other); }
    if (turned_by == 2) { way = vec3f(other, 0, 1); }
    way *= 0.70710678;
    let far = dot(at, way);
    way *= select(-1.0, 1.0, far >= 0);
    if (abs(far) > found.first) {
      found.second = found.first;
      found.beside = found.out;
      found.first = abs(far);
      found.out = way;
    } else if (abs(far) > found.second) {
      found.second = abs(far);
      found.beside = way;
    }
  }
  return found;
}

// How far a line of sight runs inside of the twelve sides, and the side that it comes to.
fn within_twelve(at: vec3f, way: vec3f) -> vec4f {
  var gone = vec4f(0, 0, 1, 1e9);
  for (var nth = 0; nth < 6; nth += 1) {
    let turned_by = nth % 3;
    let other = select(1.0, -1.0, nth > 2);
    var side = vec3f(1, other, 0);
    if (turned_by == 1) { side = vec3f(0, 1, other); }
    if (turned_by == 2) { side = vec3f(other, 0, 1); }
    side *= 0.70710678;
    var toward = dot(way, side);
    if (toward < 0) {
      side = -side;
      toward = -toward;
    }
    let there = (1 - dot(at, side)) / max(toward, 1e-5);
    if (there < gone.w) { gone = vec4f(side, there); }
  }
  gone.w = max(gone.w, 0.0);
  return gone;
}

// The colour of one ring, by how far out it lies. It began warm, grew dark, and ended pale.
fn ring_at(at: vec3f, pixel: f32, wash: vec3f) -> vec4f {
  let wavy = hills(at * 2.4 + 5, 2.4 * pixel);
  let shape = twelve_at(at).first;
  let round = 1.04 * length(at);
  let grown_to = mix(round, shape, smoothstep(0.10, 0.42, shape)) + 0.016 * wavy.w;
  let stage = 17 * grown_to + 1.3 * sin(9 * grown_to) + 0.6 * sin(31 * grown_to + 1);
  let nth = floor(stage);
  let within = stage - nth;
  let own = chances(u32(max(nth, 0.0)) * 5 + 77);
  let soft = clamp(17 * pixel, 0.02, 0.5);
  let next = chances(u32(max(nth, 0.0) + 1) * 5 + 77);
  let tone = mix(own, next, smoothstep(1 - soft, 1.0, within));
  let early = smoothstep(0.42, 0.05, grown_to);
  let late = smoothstep(0.80, 0.97, grown_to);
  var colour = mix(wash, wash * vec3f(1.45, 15.0, 1.2), 0.85 * early);
  colour = mix(colour, wash * vec3f(1.35, 2.4, 2.2), 0.70 * late);
  colour *= mix(0.55, 1.40, tone.x) * mix(vec3f(1.0, 0.75, 1.35), vec3f(1.0, 1.55, 0.75), tone.y);
  // Finer rings within each, and a line where the growth has stood still for a while.
  let finer = hills(vec3f(grown_to * 37, 0.4, 0.6), 37 * pixel).w;
  let finest = hills(vec3f(grown_to * 131, 0.6, 0.2), 131 * pixel).w;
  colour *= 1 + 0.55 * finer + 0.38 * finest;
  let line = (1 - smoothstep(0.0, max(0.09, 1.6 * soft), within)) * step(0.35, own.z);
  return vec4f(colour * (1 - 0.42 * line), grown_to);
}

fn grown(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let size = speck.each;
  let pixel = speck.pixel / size;
  let eye = speck.eye;
  var at = speck.place / size;
  let sides = twelve_at(at);
  let taken = -log(clamp(stuff.wash, vec3f(0.004), vec3f(0.98)));

  if (sides.first > 0.975 && dot(sides.out, speck.facing) > 0.5) {
    // Outside. Low steps run round each side, one inside the other, as the last layers have left them.
    let front = sides.out;
    let edge = (1 - sides.second) / 0.866;
    let stage = sides.second * 13 + 0.35 * hills(at * 3.1, 3.1 * pixel).w;
    let rise = smoothstep(0.0, 0.16, fract(stage)) * smoothstep(0.34, 0.18, fract(stage)) * smoothstep(1.0, 3.0, 0.012 / pixel);
    let thin = max(0.010, 1.2 * pixel);
    let on_edge = 1 - smoothstep(0.35 * thin, 1.2 * thin, edge);
    let swells = hills(at * 1.7 + 3, 1.7 * pixel).xyz;
    let uneven = normalize(front + 0.030 * swells + 0.10 * rise * level_with(sides.beside, front) + 0.9 * on_edge * sides.beside);
    let mirrored = 0.080 + 0.92 * pow(1 - saturate(dot(uneven, eye)), 5.0);
    var light = mirrored * room_round(reflect(-eye, uneven), speck.sight, 0.10);
    var way = refract(-eye, uneven, 1 / BENDS_GARNET);
    var left = vec3f(1 - mirrored);
    for (var nth = 0; nth < 5; nth += 1) {
      let ahead = within_twelve(at, way);
      let middle = at + 0.5 * ahead.w * way;
      left *= exp(-ahead.w * 0.21 * taken * (0.9 + 0.7 * hills(middle * 1.9, 0.1).w));
      at += ahead.w * way;
      let side_out = normalize(ahead.xyz + 0.02 * hills(at * 2.1 + 7, 0.1).xyz);
      let leaves = refract(way, -side_out, BENDS_GARNET);
      var back = 1.0;
      if (dot(leaves, leaves) > 0.5) {
        back = 0.08 + 0.92 * pow(1 - saturate(dot(leaves, side_out)), 5.0);
        light += left * (1 - back) * room_round(leaves, speck.sight, 0.10);
      }
      left *= back;
      way = reflect(way, side_out);
      at -= 1e-4 * ahead.xyz;
    }
    light += left * (samples[which].light + 0.1);
    // A little of the light is thrown back by what lies in it. So its sides can be told apart in the shade too.
    let falls = saturate((dot(front, speck.lamp) + 0.25) / 1.25);
    light += stuff.wash * (0.06 + 0.26 * falls * falls);
    light += on_edge * vec3f(1.0, 0.30, 0.28) * (0.04 + 0.30 * saturate(dot(normalize(front + sides.beside), speck.lamp)));
    light /= 1 + 0.12 * max(light.r, max(light.g, light.b));
    return clear_light(light, max(stuff.rough, 0.08), uneven);
  }

  // A side that goes through it, polished. The eye sinks in a little, so what lies deeper shows too, and moves behind the rest.
  let into = refract(-eye, speck.facing, 1 / BENDS_GARNET);
  let here = ring_at(at, pixel, stuff.wash);
  let deeper = ring_at(at + 0.055 * into, 1.5 * pixel, stuff.wash);
  var wash = 0.42 * here.rgb + 0.24 * deeper.rgb;
  let cloud = crumbling(at * 3.7 + 2, 3.7 * pixel, 3);
  wash *= 1 + 0.22 * cloud.w;
  // The polish mirrors the lamp in one small spot, and not all over a side. Else that would hide the rings.
  let glare = level_with(normalize(speck.lamp + eye), speck.facing);
  let facing = normalize(speck.facing + 0.006 * cloud.xyz - 0.30 * glare / max(length(glare), 0.20));
  let rough = max(stuff.rough, 0.13);
  // Where two sides grew against each other there is a faint seam from the middle outward.
  let shape = twelve_at(at);
  let seam = 1 - smoothstep(0.0, max(0.010, 1.5 * pixel), (shape.first - shape.second) * 0.8);
  wash *= 1 + 0.16 * seam * smoothstep(0.12, 0.35, here.a);
  // Silk: needles finer than a hair, which all lie along three ways.
  for (var nth = 0; nth < 3; nth += 1) {
    let turn = 1.0472 * f32(nth) + 0.35;
    let deep = at + 0.012 * f32(nth + 1) * into;
    let flat = vec2f(dot(deep, normalize(cross(speck.facing, vec3f(0.31, 0.22, 0.92)))), dot(deep, normalize(cross(speck.facing, cross(speck.facing, vec3f(0.31, 0.22, 0.92))))));
    let along = vec2f(cos(turn), sin(turn));
    let on = vec2f(dot(flat, along) / 0.050, dot(flat, vec2f(-along.y, along.x)) / 0.0085) + 31 * f32(nth);
    let cell = floor(on);
    let chance_of = chances(corner_seed(vec3i(vec2i(cell), 9 + nth)));
    let from_middle = on - cell - 0.5 - 0.3 * (chance_of.xy - 0.5);
    let thin = max(0.05, 0.9 * pixel / 0.0085);
    let needle = (1 - smoothstep(0.4 * thin, thin, abs(from_middle.y))) * (1 - smoothstep(0.18, 0.34, abs(from_middle.x))) * step(chance_of.z, 0.13) * smoothstep(3.0, 1.0, pixel / 0.0014);
    wash += needle * vec3f(0.34, 0.13, 0.05) * min(1.0, 0.09 / thin);
  }
  // Dust of other minerals, that it closed in as it grew. In some rings there is more of it.
  let grain = lying_at(at / 0.045 + 7, 0.22, 0.05, 0.22);
  let speckle = smoothstep(0.0, 0.3, grain.inside) * smoothstep(1.0, 3.0, 0.006 / pixel);
  let sort = chances(grain.own + 3);
  wash = mix(wash, mix(vec3f(0.035, 0.012, 0.014), vec3f(0.74, 0.52, 0.34), step(0.55, sort.x)), 0.80 * speckle);
  return Looked(clamp(wash, vec3f(0.003), vec3f(0.92)), rough, facing, 0.05, 0);
}

// Bare metal of a crystal that grows in cubes, with fine stripes on each side. On two sides that meet they run across each
// other, as on pyrite.
fn striped(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = (speck.place - speck.middle) / speck.radius;
  let pixel = speck.pixel / speck.radius;
  let far = abs(speck.facing);
  var along = vec3f(0, 0, 1);
  if (far.x > max(far.y, far.z)) { along = vec3f(0, 1, 0); }
  if (far.z > max(far.x, far.y)) { along = vec3f(1, 0, 0); }
  let across = dot(at, along);
  let broad = hills(vec3f(across * 7, 0.3, 0.6) + 5 * speck.same, 7 * pixel);
  let fine = hills(vec3f(across * 31, 0.7, 0.1) + 3 * speck.same, 31 * pixel);
  let cloud = crumbling(at * 2.6 + 9 * speck.same, 2.6 * pixel, 2);
  let facing = normalize(speck.facing + along * (0.055 * broad.x + 0.050 * fine.x) + 0.018 * cloud.xyz);
  let wash = stuff.wash * (1 + 0.10 * cloud.w + 0.12 * fine.w);
  return Looked(clamp(wash, vec3f(0.02), vec3f(0.97)), max(stuff.rough + 0.10 * cloud.y * 0.3, 0.10), facing, 0, 0.62);
}
