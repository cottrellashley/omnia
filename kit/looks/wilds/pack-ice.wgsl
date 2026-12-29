// Ice on the sea: floes that drift, tear apart and run into each other, with black water between them. `LOOSE` says how
// far apart they are, from 0 for ice that is shut nearly everywhere to 1 for floes in open water.

const SEA_SNOW = vec3f(0.55, 0.585, 0.625);
const SHADED_SNOW = vec3f(0.37, 0.46, 0.56);
const GREY_ICE = vec3f(0.3, 0.37, 0.42);
const BLUE_BLOCK = vec3f(0.13, 0.33, 0.44);
const POND = vec3f(0.16, 0.37, 0.43);
const DEEP_POND = vec3f(0.045, 0.2, 0.3);
const BLACK_WATER = vec3f(0.006, 0.02, 0.034);
const BLUE_FOOT = vec3f(0.035, 0.2, 0.245);
const NEW_ICE = vec3f(0.05, 0.078, 0.098);
const VEIL = vec3f(0.36, 0.49, 0.58);

// Floes of one size: how far the spot lies from the rim of the next one, in metres, more than 0 on it, and which way that rim
// lies. Then how large the floe is, from its middle to its rim, and its number.
struct Floe {
  from_rim: f32,
  way: vec2f,
  size: f32,
  own: f32,
}
const NO_FLOE = Floe(-1e3, vec2f(1, 0), 1, 0.5);

// The largest are 370 m wide.
fn vast_floe(spot: Spot, aside: vec2f, half: f32, share: f32) -> Floe {
  let turn = vec2f(16, 5);
  let place = far_on_print(spot, aside, turn) * PRINT_WIDE;
  return floe_of(plate_of(plate_on(place), FAR, turn), middle_from(place, FAR, turn), half, share);
}

fn floe_on(at: vec2f, turn: vec2f, half: f32, share: f32) -> Floe {
  return floe_of(plate_at(at, WIDE, turn), middle_at(at, WIDE, turn), half, share);
}

// `half`: how far its rim lies from the edge of its plate. `share`: on how many plates one floats, from 0 to 1.
fn floe_of(plate: Plate, middle: vec4f, half: f32, share: f32) -> Floe {
  // The one that is about to be left out gets smaller first, so none is cut in two.
  let short = saturate(6 * (fract(17.3 * plate.own + 0.13) - share) + 1);
  if short > 0.97 { return NO_FLOE; }
  let from_edge = plate.edge - half * (0.3 + 1.4 * fract(9.1 * plate.own));
  // Floes rub against each other, so none keeps its corners.
  let far = length(middle.xy);
  let round_it = middle.w * (1.12 + 0.5 * fract(5.7 * plate.own)) - far;
  let way = select(-middle.xy / max(far, 0.01), plate.way, from_edge < round_it);
  return Floe(min(from_edge, round_it) - 0.8 * short * middle.w, way, middle.w, plate.own);
}

// Lays the next smaller floes into the water that the larger ones leave open, so far apart from them.
fn with_smaller(floe: Floe, smaller: Floe, apart: f32) -> Floe {
  let room = -floe.from_rim - apart;
  let from_rim = min(smaller.from_rim, room);
  if from_rim <= floe.from_rim { return floe; }
  return Floe(from_rim, select(smaller.way, -floe.way, room < smaller.from_rim), smaller.size, smaller.own);
}

// Broken pieces of ice, so large, that lie along the rims of floes and where two have run into each other. Each is there with
// all of it or not at all, also where it reaches out over the water.
fn pieces_on(under: Bed, at: vec2f, round: f32, turn: vec2f, floe: Floe, belt: f32, great: Floe, pressed: f32, spot: Spot) -> Bed {
  let pixel = spot.pixel;
  let plate = plate_at(at, round, turn);
  let middle = middle_at(at, round, turn);
  let size = round / (16 * length(turn));
  // How far the middle of the piece lies from the rim.
  let there = floe.from_rim - dot(middle.xy, floe.way);
  let from_great = abs(great.from_rim - dot(middle.xy, great.way));
  let along = saturate(1.4 * (1 - there / max(belt, 0.01))) * smoothstep(-0.7 * size, 0, there);
  let share = max(along, pressed * smoothstep(12, 3, from_great));
  if share <= 0.01 { return under; }
  let one = lump_on(plate, size, 0.92 * share, 0.8, 0.2, pixel);
  let top = 0.9 * (dice_of(fract(one.dice.x * 7.7)).xy - 0.5);
  let colour = mix(SEA_SNOW, BLUE_BLOCK, step(0.62, one.dice.y) * one.dice.z);
  return laid_on(under, colour, one.leans + top, one.much, 0.8 * one.hides, 0.65 * one.line);
}

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = vast_hills(spot, vec2f(0));
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  let bent = 42 * wide.zw + 8 * fine.zw + 1.3 * finer.zw + 0.12 * finest.zw;
  let rough = spot.at + bent;

  // The ice has torn along a few long lines, and there it lies wide open. In open water it drifts in long bands.
  let tears = min(abs(vast.w + 0.22 * wide.z), abs(vast.z - 0.25 + 0.2 * wide.w));
  let torn = smoothstep(0.075, 0.02, tears) * smoothstep(-0.35, 0.2, wide.w);
  let open_here = mix(torn, smoothstep(-0.25, 0.4, vast.w + 0.5 * wide.z), LOOSE);
  // Floes of three sizes. What one size leaves open, the next one fills in part.
  let great = vast_floe(spot, bent, mix(3 + 42 * open_here, 26 + 40 * open_here, LOOSE), mix(1 - 0.75 * open_here, 0.62 - 0.4 * open_here, LOOSE));
  let middling = floe_on(rough + 5 * fine.wz, vec2f(4, -1), 2 + 9 * open_here, mix(0.95 - 0.35 * open_here, 0.8 - 0.4 * open_here, LOOSE));
  var floe = great;
  if fract(3.7 * great.own) > mix(0.7, 0.55, LOOSE) && great.from_rim > -8 {
    // This great one broke into middling ones long ago.
    floe = middling;
    if great.from_rim + 8 < middling.from_rim { floe = Floe(great.from_rim + 8, great.way, middling.size, middling.own); }
  } else {
    floe = with_smaller(great, middling, 2);
  }
  // From afar the smallest are a pale veil over the water.
  let few = mix(0.8, 0.62 - 0.35 * open_here, LOOSE);
  let told_apart = smoothstep(9, 4.5, pixel);
  if told_apart > 0 { floe = with_smaller(floe, floe_on(rough, vec2f(17, 6), 0.7 + 1.6 * open_here, few), 0.6); }
  let from_rim = floe.from_rim;
  let own = fract(3.1 * floe.own + great.own);
  let ice = saturate(0.5 + from_rim / pixel) * select(1, told_apart, floe.size < 12);

  var bed: Bed;
  bed.leans = 0.8 * fine.xy + 0.16 * finer.xy + 0.03 * finest.xy;
  bed.colour = mix(SEA_SNOW, GREY_ICE, 0.65 * step(0.86, fract(own * 5.3)) + 0.12 * fract(own * 11.7) + 0.08 * fine.w);
  // The wind has blown the snow into drifts.
  let first = cut_by_wind(spot.at, WIDE, vec2f(32, 16), pixel);
  let second = cut_by_wind(spot.at, WIDE, vec2f(128, 64), pixel);
  bed.leans += 0.12 * (first.leans + second.leans);
  var bump = first.seen * (first.high - 0.3) + 0.6 * second.seen * (second.high - 0.3);
  if pixel < 0.1 {
    let third = cut_by_wind(spot.close, NEAR, vec2f(32, 16), pixel);
    bed.leans += 0.12 * third.leans;
    bump = third.seen * (third.high - 0.3);
  }
  bed.colour = mix(bed.colour, SHADED_SNOW, saturate(0.3 - bump) * 0.6) * (1 + 0.1 * bump);

  // In summer water stands on some of them, in ponds that run into each other.
  let hollow = -fine.z - 0.35 * finer.w - 0.3 - 0.6 * step(fract(own * 3.1), 0.62) - 0.05 * finest.z;
  let from_shore = min(hollow / max(length(fine.xy), 0.006), 0.5 * (from_rim - 5));
  let pond = saturate(0.5 + from_shore / pixel);
  bed.colour = mix(bed.colour, mix(POND, DEEP_POND, smoothstep(0.5, 7, from_shore + finer.z)), pond);
  bed.leans *= 1 - 0.95 * pond;
  bed.ink = 0.5 * band(from_shore, -1.2 * pixel, 0, pixel) * smoothstep(4, 1, pixel);
  // Close by, snow is a skin of grains, and here and there one of them throws the light back.
  if pixel < 0.006 {
    let grain = plate_at(spot.close, NEAR, vec2f(560, 112));
    let dice = dice_of(grain.own);
    let shows = (1 - pond) * smoothstep(0.006, 0.0015, pixel);
    bed.colour *= 1 + shows * (0.16 * (dice.y - 0.5) - 0.1 * smoothstep(0.0012, 0.0, grain.edge));
    bed.colour += shows * 0.7 * step(0.965, dice.x) * smoothstep(0.0012, 0.003, grain.edge);
    bed.leans += shows * 0.3 * (dice.yz - 0.5);
  }

  // The water between them. On quiet days it freezes again: first to a grey skin, then to round cakes with a raised rim.
  let quiet = smoothstep(0.05, 0.5, fine.w + 0.6 * wide.w + 0.2 * finer.z) * (1 - 0.6 * LOOSE);
  let veil = (1 - told_apart) * 0.36 * few;
  var sea = Bed(mix(mix(BLACK_WATER, NEW_ICE, 0.55 * quiet), VEIL, veil), vec2f(0), 0);
  var gloss = (0.85 - 0.6 * quiet) * (1 - 1.4 * veil);
  if pixel < 0.5 {
    let near = smoothstep(0.5, 0.18, pixel) * smoothstep(0.45, 0.75, quiet);
    let at = spot.close + 0.06 * finest.zw;
    let one = plate_at(at, NEAR, vec2f(5, 3));
    let middle = middle_at(at, NEAR, vec2f(5, 3));
    let to_rim = min(one.edge - 0.03 - 0.06 * one.next, 1.35 * middle.w - length(middle.xy));
    let raised = smoothstep(0.11, 0.06, to_rim) - 1.7 * smoothstep(0.045, 0.01, to_rim);
    let tone = mix(GREY_ICE, SEA_SNOW, 0.45 * one.own + 0.4 * band(to_rim, 0, 0.075, pixel)) * (1 + 0.12 * finest.z);
    let cake = near * saturate(0.5 + to_rim / pixel);
    sea = laid_on(sea, tone, 0.8 * one.way * raised, cake, 0, 0);
    gloss *= 1 - cake;
  }
  // What the waves have ground small drifts in patches, from the size of a table down to a fist. From afar it only makes the
  // water paler.
  let patch_here = mix(0.3, smoothstep(-0.15, 0.6, finer.w + 0.5 * finest.z), smoothstep(4, 1, pixel));
  let drifts = patch_here * mix(0.35, 0.5, LOOSE);
  if pixel >= 0.35 {
    sea.colour = mix(sea.colour, mix(SEA_SNOW, GREY_ICE, 0.5), 0.75 * drifts);
    gloss *= 1 - 0.75 * drifts;
  } else if drifts > 0 && ice < 1 {
    let at = spot.close + 0.05 * finest.zw;
    for (var nth = 0; nth < 3; nth++) {
      let turn = array(vec2f(9, 4), vec2f(-31, 18), vec2f(107, 46))[nth];
      let size = 6 / length(turn);
      let share = drifts * (1 - 0.3 * f32(nth));
      let one = lump_on(plate_at(at, NEAR, turn), size, share, 0.7, 0.3, pixel);
      let shows = smoothstep(0.6, 0.3, pixel / size);
      let much = mix(0.4 * share, one.much, shows);
      sea = laid_on(sea, mix(SEA_SNOW, GREY_ICE, mix(0.5, one.dice.y, shows)), one.leans, much, 0, 0.6 * shows * one.line);
      gloss *= 1 - much;
    }
  }
  // The foot of a floe reaches out below the water, and there the sea is green.
  let foot = exp(min(from_rim, 0) / (0.5 + 1.1 * fract(5.3 * own) + 0.4 * finer.w)) * step(0.3, own) * smoothstep(5, 0.8, pixel);
  sea.colour = mix(sea.colour, BLUE_FOOT, 0.85 * foot);
  gloss *= 1 - foot;

  let edge = band(from_rim, -0.2 * pixel, 1.1 * pixel, pixel) * smoothstep(8, 24, floe.size / pixel);
  bed = Bed(mix(sea.colour, bed.colour, ice), mix(sea.leans, bed.leans, ice), max(bed.ink * ice, 0.8 * edge));
  // Pieces along the rims, from the size of a car down.
  if pixel < 1.8 {
    let has_rim = step(0.35, own) * smoothstep(-0.5, 0.0, finer.w);
    let pressed = (1 - LOOSE) * (1 - open_here) * step(great.own, 0.8);
    let at = spot.at + 0.5 * finer.zw;
    bed = pieces_on(bed, at, WIDE, vec2f(100, 41), floe, 3.2 * has_rim * step(6, floe.size), great, pressed, spot);
    if pixel < 0.8 { bed = pieces_on(bed, spot.close, NEAR, vec2f(3, 1), floe, 2.6 * has_rim, great, 0.8 * pressed, spot); }
    if pixel < 0.3 { bed = pieces_on(bed, spot.close, NEAR, vec2f(10, -3), floe, 1.5 * has_rim, great, 0.6 * pressed, spot); }
  }
  return Ground(bed.colour, mix(gloss, 0.29 * pond, ice), 1, bed.leans, bed.ink);
}
