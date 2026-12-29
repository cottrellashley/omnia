// Crystals that keep time: how one has grown, coat on coat, and the scars that atoms leave in it when they burst.
//
// The looks `zoned` and `tracked` belong to a crystal with four sides along z and a point with four sides at each end. The recipe
// gives half its thickness in the field `wide`, and the middle of the piece is the middle of the crystal. The y axis is the way that
// the cut faces.

// Which way the sides of a point lean, and how far the crystal reaches along z, in halves of its thickness.
const POINT_LEANS = vec2f(0.6712, 0.7413);
const POINT_ENDS = 2.647;

// How far out a place lies in such a crystal: 0 in its middle, and 1 on its outside. The places with one number were its
// outside once.
fn grown_out(at: vec3f) -> f32 {
  let flat = max(abs(at.x), abs(at.y));
  return max(flat, (POINT_LEANS.x * flat + POINT_LEANS.y * abs(at.z)) / (POINT_LEANS.y * POINT_ENDS));
}

// Bands side by side with sharp edges, light and dark by turns, each as wide and as light as it likes. Tells how light it is
// at a place, where one band is about 1 wide.
fn growth_band(along: f32, soft: f32, seed: f32) -> f32 {
  let nearest = round(along);
  let ends = nearest + 0.72 * (chance(u32(nearest + seed + 7000)) - 0.5);
  let light = mix(tone_of_band(nearest - 1, seed), tone_of_band(nearest, seed), smoothstep(-0.5 * soft, 0.5 * soft, along - ends));
  return mix(0.5, light, smoothstep(1.1, 0.4, soft));
}

fn tone_of_band(nth: f32, seed: f32) -> f32 {
  let own = chance(u32(nth + seed + 9000));
  return select(0.10 + 0.42 * own, 0.58 + 0.42 * own, fract(nth / 2) > 0.25);
}

// How light the crystal is at a place that a knife went through: broad bands from its middle outward, and its points a little darker.
fn tone_of_growth(at: vec3f, pixel: f32) -> f32 {
  let out = grown_out(at);
  let broad = growth_band(out * 8.6, max(1.2 * pixel * 8.6, 0.42), 0);
  let flat = max(abs(at.x), abs(at.y));
  return (0.06 + 0.66 * broad) * mix(1.0, 0.80, step(flat, out - 0.0005));
}

// A line of light at the end of each band, some strong and some hardly there. Tells how much light there is, from 0 to 1. `soft`
// is how wide a pixel is beside one band.
fn growth_line(along: f32, soft: f32, wide: f32, seed: f32) -> f32 {
  let nearest = round(along);
  let own = chances(u32(nearest + seed + 5000));
  let ends = nearest + 0.76 * (own.x - 0.5);
  let half = wide * mix(0.4, 1.6, own.y);
  let away = abs(along - ends);
  let covers = smoothstep(half + 0.6 * soft, max(half - 0.6 * soft, 0.0), away) * min(1.0, 2 * half / max(soft, 1e-5));
  return covers * mix(0.12, 1.0, own.z * own.z);
}

fn lines_of_growth(out: f32, pixel: f32) -> f32 {
  let strong = growth_line(out * 13, 13 * pixel, 0.036, 100);
  let fine = growth_line(out * 47, 47 * pixel, 0.06, 400);
  let finest = growth_line(out * 210, 210 * pixel, 0.09, 1300);
  // The finer ones come only as one gets close. From afar they would lie as a grain over everything.
  return max(strong, max(0.62 * fine * smoothstep(0.26, 0.12, 47 * pixel), 0.36 * finest * smoothstep(0.26, 0.12, 210 * pixel)));
}

// A colour from deep to pale, about the wash in the middle.
fn gold_of(wash: vec3f, tone: f32) -> vec3f {
  let deep = wash * vec3f(0.11, 0.045, 0.02);
  let pale = 0.60 * mix(wash, vec3f(1.0, 0.50, 0.07), 0.50);
  return mix(mix(deep, wash * vec3f(0.30, 0.24, 0.12), smoothstep(0.0, 0.50, tone)), pale, smoothstep(0.50, 1.0, tone));
}

const LINES_ARE = vec3f(1.0, 0.62, 0.16);

// The flat side that a speck lies on, without the round edge that the light has made of it.
fn side_of_crystal(speck: Speck) -> vec3f {
  let at = speck.place - speck.middle;
  var front = speck.facing;
  var nearest = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let away = abs(flat.w - dot(at, flat.xyz)) + 0.02 * speck.radius * (1 - dot(flat.xyz, speck.facing));
    if (away < nearest) {
      nearest = away;
      front = flat.xyz;
    }
  }
  return front;
}

// The way that a line inside a solid with flat sides has to go until it comes out, and the side that it comes to.
fn way_out(speck: Speck, at: vec3f, way: vec3f) -> vec4f {
  var gone = 1e9;
  var out = -way;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let toward = dot(way, flat.xyz);
    let there = (flat.w - dot(at, flat.xyz)) / max(toward, 1e-5);
    if (toward > 1e-5 && there < gone) {
      gone = there;
      out = flat.xyz;
    }
  }
  return vec4f(out, max(gone, 0.0));
}

// The light that comes out of a clear stone toward the eye. It has run from side to side within, and has taken on colour on the
// way: `takes` is how much of each colour is lost over one radius of the stone.
fn light_of_stone(speck: Speck, front: vec3f, takes: vec3f, bends: f32) -> vec3f {
  let eye = speck.eye;
  let straight = saturate(dot(front, eye));
  let mirrored = 0.07 + 0.93 * pow(1 - straight, 5.0);
  var light = mirrored * light_round(reflect(-eye, front), 0.10);
  var at = speck.place - speck.middle;
  var way = refract(-eye, front, 1 / bends);
  var left = 1 - mirrored;
  var far = 0.0;
  for (var nth = 0; nth < 5; nth += 1) {
    let ends = way_out(speck, at, way);
    at += ends.w * way;
    far += ends.w / speck.radius;
    let leaves = refract(way, -ends.xyz, bends);
    if (dot(leaves, leaves) > 0.5) {
      let back = 0.07 + 0.93 * pow(1 - saturate(dot(leaves, ends.xyz)), 5.0);
      light += left * (1 - back) * exp(-far * takes) * light_round(leaves, 0.42);
      left *= back;
      if (left < 0.04) { break; }
    }
    way = reflect(way, ends.xyz);
    at -= 1e-4 * speck.radius * ends.xyz;
  }
  return light + left * exp(-far * takes) * 0.8 * samples[which].light;
}

// A clear stone of a deep colour, with flat sides that mirror each other in its depth: garnet, zircon.
fn gemmed(speck: Speck, plainly: Looked) -> Looked {
  if (speck.sides.y == 0) { return plainly; }
  let front = side_of_crystal(speck);
  let place = speck.place / speck.radius + 9 * speck.same;
  let uneven = normalize(front + 0.05 * cloudy(place, 1.1, speck.pixel / speck.radius, 0.5));
  let takes = -log(clamp(speck.stuff.wash, vec3f(0.004), vec3f(0.98)));
  let light = light_of_stone(speck, uneven, 0.62 * takes, 1.45);
  var out = plainly;
  // A part of it is lit by the lamp as any stone is, so that it has a body and stands in the shade of others.
  out.facing = normalize(mix(speck.facing, uneven, 0.4));
  out.rough = speck.stuff.rough;
  out.wash = max(mix(speck.stuff.wash, light, 0.40), vec3f(0.002));
  let most = max(out.wash.r, max(out.wash.g, out.wash.b));
  out.glow = 0.30 * max(light.r, max(light.g, light.b)) / max(most, 0.02) + speck.stuff.glow;
  return out;
}

// A bead of clear stone. The light that shows in it comes from the other side, upside down, and its rim is dark.
fn light_of_bead(speck: Speck, takes: vec3f, bends: f32) -> vec3f {
  let way = through_round(-speck.eye, speck.facing, bends);
  let straight = saturate(dot(speck.facing, speck.eye));
  return light_round(way, 0.25) * exp(-takes * (0.25 + 1.1 * straight)) * (0.35 + 0.65 * smoothstep(0.05, 0.6, straight));
}

// A crystal that was cut open. On the cut one sees how it grew: bands that follow its outline, as they light up under a beam of
// electrons. Its outside is clear, and the light runs about in it. What is round is the older heart that it grew on.
fn zoned(speck: Speck, plainly: Looked) -> Looked {
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let front = side_of_crystal(speck);
  let clears = -log(clamp(speck.stuff.wash, vec3f(0.004), vec3f(0.98)));
  var out = plainly;
  if (speck.sides.y == 0) {
    let worn = cloudy(at, 0.30, pixel, 0.5);
    let layers = growth_line((0.80 * at.x + 0.42 * at.z + 0.30 * at.y) * 15 + 60, 15 * pixel, 0.06, 2100);
    out.facing = normalize(speck.facing + 0.05 * worn);
    let light = light_of_bead(speck, 0.8 * clears, 1.5);
    out.wash = 0.30 * speck.stuff.wash * (1 + 0.25 * worn.x) + 0.45 * light + 0.05 * layers * LINES_ARE;
    out.glow = 0.55 * max(light.r, max(light.g, light.b)) + 0.05 * layers + speck.stuff.glow;
    out.rough = speck.stuff.rough;
    return out;
  }
  if (grown_out(at) > 0.9965 || front.y < 0.5) {
    let steps = growth_band(at.z * 17 + 60, max(17 * pixel, 0.1), 40) - 0.5;
    let uneven = normalize(front + vec3f(0, 0, 0.05 * steps) + 0.02 * cloudy(at, 0.9, pixel, 0.5));
    let light = light_of_stone(speck, uneven, 2.1 * clears, 1.6);
    let ends = growth_line(at.z * 11 + 70, 11 * pixel, 0.03, 3100);
    out.facing = normalize(mix(speck.facing, uneven, 0.5));
    out.rough = 0.16;
    out.wash = max(mix(0.30 * speck.stuff.wash, 0.62 * light, 0.60), vec3f(0.002)) + 0.10 * ends * LINES_ARE;
    let most = max(out.wash.r, max(out.wash.g, out.wash.b));
    out.glow = 0.17 * max(light.r, max(light.g, light.b)) / max(most, 0.02) + 0.10 * ends;
    return out;
  }
  // Beneath the cut the stone is clear, and the light of its far sides comes up through it.
  let light = light_of_stone(speck, front, 0.9 * clears, 1.6);
  let grown = tone_of_growth(at, pixel);
  let lines = lines_of_growth(grown_out(at), pixel);
  // So does the glow of the heart, which is redder than the rest.
  let warm = exp(-3.4 * max(length(at * vec3f(1, 1, 0.55)) - 0.25, 0.0));
  let body = gold_of(speck.stuff.wash, grown) + 0.30 * light + vec3f(0.42, 0.075, 0.006) * warm;
  out.wash = mix(body, LINES_ARE, 0.70 * lines);
  out.rough = 0.22;
  out.glow = speck.stuff.glow * (0.3 + grown) + 0.42 * lines;
  return out;
}

// How close a line comes to a stretch of another one: how far along the first that is, and how far apart they are there.
fn near_line(start: vec3f, way: vec3f, long: f32, middle: vec3f, along: vec3f, half: f32) -> vec2f {
  let between = start - middle;
  let same = dot(way, along);
  let first = dot(way, between);
  let second = dot(along, between);
  let there = clamp((second - same * first) / max(1 - same * same, 1e-5), -half, half);
  let here = clamp(dot(middle + there * along - start, way), 0.0, long);
  return vec2f(here, distance(start + here * way, middle + there * along));
}

// A piece out of such a crystal, from so close that light goes a long way into it. In it lie the tracks of atoms that have
// burst: straight lines, at all depths and in all ways.
fn tracked(speck: Speck, plainly: Looked) -> Looked {
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let front = side_of_crystal(speck);
  var out = plainly;
  let grown = tone_of_growth(at, pixel);
  let own_lines = lines_of_growth(grown_out(at), pixel);
  var body = gold_of(speck.stuff.wash, grown);

  // Into the depth, and once back from the far side.
  let radius = speck.radius;
  var start = speck.place - speck.middle;
  var way = refract(-speck.eye, front, 1 / 1.45);
  var far = 0.0;
  var deep = vec3f(0);
  var left = 1.0;
  var lines = 0.0;
  var halo = 0.0;
  for (var turn = 0; turn < 2; turn += 1) {
    let ends = way_out(speck, start, way);
    for (var nth = 0; nth < 5; nth += 1) {
      let there = ends.w * (f32(nth) + 0.5) / 5;
      let place = (start + there * way + speck.middle) / speck.each;
      let seen_soft = max(pixel, 0.10 * ends.w / speck.each);
      let part = exp(-1.15 * (far + there) / radius);
      let tone = growth_band(grown_out(place) * 8.6, max(8.6 * seen_soft, 0.02), 0);
      deep += part * gold_of(speck.stuff.wash, 0.10 + 0.9 * tone) * left / 5;
    }
    for (var nth = 0u; nth < 5u; nth += 1) {
      let some = 2 * chances(nth * 97 + 31) - 1;
      let more = 2 * chances(nth * 53 + 11) - 1;
      let lies = radius * vec3f(0.52, 0.40, 0.52) * some;
      let along = normalize(more + vec3f(0.01, 0, 0.02));
      let met = near_line(start, way, ends.w, lies, along, 0.62 * radius);
      let wide = max(0.0016 * radius, 0.9 * speck.pixel);
      let shows = left * exp(-0.8 * (far + met.x) / radius);
      lines += shows * smoothstep(wide, 0.25 * wide, met.y);
      halo += shows * exp(-abs(met.y) / (0.030 * radius));
    }
    far += ends.w;
    start += ends.w * way - 1e-4 * radius * ends.xyz;
    way = reflect(way, ends.xyz);
    left *= 0.55;
  }
  let takes = -log(clamp(speck.stuff.wash, vec3f(0.004), vec3f(0.98)));
  let light = light_of_stone(speck, front, 1.7 * takes, 1.5);
  body = 0.85 * mix(body, deep * 1.1, 0.55) + 0.24 * light;
  body = mix(body, LINES_ARE, 0.42 * own_lines);

  // One track has been widened with hot lye, and is a sharp narrow channel in the side that was cut.
  if (front.y > 0.8) {
    let run = (speck.place - speck.middle).xz / radius - vec2f(0.33, 0.04);
    let ahead = vec2f(-0.42, 0.9075);
    let along = dot(run, ahead) / 0.44;
    let aside = dot(run, vec2f(ahead.y, -ahead.x));
    let half = 0.040 * (1 - along * along);
    if (half > 0 && abs(aside) < half) {
      let share = aside / half;
      out.wash = body * mix(0.10, 0.75, share * share);
      let leans = select(-1.0, 1.0, share < 0);
      out.facing = normalize(speck.facing + 1.5 * leans * vec3f(ahead.y, 0, -ahead.x));
      out.rough = 0.22;
      out.glow = 0.03;
      return out;
    }
    body = mix(body, gold_of(speck.stuff.wash, 1.1), smoothstep(half + 0.012, half + 0.004, abs(aside)) * step(0.0, half));
  }
  let fire = vec3f(1.0, 0.80, 0.46);
  let shines = saturate(0.62 * lines + 0.075 * halo);
  out.wash = mix(body, fire, shines);
  out.facing = speck.facing;
  out.rough = 0.28;
  out.glow = speck.stuff.glow * (0.4 + 0.8 * grown) + 0.26 * own_lines + 1.5 * shines;
  return out;
}

// A track as a line of light. On each beat it is made anew, at a moment of its own: in its middle an atom bursts, and the two
// halves fly apart. Then it grows faint. The track runs along z, and is `wide` long from its middle to its end.
fn raced(speck: Speck, plainly: Looked) -> Looked {
  var out = plainly;
  let along = abs(speck.place.z) / speck.each;
  let clock = fract(picture.beat + chance(speck.own + 5));
  let head = clock / 0.16;
  let since = clock - 0.16 * along;
  let burns = select(0.0, exp(-since / 0.16), since > 0);
  let spark = exp(-abs(along - head) * 26) * step(clock, 0.17);
  let flash = exp(-along * 9) * exp(-clock / 0.05);
  out.glow = speck.stuff.glow * (0.45 + 1.5 * burns) + 3.0 * spark + 2.5 * flash;
  out.wash = mix(speck.stuff.wash, vec3f(1.0, 0.95, 0.82), saturate(burns + spark + flash));
  return out;
}

// Which atom lies nearest in a frame that is 1 wide: the way from its middle, and how far off that is. Where the frame has been
// upset, each lies anyhow.
fn nearest_atom(at: vec3f, upset: f32) -> vec4f {
  let corner = floor(at);
  var least = 9.0;
  var way = vec3f(0);
  for (var nth = 0; nth < 8; nth += 1) {
    let cell = vec3i(corner) + vec3i(nth & 1, (nth >> 1) & 1, nth >> 2);
    let bits = corner_seed(cell);
    let own = vec3f(vec3u(bits, bits >> 10, bits >> 20) & vec3u(1023)) / 1023 - 0.5;
    let between = at - vec3f(cell) - 0.9 * upset * own;
    let square = dot(between, between);
    if (square < least) {
      least = square;
      way = between;
    }
  }
  return vec4f(way, sqrt(least));
}

// Fine lines side by side. They are 1 apart, or 2, or 4 and so on: always as many as the picture can show.
fn ruled(along: f32, pixel: f32) -> f32 {
  let level = max(log2(pixel * 7), 0.0);
  let low = exp2(floor(level));
  return max((1 - fract(level)) * one_rule(along / low, pixel / low), one_rule(along / (2 * low), pixel / (2 * low)));
}

fn one_rule(along: f32, pixel: f32) -> f32 {
  let away = abs(along - round(along));
  let half = max(0.05, 0.5 * pixel);
  return smoothstep(half + 0.5 * pixel, max(half - 0.5 * pixel, 0.0), away);
}

// The way that the track runs which such a crystal holds: through the middle of its piece.
const TRACK_RUNS = vec3f(0.8192, 0, 0.5736);

// How far a place lies inside of a scar, in widths of the frame: of the track in the middle, or of a small round one.
fn inside_scar(at: vec3f) -> f32 {
  let from_track = 6.05 - length(at - TRACK_RUNS * dot(at, TRACK_RUNS));
  return max(from_track, 3.8 - 21.0 * nearest_ball(at / 21.0 + 3.7).w);
}

// A crystal so close that its atoms show as beads in rows. A track runs through the middle of its piece, 8 nm wide, and small round
// scars lie anywhere. In them no row is left, and they glow. All is told in widths of the frame, of which `wide` is one.
fn scarred(speck: Speck, plainly: Looked) -> Looked {
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  var out = plainly;
  let is_round = speck.sides.y == 0;
  let ragged = 0.9 * waves(at / 2.1).x + 0.5 * waves(at / 0.93 + 7).y;
  let inside = select(inside_scar(at) + 1.1 * ragged, 3.0, is_round);
  let edge = max(0.35, 1.5 * pixel);
  let hurt = smoothstep(-edge, edge, inside);

  // The atoms: two sorts of rows by turns.
  let frame = vec3f(2.0, 2.0, 2.209);
  let atom = nearest_atom(at * frame + vec3f(0, 0.02, 0), smoothstep(-0.9, 0.7, inside));
  let shows = smoothstep(0.17, 0.075, pixel);
  let bead = saturate(1 - atom.w / 0.62);
  let sort = select(0.0, 1.0, fract(round(at.x * frame.x) / 2) > 0.25);

  // From afar a fine line stands for one row, or for some of them. It bends where a scar pushes it aside.
  let bent = at + 0.9 * smoothstep(-6.0, 0.0, inside) * waves(at / 7.0 + 2);
  let faces = 1 - smoothstep(vec3f(0.5), vec3f(0.8), abs(speck.facing));
  let lines = max(faces.x * ruled(bent.x, pixel), faces.y * ruled(bent.y, pixel)) * (1 - shows);

  // What is upset glows like a coal: a dark crust, and light in its cracks.
  let crust = waves(at / 1.9 + 3) + 0.5 * waves(at / 0.8 + 8);
  let cracks = pow(saturate(1 - 1.25 * abs(crust.z)), 3.0);
  let ember = mix(vec3f(0.15, 0.014, 0.003), vec3f(1.0, 0.24, 0.018), cracks);

  // The crystal is clear. Its far sides send light up through it, and the scars in its depth shine through.
  var depth = vec3f(0);
  if (!is_round) {
    let front = side_of_crystal(speck);
    depth = 0.16 * light_of_stone(speck, front, -log(clamp(speck.stuff.wash, vec3f(0.004), vec3f(0.98))), 1.6);
    let way = refract(-speck.eye, front, 1 / 1.6);
    for (var nth = 1; nth <= 6; nth += 1) {
      let there = 3.2 * f32(nth);
      let found = inside_scar(at + there * way);
      depth += vec3f(1.0, 0.22, 0.02) * smoothstep(-2.6, 2.4, found) * exp(-0.13 * there) * 0.17;
    }
  }
  let gold = gold_of(speck.stuff.wash, mix(0.30, mix(0.60, 1.0, sort), shows));
  var wash = mix(gold, LINES_ARE, 0.45 * lines) + depth * (1 - 0.6 * shows);
  wash = mix(wash, ember, hurt) * mix(1.0, 0.36 + 1.05 * smoothstep(0.0, 0.42, bead), shows);
  out.wash = wash * (1 + 0.10 * cloudy(at, 60.0, pixel, 0.5).x);
  out.facing = normalize(speck.facing + 1.35 * shows * atom.xyz + 0.62 * hurt * (1 - 0.5 * shows) * waves(at / 1.5));
  out.rough = mix(0.22, 0.38, hurt);
  out.glow = speck.stuff.glow + 0.24 * lines * (1 - hurt) + hurt * (0.10 + 0.42 * cracks) + 0.10 * (1 - hurt) * max(depth.r - 0.1, 0.0);
  return out;
}

// What the core of a heavy atom throws out: two of each of its two sorts of parts, as one. The form is one large clear ball round
// the whole sample, and all of this is told in shares of its radius. The four lie at the side of the core, tremble there for half a
// beat, tear loose, leave a streak behind them, and are gone.
fn thrown_out(speck: Speck, plainly: Looked) -> Looked {
  let radius = max(length(speck.place), 1e-9);
  let start = speck.place / radius;
  let way = -speck.eye;
  let clock = picture.beat;
  let leaves = vec3f(0.80, -0.36, 0.48);
  // It trembles, swells out, and then flies.
  let flies = max(clock - 0.52, 0.0) / 0.30;
  let out_there = 0.300 + 0.03 * smoothstep(0.30, 0.52, clock) + 1.9 * flies * flies;
  let shows = smoothstep(0.0, 0.10, clock) * (1 - smoothstep(0.55, 0.95, out_there));
  let middle = leaves * out_there;
  let turn = TURN * (clock * 3);
  let first = normalize(cross(leaves, vec3f(0, 0, 1)));
  let second = cross(leaves, first);
  let one = cos(turn) * first + sin(turn) * second;
  let two = cos(turn) * second - sin(turn) * first;
  var light = vec3f(0);
  for (var nth = 0; nth < 4; nth += 1) {
    let is_first = f32(1 - 2 * (nth & 1));
    let is_low = nth > 1;
    let aside = select(one, two, is_low) * is_first + leaves * select(0.7, -0.7, is_low);
    let place = middle + 0.036 * aside;
    let toward = place - start;
    let along = dot(toward, way);
    let away = length(toward - along * way) / 0.040;
    let colour = select(vec3f(0.30, 0.55, 1.0), vec3f(1.0, 0.50, 0.16), (nth & 1) == 0);
    light += colour * (1.5 * exp(-2.6 * away * away) + 0.18 * exp(-0.55 * away * away));
  }
  // The streak that it leaves behind.
  let line = near_line(start, way, 4.0, leaves * 0.5 * (0.30 + out_there), leaves, 0.5 * max(out_there - 0.30, 0.0));
  light += vec3f(1.0, 0.72, 0.40) * 0.5 * exp(-pow(line.y / 0.018, 2.0)) * smoothstep(0.0, 0.15, flies);
  light += vec3f(1.0, 0.78, 0.50) * 1.2 * exp(-pow(length(cross(leaves * 0.31 - start, way)) / 0.09, 2.0)) * exp(-pow((clock - 0.54) / 0.035, 2.0));
  light *= shows;
  var out = plainly;
  out.glow = 10;
  out.wash = light / (30.8 * (1 - pow(speck.stuff.clear, 1.6)));
  out.rough = 0;
  out.facing = speck.eye;
  return out;
}
