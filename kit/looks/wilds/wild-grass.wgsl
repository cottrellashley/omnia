// Grass that nobody mows, as on a steppe or a savanna: green where it is damp and gold where it is dry, in tufts.

const GREEN_BLADE = vec3f(0.135, 0.158, 0.07);
const GOLD = vec3f(0.355, 0.285, 0.17);
const STRAW = vec3f(0.47, 0.4, 0.275);
const TOPSOIL = vec3f(0.165, 0.123, 0.09);
const SEEDS = vec3f(0.27, 0.18, 0.13);

// Lays tufts of one size over what is there. `half`: how far their longest blades reach, in metres. `many`: how many blades
// each has around it.
fn tufts_on(under: Bed, at: vec2f, turn: vec2f, half: f32, many: f32, share: f32, dry: f32, pixel: f32) -> Bed {
  let one = tuft_at(at, turn, half, many, share, pixel);
  let near = smoothstep(0.35, 0.12, pixel / half);
  if near * (one.much + one.hides) <= 0 { return under; }
  var blade = mix(GREEN_BLADE, GOLD, saturate(dry + 0.9 * (one.dice.y - 0.5) + 0.4 * (one.blade - 0.5)));
  blade = mix(blade, STRAW, smoothstep(0.5, 1, one.out + 0.35 * one.blade) * (0.25 + 0.6 * dry));
  // It is dark between the blades, and light at their tips.
  let shows = smoothstep(0.12, 0.03, pixel / half);
  blade *= mix(1, (0.5 + 0.7 * one.out) * (0.75 + 0.5 * one.blade), 0.35 + 0.65 * shows);
  return laid_on(under, blade, one.leans, near * one.much, 0.8 * near * one.hides, 0);
}

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  let lie = 0.7 * vast.z + 0.55 * wide.z;
  let dry = smoothstep(-0.4, 0.4, lie + 0.3 * fine.z + 0.2 * finer.z);

  var bed: Bed;
  bed.colour = mix(GREEN_BLADE, GOLD, 0.85 * dry);
  bed.colour = mix(bed.colour, STRAW, 0.55 * smoothstep(0.05, 0.6, fine.w + 0.5 * wide.w) * dry);
  bed.colour = mix(bed.colour, SEEDS, 0.5 * smoothstep(0.05, 0.5, wide.w - 0.5 * fine.z));
  // The wind has laid it down in long strokes.
  let stroke = long_ridges(spot.at + 7 * fine.zw, WIDE, vec2f(16, 8), pixel);
  let small_stroke = long_ridges(spot.at + 1.1 * finer.zw, WIDE, vec2f(96, 40), pixel);
  bed.colour *= 1 + 0.34 * (stroke.z - 0.35) + 0.3 * (small_stroke.z - 0.35);
  bed.leans = 13 * vast.xy + 6 * wide.xy + 0.9 * fine.xy + 0.45 * stroke.xy + 0.12 * small_stroke.xy;
  bed.ink = 0;

  // Where it is dry there is bare earth between the tufts.
  if pixel < 0.6 {
    let bare = smoothstep(0.15, 0.6, 0.6 * finer.w + 0.4 * (dry - 0.5) + 0.35 * finest.z);
    bed.colour = mix(bed.colour, TOPSOIL * (1 + 0.3 * finest.w), smoothstep(0.6, 0.2, pixel) * 0.75 * bare);
  }
  if pixel < 0.03 {
    // Old blades lie on it, laid down one way by the wind.
    let shows = smoothstep(0.03, 0.008, pixel);
    let first = strands(spot.close + 0.12 * finest.zw, vec2f(640, 208), pixel);
    let second = strands(spot.close - 0.12 * finest.wz, vec2f(656, 432), pixel);
    let top = max(first.z, second.z);
    let tone = mix(mix(GREEN_BLADE, GOLD, dry), STRAW, smoothstep(0.55, 0.95, top));
    let line = select(second.xy, first.xy, first.z > second.z);
    bed = laid_on(bed, tone * (0.45 + 0.8 * top), bed.leans + 0.5 * line, shows * smoothstep(0.4, 0.62, top), 0, 0);
  }
  // Tufts of four sizes stand side by side.
  if pixel < 0.028 { bed = tufts_on(bed, spot.close + 0.03 * finest.wz, vec2f(38, -17), 0.105, 15, 0.8, dry, pixel); }
  if pixel < 0.07 { bed = tufts_on(bed, spot.close + 0.06 * finest.zw, vec2f(21, 8), 0.2, 27, 0.75, dry, pixel); }
  if pixel < 0.16 { bed = tufts_on(bed, spot.close + 0.12 * finest.wz, vec2f(9, 3), 0.46, 53, 0.6, dry, pixel); }
  if pixel < 0.3 { bed = tufts_on(bed, spot.close + 0.25 * finest.zw, vec2f(4, -2), 0.95, 89, 0.36 + 0.3 * finer.z, dry, pixel); }
  // Herbs flower between them.
  if pixel < 0.02 {
    let bloom = middle_at(spot.close, NEAR, vec2f(31, 14));
    let dice = dice_of(bloom.z);
    let out = length(bloom.xy);
    let around = atan2(bloom.y, bloom.x);
    let petal = 0.017 * (0.55 + 0.45 * abs(cos(4 * around + 6 * dice.x)));
    let is_flower = step(0.95 - 0.25 * smoothstep(0.1, 0.5, finer.w + 0.4 * finest.w), dice.y);
    var bright = mix(vec3f(0.6, 0.57, 0.5), vec3f(0.52, 0.36, 0.1), step(0.4, dice.z));
    bright = mix(bright, vec3f(0.26, 0.17, 0.36), step(0.75, dice.z)) * (0.75 + 16 * out);
    bright = mix(bright, vec3f(0.3, 0.19, 0.08), disc_in(out, 0.0048, pixel));
    bed = laid_on(bed, bright, 16 * bloom.xy, is_flower * disc_in(out, petal, pixel), is_flower * smoothstep(0.026, 0.014, out), 0);
  }
  return Ground(bed.colour, 0, 1, bed.leans, bed.ink);
}
