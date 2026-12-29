// The floor of a wood: whatever has fallen in many years, with moss, ferns, twigs and trunks. Broad leaves lie under trees
// that lose them, needles under conifers, and old fronds in the woods that were there before either.
const LEAVES = 0;
const NEEDLES = 1;
const FRONDS = 2;

const OLD_LEAVES = vec3f(0.175, 0.129, 0.089);
const OLD_NEEDLES = vec3f(0.15, 0.1, 0.071);
const OLD_FRONDS = vec3f(0.128, 0.1, 0.07);
const LITTER = select(select(OLD_LEAVES, OLD_NEEDLES, FALLS == NEEDLES), OLD_FRONDS, FALLS == FRONDS);
const DAMP_EARTH = vec3f(0.065, 0.049, 0.037);
const WOOD_MOSS = vec3f(0.09, 0.122, 0.048);
const PALE_MOSS = vec3f(0.205, 0.22, 0.1);
const FERN = vec3f(0.1, 0.15, 0.06);
const OLD_FERN = vec3f(0.215, 0.148, 0.09);
const BARK = vec3f(0.112, 0.092, 0.077);
// The crowns above it, as light as they are together with the shade between them. That is how dark a wood is from space, so it
// stays as it was on the globe, until its trees come out.
const CROWNS = select(select(vec3f(0.035, 0.049, 0.0185), vec3f(0.0285, 0.041, 0.0225), FALLS == NEEDLES), vec3f(0.036, 0.051, 0.02), FALLS == FRONDS);

// Lays fallen leaves over what is there, `half` as long as they are, on so many of the plates.
fn leaves_on(under: Bed, at: vec2f, turn: vec2f, half: f32, share: f32, pixel: f32) -> Bed {
  let one = strewn_at(at, NEAR, turn, half);
  let dice = one.dice;
  // It is widest near its stem and ends in a point. Some have lobes.
  let up = 0.5 + 0.5 * one.along;
  let lobes = 1 - 0.3 * step(0.6, dice.x) * (0.5 + 0.5 * cos(31 * up));
  let wide = half * (0.62 + 0.3 * dice.y) * sqrt(saturate(4 * up * (1 - up))) * (1.15 - 0.5 * up) * lobes;
  let from_rim = min(wide - abs(one.across), one.edge);
  let is_there = step(dice_of(fract(dice.z * 3.7)).x, share) * step(abs(one.along), 1);
  let much = is_there * saturate(0.5 + from_rim / pixel);
  let hides = is_there * smoothstep(-0.22 * half, 0, from_rim);
  let rib = line_in(abs(one.across), 0.016 * half, pixel);
  let beside = 0.28 * half;
  let slant = fract((one.along * half - 0.8 * abs(one.across)) / beside);
  let vein = line_in(abs(slant - 0.5) * beside, 0.008 * half, pixel);
  var colour = mix(vec3f(0.37, 0.275, 0.18), vec3f(0.31, 0.17, 0.1), step(0.35, dice.y));
  colour = mix(colour, vec3f(0.16, 0.115, 0.083), step(0.6, dice.y));
  colour = mix(colour, vec3f(0.47, 0.36, 0.17), step(0.86, dice.y));
  colour = mix(colour, vec3f(0.17, 0.195, 0.08), step(0.96, dice.y));
  // One half of it is darker, and its ribs are pale.
  colour *= (0.75 + 0.5 * dice.z) * (1 + 0.14 * sign(one.across));
  colour = mix(colour, 1.5 * colour + 0.03, max(rib, 0.6 * vein));
  // Where they are small in the picture, they run into each other.
  colour = mix(LITTER * 1.25, colour, 0.25 + 0.75 * smoothstep(0.3, 0.08, pixel / half));
  // It has dried into a shallow boat.
  let boat = one.aside * clamp(one.across / half, -1, 1) * (0.5 + 0.9 * dice.x) + 0.3 * (dice.xy - 0.5);
  let line = 0.4 * is_there * band(from_rim, -0.4 * pixel, 0.9 * pixel, pixel) * smoothstep(12, 40, half / pixel);
  return laid_on(under, colour, boat, much, hides, line);
}

// A fern as one sees it from above: fronds that arch out from its middle every way, each with small leaves on both sides. In
// the middle of some the next ones are still rolled up.
fn fern_on(under: Bed, at: vec2f, turn: vec2f, widest: f32, share: f32, pixel: f32) -> Bed {
  let one = middle_at(at, NEAR, turn);
  let dice = dice_of(one.z);
  if dice.x > share { return under; }
  let half = min(widest, 1.2 * one.w);
  let away = -one.xy;
  let far = max(length(away), 1e-4);
  let many = 9 + floor(6 * dice.y);
  let around = atan2(away.y, away.x) * 0.15915494 * many + dice.z;
  let nth = floor(around);
  let own = fract(0.618 * nth + dice.y);
  let turned = (around - nth - 0.5) * 6.2832 / many;
  let long = half * (0.66 + 0.34 * own);
  let up = far / long;
  let across = far * sin(turned + 0.3 * (own - 0.5) * up);
  // Each begins as a bare stalk, is widest before its middle, and ends in a point.
  let wide = 0.165 * long * smoothstep(0.07, 0.42, up) * pow(saturate(1.02 - up), 0.75);
  let step_of = 0.021 * half + 0.004;
  let reach = saturate(abs(across) / max(wide, 1e-4));
  let row = (far - 0.4 * abs(across)) / step_of;
  let beside = abs(fract(row) - 0.5) * step_of;
  let shows = smoothstep(0.5, 0.12, pixel / step_of);
  // Close by the small leaves have teeth.
  let tooth = 0.5 + 0.5 * cos(6.2832 * abs(across) / 0.0052 + 2 * fract(row));
  let leaflet = step_of * (0.5 * sqrt(saturate(1.05 - reach * reach)) - 0.13 * tooth * smoothstep(0.0016, 0.0006, pixel)) - beside;
  let rib = 0.0012 + 0.0045 * half * saturate(1.05 - up);
  let from_rim = max(mix(wide - abs(across), leaflet, shows), select(-1.0, rib - abs(across), up < 1));
  let much = saturate(0.5 + from_rim / pixel) * step(abs(across), wide + rib);
  let hides = smoothstep(-0.05 * half, 0, max(wide, rib) - abs(across)) * step(up, 1.03);
  var colour = mix(FERN, OLD_FERN, step(0.89, dice.z)) * (0.74 + 0.45 * own) * (0.72 + 0.5 * up);
  colour *= 1 + shows * (0.35 * (0.5 - 2 * beside / step_of) + 0.2 * (thrown(vec2i(i32(floor(row)), i32(nth))).x - 0.5));
  colour = mix(colour, mix(1.7 * colour, OLD_FERN, 0.45), line_in(abs(across), rib, pixel));
  let aside = vec2f(-away.y, away.x) / far;
  let leans = away / far * (0.75 - 1.6 * up + shows * 0.7 * (fract(row) - 0.5)) + 0.35 * sign(across) * aside;
  var bed = laid_on(under, colour, leans, much, hides, 0);
  if far < 0.075 && pixel < 0.004 && dice.z < 0.6 {
    // Three that are rolled up, like the head of a fiddle.
    let third = atan2(away.y, away.x) * 0.15915494 * 3 + 5 * dice.y;
    let angle = (fract(third) - 0.5) * 2.0943951;
    let from_it = far * vec2f(cos(angle), sin(angle)) - vec2f(0.03, 0);
    let out = length(from_it);
    let size = 0.014 + 0.008 * fract(0.618 * floor(third) + dice.x);
    let coil = fract(3.2 * out / size - atan2(from_it.y, from_it.x) * 0.15915494);
    let brown = mix(vec3f(0.155, 0.185, 0.075), vec3f(0.24, 0.155, 0.085), smoothstep(0.6, 0.95, coil));
    let is_roll = smoothstep(0.004, 0.002, pixel) * disc_in(out, size, pixel);
    let lit = brown * (0.45 + 0.85 * saturate(4 * coil * (1 - coil)));
    bed = laid_on(bed, lit, away / far * (coil - 0.5), is_roll, smoothstep(0.004, 0.002, pixel) * smoothstep(1.6 * size, size, out), 0);
  }
  return bed;
}

// Old needles that lie every way, two and two, as they have fallen. `half`: how long they are on each side of their middle.
fn needles_on(under: Bed, at: vec2f, turn: vec2f, half: f32, share: f32, pixel: f32) -> Bed {
  let one = lying_at(at, NEAR, turn, half);
  // At one end they are still joined, and from there on they go apart and bend.
  let up = 0.5 + 0.5 * one.along;
  let bend = 0.3 * half * (one.dice.y - 0.5) * (4 * up * (1 - up));
  let apart = half * (0.04 + 0.5 * one.dice.x) * up;
  let far = abs(abs(one.across - bend) - 0.5 * apart);
  let thick = 0.00085 * sqrt(saturate(9 * (1 - up)));
  let is_there = step(one.dice.z, share) * step(abs(one.along), 1);
  let much = is_there * line_in(far, thick, pixel);
  let own = fract(7 * one.dice.z);
  let colour = mix(vec3f(0.145, 0.088, 0.058), vec3f(0.37, 0.25, 0.15), own * own) * (0.85 + 0.3 * up);
  let hides = 0.8 * is_there * smoothstep(0.0035, thick, far) * smoothstep(0.004, 0.001, pixel);
  return laid_on(under, colour, 0.8 * one.aside * clamp((abs(one.across - bend) - 0.5 * apart) / 0.00085, -1, 1), much, hides, 0);
}

// Here and there a cone, with its scales.
fn cones_on(under: Bed, at: vec2f, pixel: f32) -> Bed {
  let one = lying_at(at, NEAR, vec2f(15, 7), 0.032);
  let is_there = step(one.dice.x, 0.3);
  let thick = 0.017 * sqrt(saturate(1 - one.along * one.along)) * (1.1 - 0.25 * one.along);
  let from_rim = thick - abs(one.across);
  let scale = fract(vec2f(5.5 * one.along + 160 * one.across, 5.5 * one.along - 160 * one.across));
  let high = min(scale.x, scale.y);
  let colour = vec3f(0.26, 0.175, 0.115) * (0.45 + 1.1 * high) * (0.8 + 0.4 * one.dice.z);
  let leans = -1.0 * one.aside * one.across / max(thick, 0.002) + 0.5 * one.way * (0.5 - high);
  return laid_on(under, colour, leans, is_there * saturate(0.5 + from_rim / pixel), is_there * smoothstep(-0.016, 0, from_rim), 0);
}

// Something round and long, such as a twig or a trunk, `middle` metres thick on each side of its middle. Toward one end it gets
// thinner by the part `runs_out`.
fn wood_on(under: Bed, one: Strewn, middle: f32, runs_out: f32, share: f32, mossy: f32, pixel: f32) -> Bed {
  let thick = middle * (1 - runs_out * clamp(one.along, -1, 1));
  let is_there = step(one.dice.y, share);
  let from_rim = min(thick - abs(one.across), (1 - abs(one.along)) * one.long);
  let much = is_there * saturate(0.5 + from_rim / pixel) * min(1, 2 * thick / pixel);
  let hides = is_there * smoothstep(-2.4 * thick, 0, from_rim) * min(1, 2 * thick / pixel);
  let round_it = clamp(one.across / thick, -1, 1);
  var colour = BARK * (0.7 + 0.8 * one.dice.z);
  colour = mix(colour, WOOD_MOSS * 1.1, mossy * smoothstep(0.75, 0.2, abs(round_it + 0.2)));
  let line = 0.5 * is_there * band(from_rim, -0.4 * pixel, 0.9 * pixel, pixel) * smoothstep(3, 9, thick / pixel);
  return laid_on(under, colour, -1.1 * round_it * one.aside, much, hides, line);
}

// How high a spot lies on the crowns of a wood in the mean, from the gaps between them to their tops.
const HALF_UP = 0.6;

// One crown of many from above, `turn` prints of 16 beside each other in 6,144 m. How it leans, how high the spot lies on it, and
// numbers by chance.
fn crown_at(at: vec2f, turn: vec2f, pixel: f32) -> Cushion {
  let size = WIDE / (16 * length(turn));
  let seen = smoothstep(0.5, 0.15, pixel / size);
  let one = middle_at(at, WIDE, turn);
  let dice = dice_of(one.z);
  let inward = one.xy / (size * (0.48 + 0.24 * dice.z));
  let far = min(dot(inward, inward), 1);
  return Cushion(seen * 0.6 * inward * step(far, 0.999), mix(HALF_UP, 1 - far, seen), mix(vec3f(0.5), dice, seen));
}

// Trees that are too small to be drawn one by one leave the ground to this. From afar a wood is its crowns, one beside the
// other with dark gaps between them. Coming closer one sees more and more of its floor. That takes nine and a half halvings
// of the view, so no step of a zoom shows it. `broad`: how the land itself leans. `stand`: how light the trees are there, and how warm.
fn crowns_over(floor: Bed, at: vec2f, broad: vec2f, stand: vec2f, bend: vec2f, pixel: f32) -> Bed {
  let much = saturate(log2(pixel / 0.025) / 9.5);
  if much <= 0 { return floor; }
  // Great ones, and others that fill the gaps.
  var one = crown_at(at, vec2f(-23, 58), pixel);
  let great = crown_at(at, vec2f(37, 11), pixel);
  if great.high > 0.55 * one.high { one = great; }
  // At a few metres per pixel the trees run together. Their clumps still catch the sun on one side,
  // and the darker spaces between them break up the edge of each stand.
  let together = smoothstep(0.8, 4.8, pixel) * smoothstep(18, 6, pixel);
  if together > 0 {
    var clump = crown_at(at + 19 * bend, vec2f(11, -5), pixel);
    // A second growth fills some gaps. Its angle and size differ, so the clumps never line up in rows.
    let low = crown_at(at - 8 * bend, vec2f(-9, 15), pixel);
    if 0.82 * low.high > clump.high {
      clump = low;
      clump.high *= 0.82;
    }
    one.high = mix(one.high, 0.22 + 0.70 * clump.high, 0.68 * together);
    one.leans = mix(one.leans, 0.72 * clump.leans, together);
    one.dice = mix(one.dice, clump.dice, together);
  }
  // Closer by only their green is left, and no shape.
  let shape = saturate(log2(pixel / 0.15) / 3.5);
  let light = 0.25 + 1.25 * mix(HALF_UP, one.high * (0.75 + 0.5 * one.dice.x), shape);
  let warm = clamp(stand.y + 0.48 * shape * (one.dice.y - 0.5), -0.75, 0.75);
  let colour = CROWNS * stand.x * light * vec3f(1 + warm, 1, 1 - warm);
  let leans = broad + mix(floor.leans - broad, shape * one.leans, much);
  // An eye sees about the root of how bright something is. So by their roots each step of a zoom looks the same.
  let between = mix(sqrt(floor.colour), sqrt(colour), much);
  return Bed(between * between, leans, floor.ink * (1 - much));
}

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = vast_hills(spot, vec2f(0));
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  // Where it is damp there is moss, and ferns stand where some light comes in.
  let damp = smoothstep(-0.15, 0.45, 0.45 * fine.w - 0.5 * wide.z + 0.45 * finer.z);
  let few = select(select(0.1, 0.35, FALLS == NEEDLES), -0.35, FALLS == FRONDS);
  let light = smoothstep(few - 0.08, few + 0.3, 0.8 * wide.w + 0.6 * fine.z + 0.45 * finer.w);
  let from_far = smoothstep(0.12, 0.26, pixel);

  var bed: Bed;
  // Leaves lie deep in the hollows, and elsewhere the dark earth shows.
  let drift = finer.w + 0.5 * finest.z + 0.3 * fine.z;
  bed.colour = mix(DAMP_EARTH, LITTER * 1.2, smoothstep(-0.7, 0.1, drift)) * (1 + 0.2 * finest.w + 0.2 * fine.w);
  bed.colour = mix(bed.colour, WOOD_MOSS, 0.75 * damp * smoothstep(-0.25 * smoothstep(1, 5, pixel), 0.3, finer.z + 0.5 * finest.w));
  // From afar one sees glades and hollows, and no single fern.
  bed.colour = mix(bed.colour, 0.72 * FERN, 0.75 * light * from_far * smoothstep(-0.25, 0.25, finest.z + 0.6 * finer.w));
  bed.colour *= 1 + 0.3 * wide.w + 0.22 * vast.w;
  bed.leans = 12 * vast.xy + 5 * wide.xy + 1.5 * fine.xy + 0.3 * finer.xy + 0.035 * finest.xy;
  bed.ink = 0;

  // Scraps of old leaves, down to crumbs.
  if FALLS != NEEDLES && pixel < 0.012 {
    let shows = smoothstep(0.012, 0.004, pixel);
    let scrap = plate_at(spot.close, NEAR, vec2f(420, 90));
    let dice = dice_of(scrap.own);
    bed.colour *= 1 + shows * (0.8 * (dice.x - 0.45) - 0.35 * smoothstep(0.002, 0.0, scrap.edge));
    bed.leans += shows * 0.5 * (dice.yz - 0.5);
  }
  if FALLS == NEEDLES && pixel < 0.006 {
    // A deep mat of them, and the last ones to fall lie on it.
    let thick = smoothstep(0.006, 0.0018, pixel) * smoothstep(-0.8, -0.1, drift);
    let crooked = 0.012 * many_hills(spot.close, NEAR, vec2f(31, 8), pixel).zw;
    let mat = strands(spot.close + crooked, vec2f(1712, 480), pixel);
    let other = strands(spot.close - crooked, vec2f(-496, 1760), pixel);
    let high = max(mat.z, other.z);
    bed.colour *= mix(1, 0.5 + 0.7 * smoothstep(0.3, 1.0, high), thick);
    bed.leans += thick * 0.4 * select(other.xy, mat.xy, mat.z > other.z);
    bed = needles_on(bed, spot.close, vec2f(91, 24), 0.034, 0.95 * thick, pixel);
    bed = needles_on(bed, spot.close, vec2f(-57, 84), 0.033, 0.95 * thick, pixel);
    bed = needles_on(bed, spot.close, vec2f(31, -103), 0.032, 0.95 * thick, pixel);
    bed = needles_on(bed, spot.close, vec2f(76, 71), 0.034, 0.95 * thick, pixel);
    bed = needles_on(bed, spot.close, vec2f(-88, -39), 0.036, 0.95 * thick, pixel);
    bed = needles_on(bed, spot.close, vec2f(108, -52), 0.03, 0.95 * thick, pixel);
  }
  if FALLS == NEEDLES && pixel < 0.02 { bed = cones_on(bed, spot.close, pixel); }
  // Leaves of many autumns, one over the other.
  if FALLS == LEAVES && pixel < 0.035 {
    let thick = smoothstep(0.035, 0.012, pixel) * smoothstep(-0.9, 0.0, drift) * (1 - 0.6 * damp);
    bed = leaves_on(bed, spot.close, vec2f(70, 21), 0.05, 0.95 * thick, pixel);
    bed = leaves_on(bed, spot.close, vec2f(-44, 52), 0.052, 0.95 * thick, pixel);
    bed = leaves_on(bed, spot.close, vec2f(13, -57), 0.06, 0.8 * thick, pixel);
  }
  // Moss grows in cushions over stones and roots.
  if pixel < 0.25 {
    let one = cushion_at(spot.close + 0.1 * finest.zw, vec2f(9, 4), 0.55, pixel);
    let two = cushion_at(spot.close, vec2f(33, -14), 0.5, pixel);
    let high = 0.6 * one.high + 0.4 * two.high;
    var colour = mix(WOOD_MOSS, PALE_MOSS, saturate(0.75 * high - 0.15 + 0.5 * (one.dice.x - 0.5))) * (0.55 + 0.7 * high);
    if pixel < 0.008 {
      let star = middle_at(spot.close, NEAR, vec2f(620, 160));
      let ray = 0.5 + 0.5 * cos(6 * atan2(star.y, star.x) + 40 * star.z);
      colour *= 1 + smoothstep(0.008, 0.002, pixel) * (1.1 * (1 - smoothstep(0.1, 1, length(star.xy) / 0.0048 + 0.5 * ray)) - 0.35);
    }
    let edge = damp + 0.5 * (high - 0.5) + 0.35 * finest.w - 0.62;
    let much = smoothstep(0.25, 0.1, pixel) * smoothstep(0, 0.09, edge);
    bed = laid_on(bed, colour, bed.leans + one.leans + two.leans, much, 0.8 * smoothstep(-0.12, 0, edge) * smoothstep(0.1, 0.03, pixel), 0);
  }
  // Twigs, branches, and here and there a trunk that a storm has thrown down long ago.
  if pixel < 0.03 {
    let twig = lying_at(spot.close + 0.02 * finest.zw, NEAR, vec2f(12, 5), 0.23);
    bed = wood_on(bed, twig, 0.0025 + 0.004 * twig.dice.x, 0.35, 0.6, 0, pixel);
  }
  if pixel < 0.3 {
    let branch = lying_at(spot.close + 0.05 * finest.zw, NEAR, vec2f(3, -1), 0.95);
    bed = wood_on(bed, branch, 0.012 + 0.022 * branch.dice.x, 0.4, 0.4, 0.3 * damp, pixel);
  }
  if pixel < 1.5 {
    let trunk = lying_at(spot.at + 0.04 * finest.zw, WIDE, vec2f(23, 8), 6.5);
    let bark = finest.w * smoothstep(0.1, 0.03, pixel);
    bed = wood_on(bed, trunk, 0.16 + 0.17 * trunk.dice.x + 0.012 * bark, 0.35, 0.34, saturate(0.3 + damp + bark), pixel);
  }
  if pixel < 0.25 {
    bed = fern_on(bed, spot.close + 0.1 * finest.zw, vec2f(3, 1), 0.85, 0.95 * light, pixel);
    bed = fern_on(bed, spot.close + 0.1 * finest.wz, vec2f(-3, 2), 0.7, 0.9 * light, pixel);
    bed = fern_on(bed, spot.close - 0.1 * finest.zw, vec2f(1, -4), 0.6, 0.85 * light, pixel);
  }
  // At the scale of a grove the crowns touch. Keep the shadows in the hollows and pick out the
  // taller stands, with a ragged fringe of small crowns between them.
  let high = smoothstep(-0.28, 0.37, 0.72 * wide.w + fine.w + 0.34 * finer.w);
  let lit = 0.55 + 0.90 * high + 0.50 * vast.w;
  let grove = vec2f(max(0.1, lit), 0.28 * wide.z + 0.23 * fine.z + 0.45 * (high - 0.48));
  // Before a view spans many miles let the broad hills take over, so no stand repeats.
  let afar = vec2f(1 + 0.5 * wide.w + 0.45 * vast.w + 0.42 * fine.w, 0.26 * wide.z + 0.17 * fine.z);
  let stand = mix(grove, afar, smoothstep(10, 24, pixel));
  bed = crowns_over(bed, spot.at, 12 * vast.xy + 5 * wide.xy, stand, wide.zw + 0.74 * fine.zw, pixel);
  return Ground(bed.colour, 0, 1, bed.leans, bed.ink);
}
