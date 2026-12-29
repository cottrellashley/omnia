// The colour of what covers the ground close by, in the tone of that ground. On the way in a ground that the engine makes
// itself comes out of the look of its globe. Only its shapes come at first, lighter or darker than the ground round them. Each
// wide piece of it is as light as the globe is there, and has the hue of the globe. Its own colours follow when all of it is
// out.
//
// A shader that asks binds what `tone.wgsl` in the Ground stage has worked out by the name `cover_tone`. It needs what
// `cover.wgsl` needs, and `tone.wgsl` too.

// `TONES` is how many places that picture has each way. It has as many again for water, on its right.
fn toned(cover: Covered, eye: Eye) -> vec3f {
  // There is room for more pixels in the pictures of the cover than are drawn. This one is drawn whole.
  let place = cover.at * vec2f(textureDimensions(cover_colours)) / (eye.pixels * COVER_REACHES);
  let across = clamp(place.x, 0.5 / TONES, 1 - 0.5 / TONES) + select(0.0, 1.0, wet_in(cover.gloss) > 0.5);
  // It keeps a tone times how far that counts.
  let told = textureSampleLevel(cover_tone, cover_between, vec2f(across / 2, place.y), 0);
  if told.w <= 0 { return cover.colour; }
  let one = told.xyz / told.w;
  return in_tone(cover.colour, Tone(one.x, one.y, one.z, told.w));
}
