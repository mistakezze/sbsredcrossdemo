#version 300 es
precision highp float;

// Bottom 284 units of the 1080 × 630 artwork. Coordinates run down from the top.
in vec2 point;
out vec4 color;
uniform sampler2D day, night, ferryDay, ferryNight, noiseMap;
uniform float time, dusk, lights, lod, crossing;
uniform vec3 boat; // left, heave, pitch



vec3 noiseAt(vec2 p) {
  return texture(noiseMap, p / 128.0).rgb * 2.0 - 1.0;
}

// In projected water coordinates the wake fans out more slowly on the far side.
// Return the signed surface slope, scattered highlights and aerated water.
vec3 wakeField(float behind, float across, vec3 chop, vec3 ripple) {
  if (behind < -25.0 || behind > 610.0 || abs(across) > 96.0) return vec3(0);
  float d = max(behind, 0.0);
  float decay = smoothstep(-25.0, 8.0, behind) * (1.0 - smoothstep(60.0, 610.0, d));
  vec3 eddy = noiseAt(point / vec2(15.0, 3.6) + vec2(.23, -.43) * time + .42 * chop.xy);
  float lateral = across + 2.6 * chop.y + ripple.x + (1.0 + .009 * d) * eddy.x;
  float edge = abs(lateral) - (lateral > 0.0 ? .106 : .073) * d - 5.0;
  // Successive swells spread and lose coherence with distance from the transom.
  float width = 7.0 + .033 * d;
  float envelope = decay * exp(-edge * edge / (width * width)) * (.74 + .34 * eddy.y);
  float phase = edge * (.76 - .00037 * d) + .85 * chop.x + .68 * sin(.055 * d - 2.0 * time);
  float slope = sin(phase) * envelope;
  float shine = smoothstep(.29, 1.0, slope + .4 * eddy.z + .28 * ripple.z) * envelope;

  // Leave turbulence in the river instead of attaching a repeating foam texture to the hull.
  float spread = 7.0 + .043 * d;
  float core = exp(-lateral * lateral / (spread * spread));
  float churn = smoothstep(-22.0, 2.0, behind) * exp(-.009 * d) * core;
  float flecks = smoothstep(-.43, .64, eddy.z + chop.z + .78 * ripple.y);
  return vec3(slope, shine, churn * (.14 + .84 * flecks) + .26 * shine * flecks);
}

// Mirror the moving hull at its waterline. Distant facets see different parts
// of the cabins, while the first few pixels stay attached to the keel.
vec2 mirrorPoint(vec2 p, float line, float scale, vec2 shift, vec3 ripple) {
  float h = (p.y - line) / scale;
  float spread = (1.0 - exp(-.19 * h)) * (.72 + .009 * h);
  vec2 wave = shift * vec2(2.7, 4.8) + ripple.xy * vec2(9.0, 11.0);
  p.x += scale * spread * wave.x;
  p.y = line - scale * max(1.0, h * 1.19 - spread * wave.y);
  return p;
}

vec4 reflected(vec4 hull, float h, vec3 chop, vec3 ripple) {
  float facet = .58 * chop.z + .42 * ripple.z;
  float broken = smoothstep(0.0, 24.0, h);
  float opacity = mix(.53, .34 + .5 * facet, broken) * (1.0 - smoothstep(40.0, 98.0, h));
  // Preserve warm streaks from illuminated windows as the darker hull dissolves.
  float glow = lights * smoothstep(.56, .96, hull.r) * broken;
  hull.rgb *= vec3(.91,.94,.98) + glow * vec3(.72,.56,.28);
  return hull * clamp(opacity + .13 * glow * opacity, 0.0, .82);
}

void main() {
  // Above the water only the ferry can contribute pixels.
  float x = mod(point.x - boat.x + 420.0, crossing) - 420.0;
  float y = point.y - boat.y - (x - 420.0) * boat.z;
  color = vec4(0.0);
  if (point.y <= 75.0 && (x < 0.0 || x > 720.0)) return;
  float waterY = point.y - 75.0;
  float depth = max(0.0, waterY / 209.0);
  float bank = smoothstep(0.0, 6.0, waterY);
  // The same wave covers fewer pixels near the far embankment.
  vec2 surface = vec2((point.x - 540.0) / (1.0 + depth), 95.0 * log(1.0 + 2.8 * depth));
  vec3 swell = noiseAt(surface / vec2(65.0, 10.0) + time * vec2(0.24, -0.47));
  vec3 chop = noiseAt(surface / vec2(20.0, 3.8) + time * vec2(-0.53, -0.89) + swell.xy * 0.5);
  vec3 ripple = noiseAt(surface / vec2(6.0, 1.5) + time * vec2(0.72, -1.35) + chop.xy * 0.45);
  vec2 slope = swell.xy + 0.64 * chop.xy + 0.25 * ripple.xy;
  vec2 shift = slope * mix(vec2(2.4, 0.8), vec2(9.0, 3.4), depth) * bank;

  if (waterY > 0.0) {
    // Only newly shed waves follow the pitching hull. Older waves stay on the river.
    float aft = 244.0 - x;
    float nearY = mix(y, point.y, smoothstep(0.0, 85.0, aft)) - 182.0;
    vec3 wake = wakeField(aft, nearY, chop, ripple);
    shift += vec2(2.8 * chop.x, 5.2) * wake.x;

    vec2 uv = (point + vec2(0.0, 346.0) + shift) / vec2(1080.0, 630.0);
    vec3 river = mix(textureLod(day, uv, lod), textureLod(night, uv, lod), dusk).rgb;
    // Break the reflected quay lights into small glints while keeping the wall fixed.
    float facet = 0.48 * chop.z + 0.32 * ripple.z + 0.2 * swell.z;
    float glint = smoothstep(0.38, 0.76, facet);
    // Long, broken bands of light broaden toward the viewer.
    float axis = (point.x - 432.0 + shift.x * 4.0) / (46.0 + 135.0 * depth);
    vec3 specular = mix(vec3(1.0, 0.83, 0.46), vec3(0.55, 0.79, 1.0), dusk);
    // Mirror the actual skyline across the quay. Nearby facets reflect higher
    // floors, with increasingly broken horizontal bands towards the viewer.
    float spread = bank * (1.0 - exp(-waterY * .044));
    vec2 bend = shift * vec2(3.4, 8.5) + vec2(6.0, 15.0) * ripple.xy;
    bend.x += (6.0 + 10.0 * depth) * sin(.055 * waterY - time * 1.32 + swell.x * .72);
    vec2 city = vec2(point.x, 421.0 - 1.82 * waterY) + spread * bend;
    city.y = clamp(city.y, 12.0, 420.0);
    vec2 cityUV = city / vec2(1080.0, 630.0);
    float blur = lod + .6 + 1.25 * depth;
    vec3 buildings = mix(textureLod(day, cityUV, blur).rgb, textureLod(night, cityUV, blur).rgb, dusk);
    float visibility = bank * (1.0 - smoothstep(.52, 1.12, depth));
    float flicker = smoothstep(-.24, .58, facet + .27 * slope.y);
    river = mix(river, buildings, visibility * (.22 + .17 * flicker));
    // Narrow window streaks ride the same crests as the wakes. Keep the dim
    // parts of the facades dark so that the blue and gold reflections stay distinct.
    if (dusk > 0.0) {
      vec3 windows = textureLod(night, cityUV, lod + 1.18).rgb;
      vec3 bloom = textureLod(night, cityUV, blur + 2.0).rgb;
      vec3 glow = max(windows - vec3(.31,.33,.47), 0.0) * windows
                + max(bloom - vec3(.27,.29,.46), 0.0) * .55;
      river += visibility * dusk * glow * (.32 + .98 * flicker) * (1.0 - .55 * river);
    }
    float path = exp(-axis * axis);
    river += bank * (river * facet * .18 + glint * (river * .38 + specular * (.07 + .46 * path)));
    river += bank * specular * path * (.04 + .19 * flicker) * (1.0 - .55 * dusk);
    river *= 1.0 + .2 * wake.x;
    river += (.17 * specular + .24 * river) * wake.y;
    vec3 froth = mix(vec3(.99,.98,.88), vec3(.56,.74,.91), dusk);
    river = mix(river, froth, clamp(wake.z, 0.0, .92));
    color = vec4(river, 1.0) * smoothstep(0.0, 2.0, waterY);
  }



  if (x < 150.0 || x > 710.0) return;

  vec2 local = vec2(x, y);
  // The pennant flutters at its free end; the mast and cabins remain rigid.
  if (x > 193.0 && x < 236.0 && y > 72.0 && y < 105.0) {
    local.y += 2.0 * sin(0.23 * x + 5.5 * time) * (236.0 - x) / 43.0;
  }
  // Discard the static reflection painted into the bottom of both ferry plates.
  float below = y - 186.0;
  if (below > 0.0) local = mirrorPoint(local, 186.0, 1.0, shift, ripple);
  vec2 uv = local / vec2(720.0, 284.0);
  float shipLod = max(0.0, lod - 0.54) + 1.45 * smoothstep(0.0, 54.0, below);
  vec4 ship = mix(textureLod(ferryDay, uv, shipLod), textureLod(ferryNight, uv, shipLod), lights);
  // Mask the painted white trail without clipping the flag or the rigid hull.
  ship *= mix(1.0, smoothstep(208.0, 240.0, local.x), smoothstep(147.0, 171.0, local.y));
  if (below > 0.0) ship = reflected(ship, below, chop, ripple);
  // The artwork is uploaded with premultiplied alpha.
  color = ship + color * (1.0 - ship.a);

  // A short bow crest peels away from the waterline.
  if (x < 495.0 || x > 635.0 || y < 156.0 || y > 210.0) return;
  float edge = y - 177.0 - .18 * (594.0 - x) + chop.y * 2.5 + ripple.z * 2.0;
  vec2 crest = vec2((x - 580.0) / 35.0, edge / 4.2);
  float spray = exp(-dot(crest, crest)) * smoothstep(-.65, .75, ripple.z + chop.x);
  color.rgb = mix(color.rgb, mix(vec3(1.0,.99,.92), vec3(.72,.85,1.0), dusk), spray);
}
