// A desert of sand.

const DUNE_SAND = vec3f(0.44, 0.305, 0.175);
const PALE_SAND = vec3f(0.5, 0.385, 0.255);
const RED_SAND = vec3f(0.4, 0.232, 0.12);
const DESERT_FLOOR = vec3f(0.3, 0.235, 0.17);

// A sea of dunes, with bare floor between them. The wind that lays them comes from the upper left, as the light of most
// hours does, so their steep sides lie in shade.
fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let patchy = many_hills(spot.at, WIDE, vec2f(2, 0), pixel);
  let some = many_hills(spot.at, WIDE, vec2f(15, 4), pixel);
  // Here the sand lies deep, and there it is nearly all blown away.
  let deep = smoothstep(-0.6, 0.0, vast.z + 0.3 * vast.w);
  // No crest is as smooth as a wave: the sand slips where it is too steep.
  let slips = 9 * patchy.zw + 1.2 * some.zw;
  let dune = dune_at(few_waves(spot.at + slips, WIDE, vec2f(1, 0), pixel), 0.35 + 0.65 * deep, 0.78, pixel);
  // How much of the spot lies on no steep side. Nothing smaller stands on one.
  var open_sand = 1 - dune.steep;
  let on_back = open_sand * smoothstep(0.02, 0.3, dune.high);
  var leans = dune.leans;
  var ink = 0.9 * dune.crest;
  var colour = mix(DUNE_SAND, PALE_SAND, smoothstep(-0.4, 0.6, vast.w + 0.5 * vast.z));
  colour = mix(colour, RED_SAND, 0.6 * smoothstep(0.0, 0.7, 0.3 * vast.w - vast.z));
  // Between two dunes the floor of the desert shows, with its stones.
  let floor_shows = open_sand * smoothstep(0.2, 0.03, dune.high + 0.12 * patchy.z);
  colour = mix(colour, DESERT_FLOOR, 0.7 * floor_shows);

  // Smaller dunes ride up the backs of the great ones, and still smaller ones on those.
  if pixel < 28 {
    let wave = few_waves(spot.at + slips, WIDE, vec2f(4, -1), pixel);
    let one = dune_at(wave, 0.8 * on_back * (0.55 + 0.9 * patchy.z), 0.62, pixel);
    open_sand *= 1 - one.steep;
    leans += one.leans;
    ink = max(ink, 0.7 * one.crest);
    colour *= 1 + 0.12 * (one.high - 0.35);
  }
  if pixel < 7 {
    let wave = many_waves(spot.at + 0.5 * slips, WIDE, vec2f(4, 1), pixel);
    let one = dune_at(wave, open_sand * (0.55 + 0.6 * patchy.w), 0.5, pixel);
    open_sand *= 1 - one.steep;
    leans += one.leans;
    ink = max(ink, 0.5 * one.crest);
    colour *= 1 + 0.12 * (one.high - 0.35);
  }
  if pixel < 1 {
    // Coarse sand lies in waves of a few steps.
    let small = many_hills(spot.at, WIDE, vec2f(62, -19), pixel);
    let wave = many_waves(spot.at + 0.35 * small.zw, WIDE, vec2f(33, -5), pixel);
    let one = dune_at(wave, open_sand * saturate(0.3 + some.w + 0.4 * floor_shows), 0.42, pixel);
    leans += one.leans;
    colour *= 1 + 0.16 * (one.high - 0.35);
    // Behind a crest the sand slides down in long tongues.
    if dune.steep > 0 {
      let tongue = long_ridges(spot.at, WIDE, vec2f(-64, 128), pixel);
      leans += dune.steep * 0.4 * tongue.xy;
      colour *= 1 + dune.steep * (0.36 * (tongue.z - 0.35) + 0.14 * small.z);
    }
    // The wind has combed all of it into ripples as wide as a hand.
    if pixel < 0.04 {
      let near = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
      let ripple = many_waves(spot.close + 0.05 * near.zw, NEAR, vec2f(10, 2), pixel);
      let one = dune_at(ripple, mix(0.15, 1.1, open_sand) * (0.85 + 0.4 * small.w), 0.5, pixel);
      leans += one.leans;
      colour *= 1 + 0.2 * (one.high - 0.35);
    }
    // Close by there are grains: most of them amber, some clear, a few black.
    if pixel < 0.004 {
      let shows = smoothstep(0.004, 0.0012, pixel);
      let grain = plate_at(spot.close, NEAR, vec2f(2048, 0));
      let dice = dice_of(grain.own);
      colour *= 1 + shows * (0.4 * (dice.z - 0.5) - 0.3 * smoothstep(0.0005, 0.0, grain.edge));
      colour = mix(colour, vec3f(0.07, 0.055, 0.05), 0.6 * shows * step(0.975, dice.x));
      colour = mix(colour, vec3f(0.72, 0.64, 0.52), 0.6 * shows * step(dice.x, 0.08));
      // Each is round, so it falls away towards its edge.
      leans += shows * 0.5 * grain.way * smoothstep(0.0011, 0.0, grain.edge);
    }
  }
  return Ground(colour, 0, 1, leans, ink);
}
