// A sea of loose dust: long pale dunes that stand across the wind. Here and there it lies so thin that the ground below
// shows through. It takes 6 readings.
const DUST_HOLLOW = vec3f(0.41, 0.285, 0.168);
const DUST_CREST = vec3f(0.55, 0.41, 0.262);

fn dust(spot: Spot) -> Skin {
  let wide = hills_on_hills(3.4 * spot.at + 1.8, 3.4 * spot.pixel, 2, 0.35);
  let bent = spot.at + 0.03 * wide.xyz;
  let dunes = hills_on_hills(vec3f(24, 24, 110) * bent, 80 * spot.pixel, 2, 0.35);
  let ripples = hills_on_hills(vec3f(190, 190, 900) * bent, 700 * spot.pixel, 2, 0.3);
  var skin = matt(mix(DUST_HOLLOW, DUST_CREST, smoothstep(-0.45, 0.5, dunes.w + 0.3 * ripples.w + 0.3 * wide.w)));
  skin.leans = vec3f(1, 1, 4) * (0.004 * dunes.xyz + 0.003 * ripples.xyz);
  skin.hides = mix(0.35, 1.0, smoothstep(-0.45, 0.2, wide.w + 0.3 * dunes.w));
  return skin;
}
