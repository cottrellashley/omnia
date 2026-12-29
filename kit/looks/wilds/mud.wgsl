// Mud, as a river or a lake leaves it: wet in its creeks, and cracked where the sun has dried it.

const PALE_MUD = vec3f(0.42, 0.365, 0.295);
const WARM_MUD = vec3f(0.31, 0.248, 0.188);
const WET_MUD = vec3f(0.12, 0.097, 0.078);
const CREEK = vec3f(0.03, 0.044, 0.046);
const IN_CRACK = vec3f(0.03, 0.023, 0.019);

struct Cake {
  // How much of the pixel lies in the crack beside it, how far down that goes there, from 0 to 1, and how the cake leans.
  crack: f32,
  deep: f32,
  leans: vec2f,
  // How close to its rim the spot lies, from 0 to 1, and numbers by chance.
  rim: f32,
  dice: vec3f,
  line: f32,
}

// One cake of dry mud, so many metres across, with a crack of so many metres beside it. It has curled up along its rim.
fn cake_on(plate: Plate, size: f32, crack: f32, curls: f32, pixel: f32) -> Cake {
  let seen = smoothstep(0.35, 0.12, pixel / size);
  let half = 0.5 * crack * (0.5 + 0.5 * fract(7 * (plate.own + plate.next)));
  let from_rim = plate.edge - half;
  let wide = 0.24 * size;
  let rim = smoothstep(wide, 0, from_rim);
  return Cake(
    seen * line_in(plate.edge, half, pixel),
    saturate(1 - plate.edge / max(half, 1e-4)),
    seen * curls * rim * plate.way,
    seen * rim,
    dice_of(plate.own),
    seen * band(from_rim, 0, 1.2 * pixel, pixel) * smoothstep(10, 60, size / pixel),
  );
}

// Where it is wet: the ripples that the last water left, what stands between them, and who has been there since.
fn wet_on(under: Bed, at: vec2f, hills: vec4f, wet: f32, pixel: f32) -> Bed {
  var bed = under;
  // The ripples lie in patches, and each patch ends softly.
  let wave = many_waves(at + 0.12 * hills.zw, NEAR, vec2f(6, 3), pixel);
  let fine = wave.many * pixel;
  let ripples = wet * smoothstep(0.4, 0.15, fine) * saturate(1.3 * wave.strong) * smoothstep(-0.35, 0.25, hills.w + 0.5 * hills.z);
  let turn = 6.2831853 * wave.phase;
  let up = 0.5 + 0.5 * cos(turn);
  bed.colour *= 1 + ripples * (0.5 * up - 0.25);
  bed.leans -= 0.34 * ripples * sin(turn) * wave.way;
  // Some water still stands between them.
  let stands = ripples * smoothstep(0.34, 0.2, up) * smoothstep(0.15, 0.06, fine);
  bed.colour = mix(bed.colour, CREEK * 1.7, 0.75 * stands);
  bed.leans *= 1 - stands;
  if pixel < 0.02 {
    // A bird has walked there: three long toes to each step, and a short one behind.
    let track = strewn_at(at, NEAR, vec2f(3, -1), 1.4);
    let along = 1.4 * track.along;
    let nth = floor(along / 0.19);
    let side = 1 - 4 * fract(0.5 * nth);
    let winds = 0.12 * sin(1.9 * along + 6 * track.dice.y);
    let foot = vec2f(along - (nth + 0.35) * 0.19, track.across - winds - 0.028 * side);
    let beside = vec2f(0.79 * foot.x + 0.61 * abs(foot.y), 0.79 * abs(foot.y) - 0.61 * foot.x);
    let middle = max(abs(foot.y), max(foot.x - 0.085, -0.024 - foot.x));
    let outer = max(abs(beside.y), max(beside.x - 0.07, -beside.x));
    let deep = min(middle, outer);
    let is_there = wet * step(track.dice.x, 0.6) * step(abs(track.along), 1) * step(0.06, track.edge) * smoothstep(0.02, 0.006, pixel);
    let toes = is_there * line_in(deep, 0.0036, pixel);
    let rim = is_there * smoothstep(0.014, 0.005, deep) * smoothstep(0.012, 0.003, pixel);
    bed.colour = mix(bed.colour * (1 + 0.3 * rim), CREEK * 1.4, 0.8 * toes);
  }
  if pixel < 0.012 {
    // A worm has thrown up what it ate, as a small coil.
    let one = middle_at(at + 0.02 * hills.wz, NEAR, vec2f(25, 9));
    let dice = dice_of(one.z);
    let far = length(one.xy);
    let size = clamp(one.w, 0.006, 0.014 + 0.02 * dice.y);
    let around = atan2(one.y, one.x) * 0.15915494;
    let coil = fract(3.4 * far / size - around + dice.z);
    let string = 4 * coil * (1 - coil);
    let is_there = smoothstep(0.012, 0.004, pixel) * step(dice.x, 0.4) * step(0.006, one.w) * smoothstep(0.3, 0.7, wet);
    let from_rim = size * (0.92 + 0.08 * cos(6.2831853 * 5 * around)) - far;
    let much = is_there * saturate(0.5 + from_rim / pixel);
    let shade = is_there * smoothstep(-0.5 * size, 0, from_rim);
    let heap = one.xy / size * (0.55 + 0.9 * (coil - 0.5) * step(0.12, far / size));
    let line = 0.5 * is_there * band(from_rim, -0.4 * pixel, 0.9 * pixel, pixel) * smoothstep(5, 20, size / pixel);
    bed = laid_on(bed, WET_MUD * (0.35 + 1.25 * string), heap, much, 0.9 * shade, line);
    // Beside it is the hole where it lives.
    let door = one.xy - 1.9 * size * vec2f(cos(6.28 * dice.y), sin(6.28 * dice.y));
    let hole = is_there * disc_in(length(door), 0.0035, pixel) * step(2.2 * size, one.w);
    bed.colour = mix(bed.colour, IN_CRACK, hole);
  }
  return bed;
}

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  // Water runs off in creeks. Small ones wind into large ones.
  let great = creek_at(few_hills(spot.at + 26 * wide.zw + 5 * fine.zw, WIDE, vec2f(1, 0), pixel).xyz, 11, pixel);
  let middle = creek_at(vec3f(wide.xy, wide.z + 0.05 * fine.z), 3.4, pixel);
  let small = creek_at(vec3f(fine.xy, fine.z + 0.05 * finer.z), 0.9, pixel);
  let by_great = smoothstep(150, 20, great.x);
  let by_middle = smoothstep(45, 6, middle.x) * smoothstep(-0.5, 0.2, vast.w + 0.6 * by_great);
  let creek = max(great.y, max(middle.y * smoothstep(0.0, 0.2, by_middle), small.y * smoothstep(0.2, 0.5, max(by_great, by_middle))));
  // Beside them it is still wet, and further off it is dry.
  let wet = saturate(smoothstep(0.35, 0.8, 0.75 * by_great + 0.6 * by_middle + 0.35 * fine.w + 0.25 * vast.w + 0.1 * finer.w));
  let dry = 1 - wet;

  var colour = mix(mix(WARM_MUD, PALE_MUD, smoothstep(-0.3, 0.5, fine.z + 0.4 * wide.w)), WET_MUD, wet);
  colour *= 1 + 0.14 * finer.z;
  // From afar its cracks are too fine to be seen, and make it darker. Each size of them takes about a tenth of the ground.
  let unseen = 0.12 * vec4f(6, 0.95, 0.165, 0.026);
  let hidden = dot(smoothstep(unseen, 2.9 * unseen, vec4f(pixel)), vec4f(0.07, 0.1, 0.12, 0.09));
  colour *= 1.16 * (1 - 0.8 * dry * hidden);
  // The banks go down to the water.
  var leans = 5 * vast.xy + (2 + 5 * sign(wide.z) * by_middle) * wide.xy + (0.5 + 0.8 * sign(fine.z) * wet) * fine.xy;
  var ink = 0.0;
  var crack = 0.0;
  var deep = 0.0;
  if pixel < 2.5 {
    let one = cake_on(plate_at(spot.at + 0.7 * finer.zw, WIDE, vec2f(62, 17)), 6, 0.3 * dry, 0.12, pixel);
    crack = one.crack;
    deep = one.crack * one.deep;
    colour *= 1 + 0.16 * (one.dice.x - 0.5) + 0.12 * one.rim * dry;
    leans += dry * one.leans;
    ink = 0.7 * one.line * dry;
  }
  if pixel < 0.4 {
    let one = cake_on(plate_at(spot.close + 0.08 * finest.zw, NEAR, vec2f(6, 2)), 0.95, 0.07 * smoothstep(0.35, 0.8, dry), 0.28, pixel);
    crack = max(crack, one.crack);
    deep = max(deep, one.crack * one.deep);
    colour *= 1 + 0.22 * (one.dice.x - 0.5) + 0.16 * one.rim * dry;
    leans += dry * one.leans;
    ink = max(ink, 0.6 * one.line * dry);
  }
  if pixel < 0.07 {
    let much = smoothstep(0.55, 0.95, dry + 0.25 * finest.w);
    let one = cake_on(plate_at(spot.close + 0.012 * finest.wz, NEAR, vec2f(34, 13)), 0.165, 0.014 * much, 0.5, pixel);
    crack = max(crack, one.crack);
    deep = max(deep, one.crack * one.deep);
    colour *= 1 + much * (0.22 * (one.dice.x - 0.5) + 0.22 * one.rim);
    leans += much * one.leans;
    ink = max(ink, 0.5 * one.line * much);
  }
  if pixel < 0.008 {
    // Its skin has split once more, and air has left small holes in it.
    let shows = smoothstep(0.008, 0.002, pixel);
    let one = cake_on(plate_at(spot.close, NEAR, vec2f(210, -90)), 0.026, 0.0016 * dry, 0.35, pixel);
    crack = max(crack, 0.7 * shows * one.crack);
    colour *= 1 + shows * 0.12 * (one.dice.x - 0.5);
    leans += shows * dry * one.leans;
    let bubble = middle_at(spot.close, NEAR, vec2f(330, 120));
    let hole = disc_in(length(bubble.xy), 0.0022 * dice_of(bubble.z).y, pixel) * step(0.72, dice_of(bubble.z).x);
    colour = mix(colour, IN_CRACK, 0.8 * shows * hole);
    let grain = plate_at(spot.close, NEAR, vec2f(2048, 0));
    colour *= 1 + 0.16 * shows * (grain.own - 0.5);
  }
  if wet > 0.01 && pixel < 0.12 {
    let bed = wet_on(Bed(colour, leans, ink), spot.close, finest, wet, pixel);
    colour = bed.colour;
    leans = bed.leans;
    ink = bed.ink;
  }
  colour = mix(colour, mix(0.5 * colour, IN_CRACK, smoothstep(0.05, 0.6, deep)), crack);
  leans *= 1 - crack;
  colour = mix(colour, CREEK, creek);
  leans *= 1 - creek;
  // It keeps its own colours. What is smoother than this the ink paints as the sea.
  let gloss = 0.29 * max(creek, 0.7 * wet * (1 - crack));
  return Ground(colour, gloss, 1, leans, ink * (1 - creek) * (1 - crack));
}

// A creek along the line where a soft pattern of hills is at 0. `hills`: how steep they are there and how high. How far the
// spot lies from the middle of the creek, in metres, and how much of the pixel lies in it.
fn creek_at(hills: vec3f, half: f32, pixel: f32) -> vec2f {
  let far = abs(hills.z) / max(length(hills.xy), 0.02 / half);
  return vec2f(far, line_in(far, half * (0.7 + 6 * length(hills.xy) * half / 11), pixel));
}
