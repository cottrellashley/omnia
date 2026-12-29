// Bare rock, as it lies in a desert, on a mountain, or anywhere before there was life on land.

const GREY_ROCK = vec3f(0.29, 0.275, 0.255);
const WARM_ROCK = vec3f(0.385, 0.283, 0.197);
const PALE_ROCK = vec3f(0.46, 0.4, 0.32);
const RUBBLE = vec3f(0.33, 0.275, 0.215);
const GREY_LICHEN = vec3f(0.36, 0.37, 0.325);
const GREEN_LICHEN = vec3f(0.285, 0.3, 0.135);
const ORANGE_LICHEN = vec3f(0.42, 0.225, 0.08);

// Bare rock. It is laid in beds, and the edge of each bed is a ledge that runs along the hill at one height. The beds are
// split into blocks, those into slabs, and lichen grows on what has lain there for long.
fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(4, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(16, -3), pixel);
  let finest = many_hills(spot.at, WIDE, vec2f(118, 49), pixel);
  // From far off only the great shapes count.
  let near = smoothstep(9, 3, pixel);
  // Water has cut ravines into it, with side ravines of their own.
  let ravine = few_ridges(spot.at + 60 * wide.zw, WIDE, vec2f(1, 1), pixel);
  // The land in rough: how high it is in metres, and how steep.
  let steep = 90 * vast.xy + 26 * wide.xy - 150 * ravine.xy + near * (7 * fine.xy + 0.7 * finer.xy);
  var high = 90 * vast.z + 26 * wide.z - 150 * ravine.z + near * (7 * fine.z + 0.7 * finer.z);
  let bent = spot.at + 2.4 * finer.zw + 0.22 * finest.zw;
  var great = NO_BLOCK;
  if pixel < 6 { great = block_of(plate_at(bent, WIDE, vec2f(15, 5)), 24, 0.1, 0.8, pixel); }
  var small = NO_BLOCK;
  if pixel < 0.8 { small = block_of(long_plate_at(bent, WIDE, vec2f(58, 28)), 4, 0.17, 0.1, pixel); }
  var chips = NO_BLOCK;
  if pixel < 0.07 { chips = block_of(long_plate_at(bent, WIDE, vec2f(-230, 456)), 0.5, 0.22, 0.012, pixel); }
  high += 5 * (great.high - 0.5) + 0.8 * (small.high - 0.5) + 0.16 * finest.z;

  // Every fourth bed is a hard one, whose ledge stands out from far off.
  let climbs = max(length(steep), 1e-5);
  let hard = ledge_at(high / 44, 0.2, climbs * pixel / 44);
  let soft_one = ledge_at(high / 11, 0.16, climbs * pixel / 11);
  let kind = thrown(vec2i(i32(floor(high / 44)), 3));
  let layer = thrown(vec2i(i32(floor(high / 11)), 5));
  let on_ledge = max(hard.on, soft_one.on);
  let edge = max(hard.edge, 0.8 * soft_one.edge);
  var colour = mix(GREY_ROCK, WARM_ROCK, smoothstep(-0.3, 0.4, 0.8 * wide.w + 1.1 * (kind.y - 0.5)));
  colour = mix(colour, PALE_ROCK, 0.75 * step(0.6, kind.z) + 0.25 * (layer.x - 0.5) * near);
  // The faces of rock have each their own tone, and thin layers show in the wall of a ledge.
  let tone = 1 + 0.2 * (great.chance - 0.5) + 0.2 * (small.chance - 0.5) + 0.14 * (chips.chance - 0.5);
  let climbed = climbs * pixel;
  var thin = 0.9 + 0.2 * smoothstep(-0.3, 0.3, sin(high * 5.1 + 2.3 * sin(high * 1.7)));
  // The soft layers have crumbled away, so the hard ones stand out over a dark groove.
  let groove = (1 - lost(3 * climbed)) * smoothstep(0.45, 0.95, sin(high * 17 + 2.8 * sin(high * 5.7)));
  let small_groove = (1 - lost(12 * climbed)) * smoothstep(0.3, 0.95, sin(high * 71 + 2.6 * sin(high * 19)));
  thin *= (1 - 0.5 * groove) * (1 - 0.3 * small_groove) * mix(1, tone, 0.6);
  colour *= mix(tone, thin, on_ledge);
  // Below each ledge lie the pieces that fell from it.
  let fallen = near * (1 - on_ledge) * smoothstep(0.25, 0.6, soft_one.under + 0.35 * finer.z - 0.1);
  colour = mix(colour, RUBBLE, 0.6 * fallen);
  var leans = mix(great.leans + small.leans + chips.leans + 0.35 * steep, 1.25 / climbs * steep, on_ledge);
  if pixel < 0.25 {
    // The skin of the rock is rough.
    let spots = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
    let rough = smoothstep(0.05, 0.01, pixel);
    leans += 0.06 * rough * spots.xy;
    colour *= 1 + 0.12 * rough * spots.w;
    // Close by one sees the crystals: rose and white, grey and clear, and black ones that shine.
    if pixel < 0.006 {
      let shows = smoothstep(0.006, 0.002, pixel);
      let one = grain_at(spot.close + 0.004 * spots.zw, 512);
      let dice = dice_of(one.own);
      var crystal = mix(vec3f(0.44, 0.31, 0.24), vec3f(0.5, 0.46, 0.41), step(0.38, dice.x));
      crystal = mix(crystal, vec3f(0.24, 0.235, 0.24), step(0.66, dice.x));
      crystal = mix(crystal, vec3f(0.045, 0.045, 0.05), step(0.9, dice.x));
      colour = mix(colour, crystal * (0.85 + 0.3 * dice.z), 0.6 * shows);
      leans += shows * 0.3 * (dice.yz - 0.5);
    }
    // Lichen grows on what stands high and dry, in round crusts that get wider year by year. Each is made of flakes.
    let dry = (1 - on_ledge) * (1 - 0.8 * fallen) * smoothstep(0.05, 0.6, 0.6 * finest.z + 0.5 * spots.w + 0.6 * (small.high - 0.5));
    let flake = middle_at(spot.close, NEAR, vec2f(900, 260));
    let shows = smoothstep(0.004, 0.0015, pixel);
    let of_flake = spot.close + shows * flake.xy;
    let split_off = shows * smoothstep(0.25, 0.45, length(flake.xy) / 0.0064);
    for (var size = 0; size < 2; size++) {
      let turn = select(vec2f(14, 5), vec2f(41, -17), size == 1);
      let crust = crust_at(of_flake + 0.03 * spots.zw, turn, 0.8 * dry, pixel * (1 - 0.9 * shows));
      let own = crust_of(crust) * (1 + 0.3 * shows * (flake.z - 0.5));
      colour = mix(colour, own, crust.a * (1 - 0.8 * split_off));
      colour *= 1 - 0.4 * crust.a * split_off;
      leans = mix(leans, shows * 0.6 * -flake.xy / 0.0064, crust.a);
    }
  }
  // An open split goes down into the dark between its walls.
  let split = max(max(great.split, small.split), chips.split);
  let deep = max(max(great.split * great.deep, small.split * small.deep), chips.split * chips.deep);
  colour = mix(colour, mix(0.5 * colour, vec3f(0.02, 0.018, 0.02), smoothstep(0.05, 0.6, deep)), split);
  let ink = max(0.9 * edge, (1 - on_ledge) * max(0.75 * great.line, max(0.55 * small.line, 0.4 * chips.line)));
  return Ground(colour, 0, 1, leans, ink);
}

// A crust of lichen on a plate of its own: how far out the spot lies on it, from 0 to 1, two numbers by chance, and how much
// of the pixel lies on it.
fn crust_at(at: vec2f, turn: vec2f, share: f32, pixel: f32) -> vec4f {
  let one = middle_at(at, NEAR, turn);
  let dice = dice_of(one.z);
  let size = 6 / length(turn);
  let far = length(one.xy);
  let around = atan2(one.y, one.x);
  // Its rim has lobes, and no two crusts have the same.
  let lobes = 0.1 * cos(3 * around + 40 * dice.x) + 0.05 * cos(7 * around + 70 * dice.y);
  let wide = size * (0.1 + 0.4 * dice.x * dice.x) * (1 + lobes);
  let much = step(dice.y, share) * disc_in(far, wide, pixel) * smoothstep(0.4, 0.15, pixel / size);
  return vec4f(far / max(wide, 1e-4), dice.zx, much);
}

// Its colour. The rim still grows, so it is pale. The middle is old, and falls apart into small flakes.
fn crust_of(crust: vec4f) -> vec3f {
  var colour = mix(GREY_LICHEN, GREEN_LICHEN, step(0.5, crust.g));
  colour = mix(colour, ORANGE_LICHEN, step(0.86, crust.g));
  return colour * mix(0.62, 1.12, smoothstep(0.1, 0.95, crust.r)) * (0.85 + 0.3 * crust.b);
}

struct Ledge {
  // How much of the pixel lies on the wall of the ledge, and on the line of its upper edge.
  on: f32,
  edge: f32,
  // How close under a ledge the spot lies, from 0 to 1.
  under: f32,
}

// `beds`: how high the spot lies, told in beds. `wall`: how much of a bed its wall is high. `fine`: how much of a bed a pixel
// climbs.
fn ledge_at(beds: f32, wall: f32, fine: f32) -> Ledge {
  let within = fract(beds);
  let shows = 1 - lost(2 * fine);
  // A wall that is only a pixel or two wide gets no line.
  let edge = band(within, wall - 0.8 * fine, wall + 0.6 * fine, fine) * smoothstep(1.3, 4, wall / max(fine, 1e-4));
  return Ledge(shows * band(within, 0, wall, fine), edge, shows * within);
}
